<script lang="ts">
 import {untrack} from 'svelte';
 import {Moon,Battery,Activity,Play} from '@lucide/svelte';
 import EditorDialog from './EditorDialog.svelte';
 import {readinessLevel,type Readiness} from './coach';
 import type {Lang} from './catalog';
 import {limitations,label} from './profile-options';
 let {lang,last,limits=[],onstart,oncancel}:{lang:Lang;last?:Readiness;limits?:string[];onstart:(r:Readiness|null)=>void;oncancel:()=>void}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 // Starts from neutral values, not the previous check-in, so a skipped answer never repeats a bad day.
 let r=$state<Readiness>({sleep:untrack(()=>last?.sleep)??7.5,soreness:2,energy:3,knee:0,joints:{}});
 let knees=$derived(limits.filter(x=>x.startsWith('knee'))),others=$derived(limits.filter(x=>!x.startsWith('knee')));
 let worst=$derived(Math.max(r.knee,...Object.values(r.joints??{}).map(n=>n??0)));
 const area=(code:string)=>label(limitations,code,lang);
 let level=$derived(readinessLevel(r));
 const scale=(n:number)=>Array.from({length:n},(_,i)=>i+1);
 const effects={good:['Звичайний план.','Normal plan.'],reduced:['Без збільшення ваги сьогодні.','No load increases today.'],poor:['−5 % ваги, +1 RIR, на один підхід менше у вправах з 3+ підходами.','−5% load, +1 RIR, one set fewer on exercises with 3+ sets.']} as const;
</script>
<EditorDialog title={t('Як ви сьогодні?','How are you today?')} closeLabel={t('Скасувати','Cancel')} onclose={oncancel}>
 <div class="checkin">
  <p class="muted">{t('Необов’язково. Відповіді коригують лише сьогоднішнє тренування.','Optional. Answers only adjust today’s workout.')}</p>
  <label class="row"><span><Moon size={17}/>{t('Сон, год','Sleep, hours')}</span>
   <div class="stepper"><button type="button" aria-label={t('Менше сну','Less sleep')} onclick={()=>r.sleep=Math.max(0,r.sleep-.5)}>−</button><output aria-live="polite">{r.sleep}</output><button type="button" aria-label={t('Більше сну','More sleep')} onclick={()=>r.sleep=Math.min(14,r.sleep+.5)}>+</button></div></label>
  <fieldset><legend><Activity size={17}/>{t('Біль у м’язах (1 — немає, 5 — сильний)','Muscle soreness (1 none – 5 severe)')}</legend>
   <div class="scale">{#each scale(5) as n}<button type="button" aria-pressed={r.soreness===n} onclick={()=>r.soreness=n}>{n}</button>{/each}</div></fieldset>
  <fieldset><legend><Battery size={17}/>{t('Енергія (1 — дуже низька, 5 — висока)','Energy (1 very low – 5 high)')}</legend>
   <div class="scale">{#each scale(5) as n}<button type="button" aria-pressed={r.energy===n} onclick={()=>r.energy=n}>{n}</button>{/each}</div></fieldset>
  {#if knees.length}<fieldset><legend>{knees.length>1?t('Коліна','Knees'):area(knees[0])} {t('(0 — без дискомфорту, 10 — дуже сильний)','(0 no discomfort – 10 severe)')}</legend>
   <div class="scale knee">{#each [0,...scale(10)] as n}<button type="button" aria-pressed={r.knee===n} onclick={()=>r.knee=n}>{n}</button>{/each}</div></fieldset>{/if}
  {#each others as code}<fieldset><legend>{area(code)} {t('(0 — без дискомфорту, 10 — дуже сильний)','(0 no discomfort – 10 severe)')}</legend>
   <div class="scale knee">{#each [0,...scale(10)] as n}<button type="button" aria-pressed={(r.joints?.[code]??0)===n} onclick={()=>r.joints={...r.joints,[code]:n}}>{n}</button>{/each}</div></fieldset>{/each}
  {#if worst>=3}<p class="notice" role="note">{worst>=5?t('Розгляньте пропуск вправ, що навантажують цю ділянку. При гострому болю, набряку, нестабільності, онімінні чи «заклинюванні» не тренуйтеся та зверніться до фахівця.','Consider skipping exercises that load this area. With sharp pain, swelling, instability, numbness or locking, do not train and seek professional assessment.'):t('Вправи, що навантажують цю ділянку: −10 % ваги та RIR 3–4.','Exercises that load this area: −10% load and RIR 3–4.')}</p>{/if}
  <p class="result" data-level={level}><b>{level==='good'?t('Готовність: добра','Readiness: good'):level==='reduced'?t('Готовність: знижена','Readiness: reduced'):t('Готовність: низька','Readiness: low')}</b> · {effects[level][lang==='uk'?0:1]}</p>
  <p class="muted small">{t('Це авторегуляція навантаження, а не медична оцінка.','This is load autoregulation, not a medical assessment.')}</p>
  <div class="actions"><button type="button" class="primary big" onclick={()=>onstart($state.snapshot(r))}><Play size={17}/>{t('Застосувати й почати','Apply and start')}</button>
   <button type="button" class="plain big" onclick={()=>onstart(null)}>{t('Почати без опитування','Start without check-in')}</button></div>
 </div>
</EditorDialog>
<style>
 .checkin{display:grid;gap:16px}.muted{color:var(--muted);margin:0}.small{font-size:.8rem}
 .row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:600}
 .row span,legend{display:flex;align-items:center;gap:8px;font-weight:600;margin-bottom:8px}
 fieldset{border:0;padding:0;margin:0}
 .stepper{display:flex;align-items:center;gap:6px}.stepper output{min-width:48px;text-align:center;font-size:1.3rem;font-weight:700;font-variant-numeric:tabular-nums}
 .stepper button,.scale button{min-width:44px;min-height:44px;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);font:inherit;font-weight:650;cursor:pointer}
 .scale{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.scale.knee{grid-template-columns:repeat(6,1fr)}
 .scale button[aria-pressed='true']{background:var(--text);color:var(--surface);border-color:var(--text)}
 .result{margin:0;padding:12px;border-radius:10px;background:var(--bg);border-left:4px solid #16a34a}
 .result[data-level='reduced']{border-left-color:#d97706}.result[data-level='poor']{border-left-color:#dc2626}
 .notice{margin:0;padding:10px 12px;border-radius:10px;background:#fef2f2;color:#991b1b;font-size:.88rem}
 :global(.dark) .notice{background:#3b1414;color:#fecaca}
 .actions{display:grid;gap:8px;position:sticky;bottom:-18px;background:var(--surface);padding:10px 0 4px;margin-top:-6px}.big{min-height:52px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:12px;font-size:1rem}
</style>
