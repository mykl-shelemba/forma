# Forma — personal powerbuilding journal

A local-first, mobile-first workout tracker and coach for a 12-week, 4-day Upper/Lower powerbuilding program. It handles guided set-by-set workouts, adaptive weight recommendations, rest timers, original SVG exercise illustrations with anatomical muscle maps, strength and body-composition analytics, and optional Supabase sync, all at $0/month.

Ukrainian is the default language. English is one tap away (UA/EN in the header). Units are metric.

## Technology

SvelteKit 3 + Svelte 5 (runes), strict TypeScript, Tailwind CSS 4, shadcn-svelte primitives (bits-ui), Lucide icons, Dexie (IndexedDB), Zod, Chart.js, Vitest, Playwright, `@sveltejs/adapter-vercel`, a hand-written service worker, and optionally `@supabase/supabase-js`.

## Local development

```bash
npm install
npm run dev            # http://localhost:5173
npm run check          # svelte-check / TypeScript
npm run lint
npm test               # Vitest unit tests
npm run build && npm run test:e2e   # Playwright against the production preview
```

If Playwright's bundled browser is missing, either run `npx playwright install chromium` or point it at a system browser:
`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium-browser npm run test:e2e`.

### Your athlete profile is kept out of the repository

Personal measurements are **not** bundled into the app or committed. The public build starts with an empty profile.

- `.private/athlete.json` (git-ignored) holds the profile in `forma-private-profile` format.
- In `npm run dev` without Supabase configured, the dev server loads it automatically on first run. The endpoint is loopback-only and never part of a production build.
- On a deployed instance, open **Profile → Data and backups → Import JSON** and select the same file.

## Architecture

```
src/lib/
  catalog.ts        exercise library (uk/en names, muscles, equipment, alternatives, safety, knee flag)
  poses.ts          stick-figure pose data for start/finish movement illustrations
  Anatomy.svelte    reusable front/back SVG body with individually addressable muscle paths
  Movement.svelte   start ▸ finish exercise illustration with arrows, equipment and highlighted muscles
  training.ts       PURE domain: models, seed program, recommendations, warm-ups, timer maths, sessions
  analytics.ts      PURE: volume conventions, US Navy body fat, per-session performance
  repository.ts     Dexie store (journal + outbox + sync meta), schema migrations, atomic writes
  validation.ts     Zod validation for persisted data and imports
  sync-records.ts   journal ⇄ relational rows projection and diffing
  cloud.ts          optional Supabase sync engine (outbox, retries, conflicts)
  *.svelte          feature screens: Dashboard, Workout, Program, Exercises, Progress, History, Profile…
src/routes/+page.svelte   app shell: navigation, routing (#today, #program, …), persistence queue
src/service-worker/       offline precache and safe updates
supabase/migrations/      PostgreSQL schema, RLS, sync RPCs
supabase/tests/           SQL assertions for RLS and idempotency
```

Key decisions:

- **One local journal document per account.** Each change is written in a single IndexedDB transaction together with its outbox entry. A stale tab is rejected by a revision check instead of silently overwriting.
- **Templates and history are separate.** Starting a workout deep-copies the day (`originalDay`) and each prescription into the session. Editing a program never changes history.
- **Business logic lives in pure functions** in `training.ts` and `analytics.ts`, which are unit-tested without the DOM.
- **The rest timer stores an absolute end timestamp.** The interval only re-renders, so the countdown stays correct across tab switches, screen locks and reloads. Paused time and actual rest are logged.

## Recommendation engine (deterministic, no AI services)

All rules are in `src/lib/training.ts`. Every recommendation carries a reason code that the UI shows as a sentence, and all of them are editable and optional (per-exercise "auto" toggle).

| Situation | Result |
|---|---|
| No load and no comparable history | **Calibrate**: pick a load that gives the target reps at the target RIR (machine loads are never guessed) |
| Last comparable session: every working set reached the top of the rep range, at or above the target RIR, at the same load, with all sets completed | **Increase** by the exercise's increment (double progression) |
| Reps within range, or RIR below target | **Maintain** and build reps |
| Missed min reps or target RIR in the last two comparable sessions | **Reduce** by one increment |
| Performance declined across three comparable sessions | **Deload suggestion** (about −10% load) |
| Any pain/discomfort > 0 logged | **No automatic load change**; stop or replace the exercise |
| Within a workout: a set below min reps or target RIR | Next set −1 increment (e.g. 90 × 6 @ RIR 0 vs target 2 → 87.5) |
| Within a workout: a set ≥ max + 2 reps **and** ≥ target RIR + 2 | Next set +1 increment (rare and conservative) |
| Top set → back-off | Back-off = actual top-set load × (1 − back-off %), rounded to the increment, one more increment off if the top set was harder than planned. Default 8% for bench and deadlift, configurable |

