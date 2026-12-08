<script lang="ts">
  import { Plus, Search, X, ShieldAlert, Clock, Layers, ChevronRight } from '@lucide/svelte';
  import { labels, type Exercise, type Lang, type WeightType } from './catalog';
  import Anatomy from './Anatomy.svelte';
  import Movement from './Movement.svelte';
  import EditorDialog from './EditorDialog.svelte';
  import './editor.css';
  let {
    exercises,
    lang,
    oncreate,
  }: { exercises: Exercise[]; lang: Lang; oncreate: (exercise: Exercise) => void } = $props();
  const t = (uk: string, en: string) => (lang === 'uk' ? uk : en);
  let query = $state(''),
    equipment = $state(''),
    movement = $state(''),
    group = $state(''),
    visible = $state(12);
  let activeId = $state(''),
    mode = $state<'movement' | 'muscles'>('movement'),
    draft = $state<Exercise | null>(null),
    error = $state('');
  let active = $derived(exercises.find((e) => e.id === activeId));
  let results = $derived(
    exercises.filter(
      (e) =>
        (!group || e.group === group) &&
        (!equipment || e.equipment === equipment) &&
        (!movement || e.movement === movement) &&
        [e.name.en, e.name.uk, labels(e.group, lang), labels(e.equipment, lang)]
          .join(' ')
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
    ),
  );
  const groups = [
    'chest',
    'back',
    'shoulders',
    'biceps',
    'triceps',
    'quadriceps',
    'hamstrings',
    'glutes',
    'calves',
    'abs',
    'forearms',
    'lowerBack',
  ];
  let equipmentOptions = $derived([...new Set(exercises.map((x) => x.equipment))]);
  let movementOptions = $derived([...new Set(exercises.map((x) => x.movement))]);
  let muscles = $derived([...new Set(exercises.flatMap((x) => [...x.primary, ...x.secondary]))]);
  let variants = $derived(exercises.filter((x) => !x.id.startsWith('custom-')));
  const types: WeightType[] = ['barbell', 'per-dumbbell', 'added', 'machine', 'bodyweight', 'external', 'assisted', 'none'];
  function show(id: string) {
    activeId = id;
    mode = 'movement';
  }
  function resetFilters() {
    query = group = equipment = movement = '';
    visible = 12;
  }
  function createFrom(template: Exercise) {
    const copy = structuredClone($state.snapshot(template));
    draft = {
      ...copy,
      id: draft?.id ?? 'custom-' + crypto.randomUUID(),
      illustrationId: template.illustrationId ?? template.id,
      name: draft?.name ?? { uk: '', en: '' },
    };
    error = '';
  }
  function save() {
    if (!draft) return;
    if (
      !draft.name.uk.trim() ||
      !draft.name.en.trim() ||
      draft.reps[0] > draft.reps[1] ||
      draft.primary.length === 0 ||
      draft.primary.some((m) => draft?.secondary.includes(m))
    ) {
      error = t(
        'Вкажіть обидві назви, коректний діапазон повторень і різні основні та допоміжні м’язи.',
        'Enter both names, an ordered rep range and distinct primary and secondary muscles.',
      );
      return;
    }
    const created = $state.snapshot(draft);
    created.name = { uk: created.name.uk.trim(), en: created.name.en.trim() };
    oncreate(created);
    draft = null;
    resetFilters();
    show(created.id);
  }
</script>

