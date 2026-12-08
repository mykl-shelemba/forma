<script lang="ts">
  import {
    Plus,
    Pencil,
    Copy,
    Trash2,
    RotateCcw,
    GripVertical,
    ChevronUp,
    ChevronDown,
    CalendarDays,
    Layers,
    SlidersHorizontal,
    Clock,
  } from '@lucide/svelte';
  import {
    seedProgram,
    newPrescription,
    dayName,
    defaultPhases,
    phaseName,
    type Phase,
    type Program,
    type Prescription,
    type Day,
  } from './training';
  import { type Exercise, type Lang } from './catalog';
  import EditorDialog from './EditorDialog.svelte';
  import './editor.css';
  let {
    programs,
    selectedId,
    exercises,
    lang,
    onprograms,
  }: {
    programs: Program[];
    selectedId: string;
    exercises: Exercise[];
    lang: Lang;
    onprograms: (programs: Program[], id: string) => void;
  } = $props();
  const t = (uk: string, en: string) => (lang === 'uk' ? uk : en);
  let plan = $derived(programs.find((p) => p.id === selectedId) ?? programs[0]);
  let selectedDay = $state('');
  let day = $derived(plan?.days.find((d) => d.id === selectedDay) ?? plan?.days[0]);
  let modal = $state<'' | 'program' | 'day' | 'exercise' | 'reset' | 'delete'>('');
  let editing = $state(false),
    name = $state(''),
    weeks = $state(12),
    weekday = $state(1),
    swapDayId = $state(''),
    err = $state(''),
    dragging = $state(''),
    reorder = $state(false);
  let draft = $state<Prescription | null>(null),
    phases = $state<Phase[]>([]);
  let lookup = $derived(Object.fromEntries(exercises.map((x) => [x.id, x])));
  const weekdayLabel = (i: number, short = false) =>
    new Intl.DateTimeFormat(lang, { weekday: short ? 'short' : 'long' }).format(new Date(2024, 0, 7 + i));
  function update(next: Program) {
    onprograms(
      programs.map((p) => (p.id === next.id ? next : p)),
      next.id,
    );
  }
  function saveDay(next: Day) {
    update({ ...plan, days: plan.days.map((d) => (d.id === next.id ? next : d)) });
  }
  function openProgram(edit: boolean) {
    editing = edit;
    name = edit ? plan.name : '';
    weeks = edit ? plan.weeks : 12;
    phases = structuredClone($state.snapshot(edit ? (plan.phases ?? defaultPhases()) : defaultPhases()));
    err = '';
    modal = 'program';
  }
  function openDay(edit: boolean) {
    editing = edit;
    name = edit && day ? dayName(day, lang) : '';
    weekday = edit && day ? day.weekday : 1;
    swapDayId = '';
    modal = 'day';
  }
  function saveProgram() {
    if (!name.trim()) return;
    const cycle = phases.toSorted((a, b) => a.start - b.start);
    if (
      cycle.some(
        (p, i) =>
          !p.name.trim() ||
          p.end < p.start ||
          p.end > weeks ||
          (i > 0 && cycle[i - 1].end >= p.start) ||
          (p.rirMin != null && p.rirMax != null && p.rirMax < p.rirMin),
      )
    ) {
      err = t(
        'Перевірте межі фаз та RIR. Тижні фаз не мають перетинатися.',
        'Check phase and RIR ranges. Training phases must fit the cycle without overlapping.',
      );
      return;
    }
    if (editing) update({ ...plan, name: name.trim(), weeks, phases: cycle });
    else {
      const next = { id: crypto.randomUUID(), name: name.trim(), weeks, days: [], phases: cycle };
      onprograms([...programs, next], next.id);
      selectedDay = '';
    }
    modal = '';
  }
  function submitDay() {
    if (!name.trim()) return;
    if (editing && day) {
      const newName = name.trim() === dayName(day, lang) ? day.name : name.trim();
      const currentDay = { ...day, name: newName, weekday };
      const days = plan.days.map((d) => {
        if (d.id === day.id) return currentDay;
        if (d.id === swapDayId) return { ...d, weekday: day.weekday };
        return d;
      });
      update({ ...plan, days });
    }
    else {
      const next = { id: crypto.randomUUID(), name: name.trim(), weekday, items: [] };
      update({ ...plan, days: [...plan.days, next] });
      selectedDay = next.id;
    }
    modal = '';
  }
  function duplicateDay() {
    if (!day) return;
    const next = {
      ...day,
      id: crypto.randomUUID(),
      name: dayName(day, lang) + t(' (копія)', ' (copy)'),
      items: day.items.map((i) => ({ ...i, id: crypto.randomUUID() })),
    };
    update({ ...plan, days: [...plan.days, next] });
    selectedDay = next.id;
  }
  function deleteDay() {
    update({ ...plan, days: plan.days.filter((d) => d.id !== day.id) });
    selectedDay = '';
    modal = '';
  }
  function reset() {
    const next = { ...seedProgram(), id: plan.id };
    update(next);
    selectedDay = '';
    modal = '';
  }
  function defaults(id: string) {
    const e = lookup[id];
    const p = newPrescription(id);
    return {
      ...p,
      id: crypto.randomUUID(),
      exerciseId: id,
      min: e.reps[0],
      max: e.reps[1],
      rest: e.rest,
      increment: e.increment,
      weight: ['bodyweight','none'].includes(e.weightType) ? 0 : null,
    };
  }
  function openExercise(item?: Prescription) {
    err = '';
    editing = Boolean(item);
    draft = item ? structuredClone($state.snapshot(item)) : defaults(exercises[0].id);
    modal = 'exercise';
  }
  function replaceDraft(id: string) {
    if (draft) draft = { ...defaults(id), id: draft.id, sets: draft.sets };
  }
  function saveExercise() {
    if (!draft || !day) return;
    if (draft.min > draft.max || draft.rir > draft.rirMax) {
      err = t('Перевірте межі повторень і RIR.', 'Check the repetition and RIR ranges.');
      return;
    }
    const item = {
      ...$state.snapshot(draft),
      weight: draft.weight ?? null,
      warmupSets: draft.warmupSets?.length ? $state.snapshot(draft.warmupSets) : undefined,
    };
    saveDay({
      ...day,
      items: editing ? day.items.map((x) => (x.id === item.id ? item : x)) : [...day.items, item],
    });
    modal = '';
  }
  function removeExercise() {
    if (draft) saveDay({ ...day, items: day.items.filter((i) => i.id !== draft?.id) });
    modal = '';
  }
  function move(from: string, to: number) {
    const i = day.items.findIndex((p) => p.id === from);
    if (i < 0 || to < 0 || to >= day.items.length || i === to) return;
    const items = [...day.items];
    items.splice(to, 0, items.splice(i, 1)[0]);
    saveDay({ ...day, items });
  }