"Comparable" means the same exercise, set role (top/back-off/normal), rep range and workout day. Assisted exercises invert the direction (less assistance means harder).

**Warm-ups.** For barbells: bar → 40% → 60% → 80% → ~92% of the working load, rounded to 5 kg, strictly rising and below the working load (e.g. 97.5 kg bench → 20/40/60/80/90). Dumbbells and machines get two lighter steps. Warm-ups are editable, skippable and excluded from all volume.

**Estimated 1RM** (Epley, `w × (1 + reps/30)`, optional RIR-adjusted variant) is computed only for barbell lifts (bench, paused bench, deadlift, RDL, squat) with 1–10 reps. It is an approximate indicator, not a tested max.

**Periodization.** The 12-week cycle (accumulation RIR 2–3 → overload RIR 1–2 → optional deload week 7 → progression → evaluation week 12) raises the target RIR floor. Load increases always come from performance, never from the calendar. A deload is suggested when several indicators agree (RIR below target, missed reps, poor recovery, persistent fatigue, declining trends). You can accept it with adjustable volume/load percentages or dismiss it.

**Knee-sensitive exercises** are marked, carry a safety note, default to RIR 3–4 and never auto-increase after logged discomfort. Heavy barbell squats are not in the default program. If you report sharp pain, swelling, instability or locking, the app tells you to stop and get a professional assessment. Nothing in the app is medical advice.

## Coaching engine (`src/lib/coach.ts`)

The engine adds goal-directed coaching on top of the logbook rules above. It is deterministic, runs on the device, and cites its sources (`src/lib/evidence.ts`, shown under **Why?** in the app). It never overrides safety rules: pain, deload, "reduce" and manual targets are never raised.

- **Strength model.** For each barbell lift it computes a session's best RIR-adjusted e1RM `w × (1 + (reps + RIR)/30)`, using only sets with reps + RIR ≤ 12. Sessions are smoothed with an exponentially weighted average (half-life of 3 sessions), and the trend is fitted over 8 weeks. It needs at least 2 sessions.
- **Weights.** The double-progression rules decide the direction. The model can only *brake* a load toward what your recent performance supports (never more than 2 increments below last time). It can also *calibrate* an unknown barbell load. It never raises a load.
- **Reps.** Every working set gets a specific rep target, e.g. "90 kg × 6 (range 5–6)". With a model, the target is the reps predicted at the target RIR (inverse Epley). Otherwise it is "beat last time by one rep". After an intra-workout adjustment, the target follows what you actually did.
- **Readiness check-in** (optional, before each workout): sleep, soreness, energy and left-knee status.
  - *Reduced* readiness → no load increases today.
  - *Low* readiness → −5% load, +1 RIR, one set fewer on exercises with 3+ sets.
  - Knee ≥ 3/10 → knee-sensitive exercises get −10% load and RIR 3–4.
  - Knee ≥ 5 → the app advises skipping them. Sharp pain, swelling, instability or locking → stop and get a professional assessment.
- **Weekly volume** per muscle group: primary muscles count 1 set, secondary 0.5. It is compared with the commonly supported ~10–20 hard sets/week (Schoenfeld 2017) as a guide only; the program is never changed automatically.
- **Goals** are proposed from your profile and history, and you can edit them.
  - Lifts: e1RM +2.5% over 12 weeks for 5+ training years, a *heuristic* because gains slow with training age.
  - Body weight: hold 80–82 kg.
  - Waist: −2 cm.
  - Progress shows the current value, the projection and a status. Goals never raise loads; falling behind while fatigue signs appear points to a deload, not to more weight.
- **Body composition:** 7-day average weight and its weekly % change. Losing faster than 0.5%/week triggers a warning (Garthe 2011). Waist trend, waist-to-height ratio, and a general protein range of 1.6–2.2 g/kg/day (Morton 2018).