<section class="ed-page library">
  <div class="ed-heading">
    <div>
      <h1>{t('Вправи', 'Exercises')}</h1>
      <p class="ed-muted">
        {t('Техніка виконання, м’язи та обладнання.', 'Movement technique, muscle groups and equipment.')}
      </p>
    </div>
    <button class="ed-button" onclick={() => createFrom(variants[0])}
      ><Plus size={17} />{t('Створити вправу', 'Create exercise')}</button
    >
  </div>
  <div class="filters ed-panel">
    <label class="ed-search"
      ><Search size={18} /><input
        aria-label={t('Пошук вправ', 'Search exercises')}
        placeholder={t('Пошук вправ…', 'Search exercises…')}
        bind:value={query}
        oninput={() => (visible = 12)}
      /></label
    >
    <div class="filter-options">
      <label class="ed-filter"
        >{t('Група м’язів', 'Muscle group')}<select bind:value={group} onchange={() => (visible = 12)}
          ><option value="">{t('Усі групи', 'All muscle groups')}</option>{#each groups as key}<option
              value={key}>{labels(key, lang)}</option
            >{/each}</select
        ></label
      >
      <label class="ed-filter"
        >{t('Обладнання', 'Equipment')}<select bind:value={equipment} onchange={() => (visible = 12)}
          ><option value="">{t('Усе обладнання', 'All equipment')}</option
          >{#each equipmentOptions as key}<option value={key}>{labels(key, lang)}</option>{/each}</select
        ></label
      >
      <label class="ed-filter"
        >{t('Тип руху', 'Movement type')}<select bind:value={movement} onchange={() => (visible = 12)}
          ><option value="">{t('Усі рухи', 'All movements')}</option>{#each movementOptions as key}<option
              value={key}>{labels(key, lang)}</option
            >{/each}</select
        ></label
      >
    </div>
  </div>
  <div class="ed-between">
    <strong>{t('Каталог вправ', 'Exercise library')} <small>{results.length}</small></strong
    >{#if query || group || equipment || movement}<button class="ed-button" onclick={resetFilters}
        ><X size={15} />{t('Скинути фільтри', 'Clear filters')}</button
      >{/if}
  </div>
  {#if !results.length}<div class="ed-empty">
      {t(
        'Вправ не знайдено. Змініть пошук або фільтри.',
        'No exercises found. Try another search or filter.',
      )}
    </div>{/if}
  <div class="library-grid">
    {#each results.slice(0, visible) as ex (ex.id)}<button class="exercise-card" onclick={() => show(ex.id)}>
        <div class="image"><Movement exercise={ex} {lang} captions={false} /></div>
        <div class="card-body">
          <span class="category">{labels(ex.group, lang)}</span><strong>{ex.name[lang]}</strong><span
            class="ed-muted"
            >{labels(ex.equipment, lang)} · {ex.reps[0]}–{ex.reps[1]} {t('повт.', 'reps')}</span
          >
          {#if ex.kneeSensitive}<span class="sensitivity"
              ><ShieldAlert size={14} />{t('Навантаження на коліно', 'Knee-sensitive')}</span
            >{/if}
        </div></button
      >{/each}
  </div>
  {#if results.length > visible}<button class="ed-button more" onclick={() => (visible += 12)}
      >{t('Показати ще', 'Show more')} ({results.length - visible})</button
    >{/if}
</section>

{#if active}
  <EditorDialog title={active.name[lang]} closeLabel={t('Закрити', 'Close')} onclose={() => (activeId = '')}>
    <div class="detail">
      <div class="segmented">
        <button class:on={mode === 'movement'} onclick={() => (mode = 'movement')}
          >{t('Виконання', 'Movement')}</button
        ><button class:on={mode === 'muscles'} onclick={() => (mode = 'muscles')}
          >{t('Карта м’язів', 'Muscle map')}</button
        >
      </div>
      <div class="detail-art">
        {#if mode === 'movement'}<Movement exercise={active} {lang} />{:else}<Anatomy
            primary={active.primary}
            secondary={active.secondary}
            {lang}
          />{/if}
      </div>
      <div class="ed-actions">
        <span class="ed-chip">{labels(active.equipment, lang)}</span><span class="ed-chip"
          >{labels(active.movement, lang)}</span
        ><span class="ed-chip">{labels(active.difficulty, lang)}</span>{#if active.kneeSensitive}<span
            class="sensitivity"><ShieldAlert size={14} />{t('Навантаження на коліно', 'Knee-sensitive')}</span
          >{/if}
      </div>
      <p>{active.description[lang]}</p>
      <div class="muscle-list">
        <b>{t('Основні м’язи', 'Primary muscles')}</b><span
          >{active.primary.map((m) => labels(m, lang)).join(', ')}</span
        >{#if active.secondary.length}<b>{t('Допоміжні м’язи', 'Secondary muscles')}</b><span
            >{active.secondary.map((m) => labels(m, lang)).join(', ')}</span
          >{/if}
      </div>
      <div>
        <h3>{t('Техніка виконання', 'Technique')}</h3>
        <p>{active.instructions[lang]}</p>
      </div>
      <div>
        <h3>{t('Типові помилки', 'Common mistakes')}</h3>
        <p>{active.mistakes[lang]}</p>
      </div>
      <div>
        <h3>{t('Безпека', 'Safety')}</h3>
        <p>{active.safety[lang]}</p>
      </div>
      <div class="metrics">
        <span><Layers size={16} /> {active.reps.join('–')} {t('повт.', 'reps')}</span><span
          ><Clock size={16} />{active.rest} {t('с', 's')}</span
        ><span
          >{labels(active.weightType, lang)}{active.increment
            ? ' · +' + active.increment + ' ' + t('кг', 'kg')
            : ''}</span
        >
      </div>
      {#if active.alternatives.length}<div>
          <h3>{t('Альтернативи', 'Alternatives')}</h3>
          {#each active.alternatives as id}{@const alt = exercises.find((e) => e.id === id)}{#if alt}<button
                class="alt"
                onclick={() => show(id)}>{alt.name[lang]}<ChevronRight size={16} /></button
              >{/if}{/each}
        </div>{/if}
    </div></EditorDialog
  >
{:else if draft}
  <EditorDialog
    title={t('Створити вправу', 'Create exercise')}
    closeLabel={t('Закрити', 'Close')}
    onclose={() => (draft = null)}
  >
    <form
      class="ed-form"
      onsubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label
        >{t('Зразок руху та ілюстрація', 'Movement and illustration template')}<select
          value={draft.illustrationId}
          onchange={(e) => {
            const template = variants.find((x) => x.id === e.currentTarget.value);
            if (template) createFrom(template);
          }}
          >{#each variants as v}<option value={v.id}>{v.name[lang]}</option>{/each}</select
        ></label
      >
      <div class="ed-fields">
        <label
          >{t('Назва українською', 'Ukrainian name')}<input
            bind:value={draft.name.uk}
            required
            maxlength="120"
          /></label
        ><label
          >{t('Назва англійською', 'English name')}<input
            bind:value={draft.name.en}
            required
            maxlength="120"
          /></label
        >
        <label
          >{t('Група м’язів', 'Muscle group')}<select bind:value={draft.group}
            >{#each groups as g}<option value={g}>{labels(g, lang)}</option>{/each}</select
          ></label
        >
        <label
          >{t('Обладнання', 'Equipment')}<select bind:value={draft.equipment}
            >{#each equipmentOptions as g}<option value={g}>{labels(g, lang)}</option>{/each}</select
          ></label
        >
        <label
          >{t('Тип руху', 'Movement type')}<select bind:value={draft.movement}
            >{#each movementOptions as g}<option value={g}>{labels(g, lang)}</option>{/each}</select
          ></label
        >
        <label
          >{t('Облік ваги', 'Weight measurement')}<select bind:value={draft.weightType}
            >{#each types as g}<option value={g}>{labels(g, lang)}</option>{/each}</select
          ></label
        >
        <label
          >{t('Повторення, мін.', 'Minimum reps')}<input
            required
            type="number"
            min="1"
            max="200"
            bind:value={draft.reps[0]}
          /></label
        >
        <label
          >{t('Повторення, макс.', 'Maximum reps')}<input
            required
            type="number"
            min="1"
            max="200"
            bind:value={draft.reps[1]}
          /></label
        >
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
            required
            type="number"
            step="any"
            min={['bodyweight', 'none'].includes(draft.weightType) ? 0 : 0.05}
            max="100"
            bind:value={draft.increment}
          /></label
        >
      </div>
      <label class="ed-check"
        ><input type="checkbox" bind:checked={draft.kneeSensitive} />{t(
          'Навантаження на коліно',
          'Knee-sensitive exercise',
        )}</label
      >
      <details>
        <summary>{t('Анатомія та техніка', 'Anatomy and technique')}</summary>
        <div class="ed-form">
          <div class="ed-fields">
            <label
              >{t('Основні м’язи', 'Primary muscles')}<select multiple bind:value={draft.primary}
                >{#each muscles as key}<option value={key}>{labels(key, lang)}</option>{/each}</select
              ></label
            >
            <label
              >{t('Допоміжні м’язи', 'Secondary muscles')}<select multiple bind:value={draft.secondary}
                >{#each muscles as key}<option value={key}>{labels(key, lang)}</option>{/each}</select
              ></label
            >
          </div>
          {#each ['uk', 'en'] as language}{@const l = language as Lang}
            <h3>{l === 'uk' ? 'Українська' : 'English'}</h3>
            <label
              >{t('Опис', 'Description')}<textarea bind:value={draft.description[l]} required
              ></textarea></label
            >
            <label
              >{t('Техніка', 'Technique')}<textarea bind:value={draft.instructions[l]} required
              ></textarea></label
            >
            <label
              >{t('Типові помилки', 'Common mistakes')}<textarea bind:value={draft.mistakes[l]} required
              ></textarea></label
            >
            <label>{t('Безпека', 'Safety')}<textarea bind:value={draft.safety[l]} required></textarea></label
            >{/each}
          <label
            >{t('Альтернативи', 'Alternatives')}<select multiple bind:value={draft.alternatives}
              >{#each exercises as x}<option value={x.id}>{x.name[lang]}</option>{/each}</select
            ></label
          >
          <label
            >{t('Складність', 'Difficulty')}<select bind:value={draft.difficulty}
              >{#each ['beginner', 'intermediate'] as x}<option value={x}>{labels(x, lang)}</option
                >{/each}</select
            ></label
          >
        </div>
      </details>
      {#if error}<p class="ed-error" role="alert">{error}</p>{/if}
      <footer>
        <button type="button" class="ed-button" onclick={() => (draft = null)}
          >{t('Скасувати', 'Cancel')}</button
        ><button class="ed-primary">{t('Зберегти', 'Save')}</button>
      </footer>
    </form></EditorDialog
  >
{/if}

<style>
  .filters {
    display: grid;
    gap: 14px;
  }
  .filter-options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .library-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 225px), 1fr));
    gap: 14px;
  }
  .exercise-card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    overflow: hidden;
    text-align: start;
    padding: 0;
    cursor: pointer;
  }
  .exercise-card:hover {
    border-color: var(--accent);
  }
  .image,
  .detail-art {
    background: color-mix(in srgb, var(--bg) 75%, var(--surface));
    display: grid;
    place-items: center;
  }
  .image {
    width: 100%;
    height: 160px;
    padding: 8px;
  }
  .image :global(svg) {
    max-height: 144px;
    width: 100%;
  }
  .card-body {
    display: grid;
    gap: 5px;
    padding: 15px;
  }
  .card-body strong {
    font-size: 1.04rem;
    line-height: 1.3;
  }
  .category {
    color: var(--muted);
    font-size: 0.77rem;
    font-weight: 650;
  }
  .sensitivity {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--accent);
    font-size: 0.82rem;
  }
  .more {
    justify-self: center;
  }
  small {
    padding: 3px 7px;
    border-radius: 4px;
    background: var(--surface);
    font-size: 0.8rem;
  }
  .detail {
    display: grid;
    gap: 16px;
  }
  .detail h3 {
    margin: 0 0 4px;
    font-size: 1rem;
  }
  .detail p {
    margin: 0;
    font-size: 0.95rem;
    line-height: 1.5;
  }
  .detail-art {
    border-radius: 10px;
    padding: 12px;
  }
  .detail-art :global(svg) {
    max-height: 265px;
  }
  .segmented {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    display: flex;
    padding: 3px;
  }
  .segmented button {
    flex: 1;
    background: transparent;
    border: 0;
    border-radius: 6px;
    color: var(--muted);
    min-height: 44px;
    font-weight: 600;
  }
  .segmented button.on {
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 1px 3px #0001;
  }
  .muscle-list {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 10px;
    font-size: 0.9rem;
  }
  .metrics {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    border-block: 1px solid var(--border);
    padding: 10px 0;
  }
  .metrics span,
  .alt {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 0.9rem;
  }
  .alt {
    justify-content: space-between;
    width: 100%;
    text-align: left;
    color: var(--text);
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 10px;
    min-height: 44px;
    margin-top: 6px;
  }
  summary {
    font-weight: 600;
    cursor: pointer;
    min-height: 44px;
  }
  .ed-form details select[multiple] {
    min-height: 110px;
  }
  @media (max-width: 600px) {
    .filter-options {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .filter-options label:last-child {
      grid-column: 1/-1;
    }
    .library-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .image {
      height: 110px;
    }
    .image :global(svg) {
      max-height: 100px;
    }
    .card-body {
      padding: 9px;
    }
    .card-body strong {
      font-size: 0.9rem;
    }
  }
</style>