</script>

<section class="ed-page">
  <div class="ed-heading">
    <div>
      <h1>{t('Програма', 'Program')}</h1>
      <p class="ed-muted">
        {t('Ваш тренувальний цикл і план занять.', 'Your training cycle and workout plan.')}
      </p>
    </div>
    <button class="ed-button" onclick={() => openProgram(false)}
      ><Plus size={17} />{t('Нова програма', 'New program')}</button
    >
  </div>
  {#if plan}
    <section class="ed-panel">
      <div class="ed-between plan-line">
        <div class="plan-title">
          <span class="plan-mark"><Layers size={23} /></span>
          <div>
            <select
              class="plan-picker"
              aria-label={t('Обрати програму', 'Select program')}
              value={plan.id}
              onchange={(e) => {
                selectedDay = '';
                onprograms(programs, e.currentTarget.value);
              }}
              >{#each programs as p}<option value={p.id}>{p.name}</option>{/each}</select
            >
            <div class="ed-muted">
              {plan.weeks}
              {t('тиж.', 'weeks')} · {plan.days.length}
              {t('тренувальних днів', 'training days')}
            </div>
          </div>
        </div>
        <div class="ed-actions">
          <button
            class="ed-icon"
            title={t('Редагувати програму', 'Edit program')}
            aria-label={t('Редагувати програму', 'Edit program')}
            onclick={() => openProgram(true)}><Pencil size={17} /></button
          ><button
            class="ed-icon"
            title={t('Відновити початковий план', 'Restore default plan')}
            aria-label={t('Відновити початковий план', 'Restore default plan')}
            onclick={() => (modal = 'reset')}><RotateCcw size={17} /></button
          >
        </div>
      </div>
      <div class="day-strip">
        {#each plan.days as d}
          <button
            class:chosen={d.id === day?.id}
            class="day-tile"
            onclick={() => {
              selectedDay = d.id;
              reorder = false;
            }}><span>{weekdayLabel(d.weekday)}</span><strong>{dayName(d, lang)}</strong></button
          >
        {/each}<button class="day-add" onclick={() => openDay(false)}
          ><Plus size={18} />{t('Додати день', 'Add day')}</button
        >
      </div>
    </section>
    {#if day}
      <section class="ed-panel">
        <div class="ed-between">
          <div>
            <h2>{dayName(day, lang)}</h2>
            <div class="ed-muted day-info">
              <CalendarDays size={14} />{weekdayLabel(day.weekday)} · {day.items.length}
              {t('вправ', 'exercises')} · {day.items.reduce((s, p) => s + p.sets, 0)}
              {t('підходів', 'sets')}
            </div>
          </div>
          <div class="ed-actions">
            <button
              class="ed-icon"
              aria-label={t('Редагувати день', 'Edit day')}
              title={t('Редагувати день', 'Edit day')}
              onclick={() => openDay(true)}><Pencil size={16} /></button
            >
            <button
              class="ed-icon"
              aria-label={t('Дублювати день', 'Duplicate day')}
              title={t('Дублювати день', 'Duplicate day')}
              onclick={duplicateDay}><Copy size={16} /></button
            >
            <button
              class="ed-icon"
              aria-label={t('Видалити день', 'Delete day')}
              title={t('Видалити день', 'Delete day')}
              onclick={() => (modal = 'delete')}><Trash2 size={16} /></button
            >
          </div>
        </div>
        <div class="ed-between exercise-label">
          <h3>{t('Вправи', 'Exercises')}</h3>
          <button class="ed-button" aria-pressed={reorder} onclick={() => (reorder = !reorder)}
            ><GripVertical size={16} />{reorder
              ? t('Готово', 'Done')
              : t('Змінити порядок', 'Reorder')}</button
          >
        </div>
        <ol class="plan-list">
          {#each day.items as item, i (item.id)}
            <li
              draggable={reorder}
              ondragstart={(e) => {
                dragging = item.id;
                e.dataTransfer?.setData('text/plain', item.id);
              }}
              ondragover={(e) => {
                if (reorder) e.preventDefault();
              }}
              ondrop={(e) => {
                if (reorder) {
                  e.preventDefault();
                  move(dragging, i);
                  dragging = '';
                }
              }}
            >
              <span class="ordinal">{reorder ? '⠿' : String(i + 1).padStart(2, '0')}</span>
              <div class="entry">
                <h3>{lookup[item.exerciseId]?.name[lang] ?? item.exerciseId}</h3>
                <div class="ed-muted">
                  {item.role === 'top'
                    ? t('Топ-підхід · ', 'Top set · ')
                    : item.role === 'backoff'
                      ? t('Знижена вага · ', 'Back-off · ')
                      : ''}{item.sets} × {item.min}–{item.max} · {item.weight == null
                    ? t('Калібрування', 'Calibrate')
                    : item.weight + ' ' + t('кг', 'kg')} · RIR {item.rir}{item.rirMax !== item.rir
                    ? '–' + item.rirMax
                    : ''}
                </div>
              </div>
              <span class="rest-note"><Clock size={14} />{item.rest} {t('с', 's')}</span>
              {#if reorder}<div class="move-pair">
                  <button
                    class="ed-icon"
                    disabled={i === 0}
                    aria-label={t('Вище', 'Move up')}
                    onclick={() => move(item.id, i - 1)}><ChevronUp size={17} /></button
                  ><button
                    class="ed-icon"
                    disabled={i === day.items.length - 1}
                    aria-label={t('Нижче', 'Move down')}
                    onclick={() => move(item.id, i + 1)}><ChevronDown size={17} /></button
                  >
                </div>
              {:else}<button
                  class="ed-icon"
                  aria-label={t('Налаштувати', 'Configure') +
                    ' ' +
                    (lookup[item.exerciseId]?.name[lang] ?? '')}
                  onclick={() => openExercise(item)}><SlidersHorizontal size={16} /></button
                >{/if}
            </li>{/each}
        </ol>
        <button class="ed-button add-item" onclick={() => openExercise()}
          ><Plus size={16} />{t('Додати вправу', 'Add exercise')}</button
        >
      </section>
    {/if}{/if}
</section>

{#if modal === 'program' || modal === 'day'}
  <EditorDialog
    title={modal === 'program'
      ? editing
        ? t('Редагувати програму', 'Edit program')
        : t('Нова програма', 'New program')
      : editing
        ? t('Редагувати день', 'Edit day')
        : t('Новий день', 'New day')}
    closeLabel={t('Закрити', 'Close')}
    onclose={() => (modal = '')}
  >
    <form
      class="ed-form"
      onsubmit={(e) => {
        e.preventDefault();
        if (modal === 'program') saveProgram();
        else submitDay();
      }}
    >
      <label>{t('Назва', 'Name')}<input bind:value={name} required maxlength="100" /></label>
      {#if modal === 'program'}<label
          >{t('Тривалість у тижнях', 'Duration in weeks')}<input
            type="number"
            min="1"
            max="104"
            bind:value={weeks}
            required
          /></label
        >
        <details class="phase-editor">
          <summary>{t('Фази циклу', 'Cycle phases')} ({phases.length})</summary>
          {#each phases as phase, i}
            <fieldset>
              <legend>{phaseName(phase, lang)}</legend>
              <label
                >{t('Назва фази', 'Phase name')}<input
                  bind:value={phase.name}
                  maxlength="100"
                  required
                /></label
              >
              <div class="ed-fields">
                <label
                  >{t('Перший тиждень', 'First week')}<input
                    type="number"
                    min="1"
                    max={weeks}
                    required
                    bind:value={phase.start}
                  /></label
                >
                <label
                  >{t('Останній тиждень', 'Last week')}<input
                    type="number"
                    min="1"
                    max={weeks}
                    required
                    bind:value={phase.end}
                  /></label
                >
                <label
                  >RIR min<input
                    type="number"
                    min="0"
                    max="10"
                    placeholder={t('За вправою', 'Per exercise')}
                    value={phase.rirMin ?? ''}
                    oninput={(e) =>
                      (phase.rirMin = e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber)}
                  /></label
                >
                <label
                  >RIR max<input
                    type="number"
                    min="0"
                    max="10"
                    placeholder={t('За вправою', 'Per exercise')}
                    value={phase.rirMax ?? ''}
                    oninput={(e) =>
                      (phase.rirMax = e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber)}
                  /></label
                >
              </div>
              <div class="ed-between">
                <label class="ed-check"
                  ><input type="checkbox" bind:checked={phase.deload} />{t(
                    'Розвантажувальна фаза',
                    'Deload phase',
                  )}</label
                ><button
                  class="ed-icon"
                  type="button"
                  aria-label={t('Видалити фазу', 'Delete phase')}
                  onclick={() => (phases = phases.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button
                >
              </div>
            </fieldset>{/each}
          <button
            class="ed-button"
            type="button"
            onclick={() => {
              const start = (phases.at(-1)?.end ?? 0) + 1;
              weeks = Math.max(weeks, start);
              phases = [
                ...phases,
                {
                  name: t('Нова фаза', 'New phase'),
                  start,
                  end: start,
                  rirMin: null,
                  rirMax: null,
                  deload: false,
                },
              ];
            }}><Plus size={16} />{t('Додати фазу', 'Add phase')}</button
          >
        </details>
        {#if err}<p class="ed-error" role="alert">{err}</p>{/if}
      {:else}<label
          >{t('День тижня', 'Weekday')}<select bind:value={weekday} onchange={() => (swapDayId = '')}
            >{#each [1, 2, 3, 4, 5, 6, 0] as w}<option value={w}>{weekdayLabel(w)}</option>{/each}</select
          ></label>
        {#if editing && plan.days.length > 1}
          <label>{t('Помінятися днями з', 'Swap weekdays with')}
            <select bind:value={swapDayId} onchange={e => {const other=plan.days.find(d=>d.id===e.currentTarget.value);weekday=other?.weekday??day.weekday}}>
              <option value="">{t('Без обміну', 'Keep other days')}</option>
              {#each plan.days.filter(d => d.id !== day.id) as other}<option value={other.id}>{dayName(other,lang)} · {weekdayLabel(other.weekday)}</option>{/each}
            </select>
          </label>
        {/if}
      {/if}
      <footer>
        <button class="ed-button" type="button" onclick={() => (modal = '')}
          >{t('Скасувати', 'Cancel')}</button
        ><button class="ed-primary">{t('Зберегти', 'Save')}</button>
      </footer>
    </form>
  </EditorDialog>
{:else if modal === 'reset' || modal === 'delete'}
  <EditorDialog
    title={modal === 'reset'
      ? t('Відновити початкову програму?', 'Restore the default program?')
      : t('Видалити тренувальний день?', 'Delete workout day?')}
    closeLabel={t('Закрити', 'Close')}
    onclose={() => (modal = '')}
  >
    <p>
      {modal === 'reset'
        ? t(
            'Поточний план буде замінено початковою чотириденною програмою.',
            'The original four-day program will replace this plan.',
          )
        : dayName(day, lang)}
    </p>
    <footer class="ed-footer">
      <button class="ed-button" onclick={() => (modal = '')}>{t('Скасувати', 'Cancel')}</button><button
        class="ed-danger"
        onclick={modal === 'reset' ? reset : deleteDay}
        >{modal === 'reset' ? t('Відновити', 'Restore') : t('Видалити', 'Delete')}</button
      >
    </footer>
  </EditorDialog>
{:else if modal === 'exercise' && draft}
  <EditorDialog
    title={editing ? t('Налаштувати вправу', 'Configure exercise') : t('Додати вправу', 'Add exercise')}
    closeLabel={t('Закрити', 'Close')}
    onclose={() => (modal = '')}
  >
    <form
      class="ed-form"
      onsubmit={(e) => {
        e.preventDefault();
        saveExercise();
      }}
    >
      <label
        >{t('Вправа', 'Exercise')}<select
          value={draft.exerciseId}
          onchange={(e) => replaceDraft(e.currentTarget.value)}
          >{#each exercises as x}<option value={x.id}>{x.name[lang]}</option>{/each}</select
        ></label
      >
      <div class="ed-fields">
        <label
          >{t('Робочі підходи', 'Working sets')}<input
            required
            type="number"
            min="1"
            max="50"
            bind:value={draft.sets}
          /></label
        >
        <label
          >{t('Вага, кг', 'Weight, kg')}<input
            type="number"
            min="0"
            max="1000"
            step="any"
            placeholder={t('Калібрування', 'Calibrate')}
            value={draft.weight ?? ''}
            oninput={(e) => {
              if (draft) draft.weight = e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber;
            }}
          /></label
        >
        <label
          >{t('Повторення, мін.', 'Minimum reps')}<input
            required
            type="number"
            min="1"
            max="200"
            bind:value={draft.min}
          /></label
        >
        <label
          >{t('Повторення, макс.', 'Maximum reps')}<input
            required
            type="number"
            min="1"
            max="200"
            bind:value={draft.max}
          /></label
        >
        <label>RIR min<input required type="number" min="0" max="10" bind:value={draft.rir} /></label>
        <label>RIR max<input required type="number" min="0" max="10" bind:value={draft.rirMax} /></label>
        <label
          >{t('Відпочинок, с', 'Rest, sec')}<input
            required
            type="number"
            min="0"
            max="1800"
            bind:value={draft.rest}
          /></label
        >
        <label
          >{t('Крок ваги, кг', 'Load increment, kg')}<input
            type="number"
            min={['bodyweight', 'none'].includes(lookup[draft.exerciseId]?.weightType) ? 0 : 0.05}
            max="100"
            step="any"
            required
            bind:value={draft.increment}
          /></label
        >
        <label
          >{t('Тип підходів', 'Set type')}<select bind:value={draft.role}
            ><option value="normal">{t('Звичайний', 'Standard')}</option><option value="top"
              >{t('Топ-підхід', 'Top set')}</option
            ><option value="backoff">{t('Знижена вага', 'Back-off')}</option></select
          ></label
        >
        {#if draft.role === 'backoff'}<label
            >{t('Зниження ваги, %', 'Load reduction, %')}<input
              required
              type="number"
              min="0"
              max="90"
              step=".1"
              bind:value={draft.backoff}
            /></label
          >{/if}
      </div>
      <label>{t('Нотатки', 'Notes')}<textarea bind:value={draft.notes}></textarea></label>
      <label class="ed-check"
        ><input type="checkbox" bind:checked={draft.auto} />{t(
          'Автоматичні рекомендації',
          'Automatic recommendations',
        )}</label
      >
      <label class="ed-check"
        ><input type="checkbox" bind:checked={draft.warmups} />{t(
          'Розминкові підходи',
          'Warm-up sets',
        )}</label
      >
      {#if draft.warmups}
        <div class="ed-muted">
          {draft.warmupSets?.length
            ? t('Власна схема розминки', 'Custom warm-up sequence')
            : t('Розминка розраховується за робочою вагою.', 'Warm-ups are generated from the working load.')}
        </div>
        {#each draft.warmupSets ?? [] as warm, i}
          <div class="warm-row">
            <label
              >{t('кг', 'kg')}<input
                required
                type="number"
                min="0"
                max="1000"
                step="any"
                bind:value={warm.weight}
              /></label
            ><label
              >{t('Повт.', 'Reps')}<input
                required
                type="number"
                min="1"
                max="100"
                bind:value={warm.reps}
              /></label
            ><label
              >{t('Відпочинок, с', 'Rest, s')}<input
                required
                type="number"
                min="0"
                max="1800"
                bind:value={warm.rest}
              /></label
            ><button
              type="button"
              class="ed-icon"
              aria-label={t('Видалити розминку', 'Remove warm-up')}
              onclick={() => {
                if (draft) draft.warmupSets = draft.warmupSets?.filter((_, j) => j !== i);
              }}><Trash2 size={16} /></button
            >
          </div>{/each}
        <button
          type="button"
          class="ed-button"
          onclick={() => {
            if (draft) draft.warmupSets = [...(draft.warmupSets ?? []), { weight: 0, reps: 8, rest: 60 }];
          }}><Plus size={16} />{t('Власний розминковий підхід', 'Custom warm-up set')}</button
        >{/if}
      {#if err}<p class="ed-error" role="alert">{err}</p>{/if}
      <footer>
        {#if editing}<button type="button" class="ed-danger remove-item" onclick={removeExercise}
            ><Trash2 size={16} />{t('Прибрати', 'Remove')}</button
          >{/if}
        <button type="button" class="ed-button" onclick={() => (modal = '')}
          >{t('Скасувати', 'Cancel')}</button
        ><button class="ed-primary">{t('Зберегти', 'Save')}</button>
      </footer>
    </form></EditorDialog
  >
{/if}

<style>
  .phase-editor summary {
    cursor: pointer;
    min-height: 44px;
    font-weight: 600;
  }
  .phase-editor fieldset {
    display: grid;
    gap: 12px;
    padding: 12px;
    margin: 0 0 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .phase-editor legend {
    padding: 0 4px;
    font-weight: 600;
  }
  .plan-line {
    align-items: flex-start;
  }
  .plan-title,
  .day-info,
  .rest-note,
  .move-pair {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .plan-title {
    min-width: 0;
    gap: 12px;
    flex: 1;
  }
  .plan-title > div {
    min-width: 0;
  }
  .plan-mark {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--accent) 10%, var(--surface));
    color: var(--accent);
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .plan-picker {
    border: 0;
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-weight: 700;
    font-size: 1.15rem;
    max-width: 100%;
    min-height: 32px;
  }
  .day-strip {
    display: flex;
    gap: 8px;
    overflow: auto;
    margin-top: 20px;
    padding: 2px;
  }
  .day-tile,
  .day-add {
    min-height: 78px;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px;
    background: var(--bg);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .day-tile {
    min-width: 140px;
    flex: 1;
    text-align: start;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 5px;
  }
  .day-tile span {
    font-size: 0.8rem;
    color: var(--muted);
    text-transform: capitalize;
  }
  .day-tile strong {
    font-size: 0.94rem;
  }
  .day-tile.chosen {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 5%, var(--surface));
  }
  .day-add {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 4px;
    border-style: dashed;
    font-size: 0.8rem;
    min-width: 80px;
  }
  .day-info {
    text-transform: capitalize;
    margin-top: 6px;
  }
  .exercise-label {
    margin: 24px 0 8px;
  }
  .exercise-label h3 {
    font-size: 1rem;
  }
  .plan-list {
    padding: 0;
    list-style: none;
    margin: 0;
  }
  .plan-list li {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px 0;
    border-top: 1px solid var(--border);
  }
  .plan-list li[draggable='true'] {
    cursor: grab;
  }
  .ordinal {
    font-size: 0.86rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .entry {
    flex: 1;
    min-width: 0;
  }
  .entry h3 {
    font-size: 1rem;
    font-weight: 650;
    margin-bottom: 3px;
  }
  .rest-note {
    color: var(--muted);
    font-size: 0.83rem;
    margin-right: 8px;
  }
  .add-item {
    margin-top: 12px;
  }
  .remove-item {
    margin-right: auto;
  }
  .warm-row {
    display: flex;
    align-items: flex-end;
    gap: 8px;
  }
  .warm-row label {
    flex: 1;
  }
  @media (max-width: 600px) {
    .rest-note,
    .plan-mark {
      display: none;
    }
    .plan-line .ed-actions {
      gap: 4px;
    }
    .entry h3 {
      font-size: 0.94rem;
    }
    .move-pair {
      gap: 2px;
    }
    .day-tile {
      min-width: 130px;
    }
  }
</style>