Sources: Schoenfeld et al. 2017; Zourdos et al. 2016; Helms et al. 2016; Refalo et al. 2023; Morton et al. 2018; Garthe et al. 2011; Hodgdon & Beckett 1984; Ashwell et al. 2012; Kouri et al. 1995; Bell et al. 2023; Watson et al. 2015.

**This is training guidance, not medical, dietetic or physiotherapy advice.** All body-composition and strength figures are estimates.

## Starting recommendations from your profile (`src/lib/baseline.ts`)

Profile → **Recommendations for your program** lists a weight and rep target for every exercise. The Today plan and each workout use the same values.

1. **Your own results win.** An exercise with comparable history uses the logbook rules (double progression, RIR, pain).
2. **Otherwise the profile is the anchor.** Bench, deadlift, EZ curl and squat are entered as "kg × reps" and become estimated maxes: weight × (1 + reps/30) (Epley), so 100 × 6 gives 120 kg.
   - Accepted forms include `100 × 6`, `100x6`, `100 X 6`, `100*6` and `100 х 6`; spaces are ignored.
   - The profile shows the estimate under each field as you type.
   - An older squat value that is a single number is still read as an approximate max. An empty squat uses 75% of the deadlift. Body weight is also used. Once bench or deadlift sessions exist, the strength model replaces the profile number.
   - **Default program weights** (e.g. 97.5 kg top set) scale with your anchors relative to the reference profile (bench 100×6, deadlift 140×4, EZ curl 40×10). Weights you changed yourself are kept as they are.
   - **"Calibrate" exercises** get an estimate: anchor × exercise ratio → load for the top of the rep range at the upper RIR, ×0.9 for machines and cables, ×0.85 more for knee-sensitive exercises, rounded down to the increment. Ratios are app heuristics; machines differ.
3. **The first set corrects the estimate.** After the first working set of an estimated exercise, the remaining sets are recalculated from your actual weight, reps and RIR (RIR-adjusted Epley, limited to ±25% per step and never after logged pain). From the next session on, your logged results drive that exercise.

## Volume conventions

`volume = Σ effective load × reps` over completed **working** sets (warm-ups excluded):

| Weight type | Effective load |
|---|---|
| Barbell | total bar weight (including the bar) |
| Per dumbbell | load × 2 for paired dumbbells |
| Machine / cable / external | the entered stack/plate load |
| Bodyweight | body weight from the session snapshot |
| Added (e.g. weighted pull-up) | body weight + added load |
| Assisted | body weight − assistance (min 0) |
| No external weight | 0 (only sets and reps are counted) |

Machine loads are not comparable across machines, so charts are always per exercise.

## Data, sync and backups

- **IndexedDB is the source of truth on each device.** Workouts are logged fully offline.
- **Backups:** Profile → Data and backups has full JSON export, validated JSON import, CSV (workouts, measurements), a backup reminder after 30 days, reset with confirmation, and a "request persistent storage" button. Persistent storage is also requested automatically when you start a workout.
- **Clearing site data or switching browsers deletes local data.** Deploying to Vercel does **not** give you cloud sync by itself. Export backups regularly, or configure Supabase.

### Optional Supabase sync (free tier)

How sync works: local writes go to an IndexedDB **outbox**. Sync runs on app open, when you come back online, when the app returns to the foreground, and on manual "Sync now". There is no polling or Realtime. Each outbox entry is sent once via `apply_journal_mutation` with a client mutation UUID, so retries are idempotent through a server receipt. The server keeps a per-user **revision head**. A mutation built on a stale revision is rejected, and the app shows a conflict dialog. You choose the local or cloud version, and the other one is downloaded as a JSON file first, so nothing is silently overwritten. Deletions are tombstones (`deleted_at`). Failures back off exponentially (up to 5 min). Each account gets its own IndexedDB database. Unsynced data survives session expiry and is sent after you sign in again. A new device restores everything by signing in. Photos and their bytes stay local.

Setup:

1. Create a free Supabase project. In the SQL editor, run `supabase/migrations/202612080001_journal.sql` (or `supabase db push`). Optionally run `supabase/tests/journal.sql` on a disposable database. It rolls back.
2. Auth → Providers: enable Email (and optionally Google, with redirect URL = your Vercel URL).
3. Copy `.env.example` to `.env` and set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY`. **Never** use the `service_role` key in this app.
4. After creating your owner account, turn off **Auth → Allow new users to sign up** in Supabase and set `PUBLIC_SUPABASE_ALLOW_SIGNUP=false` to hide the form.

Every table has Row Level Security (`user_id = auth.uid()`). Clients have read-only grants, and all writes go through the `security definer` RPC, which takes the user from the JWT and never from the request.

## Deploying to Vercel (Hobby, free)

1. Push the repository to a **private** GitHub repo. `.private/`, `.env*` (except `.env.example`) and build output are git-ignored.
2. In Vercel: New Project → import the repo. The framework preset is SvelteKit. No settings are needed.
3. Optional: add the `PUBLIC_SUPABASE_*` variables under Settings → Environment Variables. Without them the app is purely local.
4. Deploy. The app is prerendered static output plus the service worker, so there is no backend to run.

## Installing as an app (PWA)

- **Android (Chrome):** menu → *Install app* / *Add to Home screen*.
- **iOS / iPadOS (Safari 16.4+):** Share → *Add to Home Screen*. Notifications only work from the installed home-screen app.
- **Desktop Chrome/Edge:** install icon in the address bar.

After the first load, the app shell, illustrations and workout logging work offline. New versions download in the background. An "Update now" prompt appears only when no workout is active, so an update never reloads during a workout.

## Free-tier limits and degradation

| Service | Relevant limits | If exceeded or unavailable |
|---|---|---|
| Vercel Hobby | non-commercial use, bandwidth/build quotas | the installed PWA keeps working from cache |
| Supabase Free | 500 MB database, projects **pause after ~1 week of inactivity**, **no automatic backups** | sync shows an error and retries with backoff; logging continues locally; un-pause the project in the dashboard and pending changes sync |
| Browser storage | can be evicted without persistent storage | request persistent storage and export JSON backups |

Nothing upgrades to a paid plan automatically. The app uses no paid APIs or AI services.

## Physical limitations and warm-ups

- **Physical limitations** (Profile) include left/right knee, lower back, shoulder, elbow, hand/wrist and hip. Each one selected adds a 0–10 question to the optional pre-workout check-in.
  - Discomfort ≥ 3 in an area: exercises that load that area (`src/lib/joints.ts`) get −10% load and RIR 3–4.
  - Discomfort ≥ 5: the app suggests skipping those exercises and lists red flags.
  - During a workout, exercises that load a flagged area show a notice.
  - The exercise-to-area mapping is conservative and qualitative, not a clinical assessment.
- **Warm-ups** depend on what's already warm:
  - an exercise whose primary muscles haven't been trained yet in the session gets the full ramp;
  - if all its primary muscles are already warm, it keeps only the last 2 warm-up sets;
  - repeating a lift already done in the session gets no warm-up.

## Known limitations

- **Background timer alerts:** browsers suspend pages in the background. The countdown is always correct when you come back, but sound and vibration only fire while the page is open. System notifications depend on the OS (iOS requires an installed PWA; vibration isn't supported on iOS).
- **Wake Lock** keeps the screen on during a workout only where the Screen Wake Lock API exists.
- **Progress photos** (Progress → Progress photos, or "Add post-workout photo" on the workout summary).
  - Photos are re-encoded at up to 4096 px and at most 10 MB, which also removes location metadata.
  - They are stored on the device outside the journal record, with only metadata in the journal, so photos are **not included in JSON backups**.
  - Cloud backup is opt-in: Profile → Cloud sync → "Back up progress photos to the cloud". It needs `supabase/migrations/202612080002_progress_photos.sql` to be run in the Supabase SQL editor.
  - Cloud photos go to a private bucket that only the owner can access. Uploads stop at 900 MB of the 1 GB free tier, roughly 250–400 photos.
  - Other devices download a photo on tap. Deleting a photo removes it from both the device and the cloud.
  - Not yet tested against a live Supabase project.
- **Personal records** (Progress → Personal records) are derived from synced history, so they always match edited data. They are not separate cloud rows; the `personal_records` table is unused.
- Body-fat %, lean mass, FFMI and e1RM are **estimates**. The muscle heatmap shows relative logged sets, not growth, recovery or readiness.
