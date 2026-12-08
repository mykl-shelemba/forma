<script lang="ts">
import {untrack} from 'svelte';
import {athleteSchema,type Athlete} from './repository';
import type {Lang} from './catalog';
import {UserRound,Save} from '@lucide/svelte';
import {parseLift} from './coach';
import {epley} from './training';
import {approaches,primaryGoals,bodyGoals,limitations,normalizeApproach,normalizeGoal,normalizeBodyGoal,parseLimitations} from './profile-options';
let {athlete,lang,onsave}:{athlete:Athlete;lang:Lang;onsave:(a:Athlete)=>void}=$props();
const t=(u:string,e:string)=>lang==='uk'?u:e;
const normalize=(a:Athlete):Athlete=>({...a,approach:normalizeApproach(a.approach),goal:normalizeGoal(a.goal),secondary:normalizeBodyGoal(a.secondary),limitation:parseLimitations(a.limitation).join(',')});
let draft=$state<Athlete>(untrack(()=>normalize(athlete)));
$effect(()=>{const a=athlete;draft=normalize(a)});
let msg=$state('');
type Field=[keyof Athlete,string,string,string?];
const sections:{uk:string;en:string;hint?:[string,string];fields:Field[]}[]=[
 {uk:'Тіло',en:'Body',fields:[['name','Ім’я','Name'],['age','Вік','Age'],['height','Зріст · см','Height · cm'],['weight','Маса · кг','Body weight · kg'],['fat','Оцінка жиру · %','Estimated body fat · %'],['neck','Шия · см','Neck · cm'],['waist','Талія · см','Waist · cm'],['arm','Біцепс · см','Biceps · cm']]},
 {uk:'Тренування',en:'Training',fields:[['experience','Досвід · років','Training years','5–8'],['frequency','Тренувань на тиждень','Sessions per week'],['target','Цільова маса · кг','Target weight · kg','80–82']]},
 {uk:'Поточні результати',en:'Current lifts',hint:['Вкажіть недавній важкий підхід: вага × повторення, напр. 100 × 6 (можна 100x6, 100 X 6 або 100*6). З нього оцінюється 1ПМ — вага, яку ви підняли б один раз: вага × (1 + повторення / 30) (формула Еплі). 100 × 6 → 100 × 1,2 = 120 кг. Від цих оцінок рахуються стартові ваги для всієї програми, а далі їх коригують ваші реальні результати.','Enter a recent hard set: weight × reps, e.g. 100 × 6 (100x6, 100 X 6 or 100*6 also work). It estimates your 1RM — the weight you could lift once: weight × (1 + reps / 30) (Epley formula). 100 × 6 → 100 × 1.2 = 120 kg. Starting loads for the whole program are calculated from these estimates, then your real results take over.'],
  fields:[['bench','Жим · кг × повтори','Bench · kg × reps','100 × 6'],['deadlift','Тяга · кг × повтори','Deadlift · kg × reps','140 × 4'],['curl','EZ-згинання · кг × повтори','EZ curl · kg × reps','40 × 10'],['squat','Присідання · кг × повтори','Squat · kg × reps','100 × 5']]}
];
const numeric=(k:keyof Athlete)=>typeof athlete[k]==='number';
const lifts=new Set<keyof Athlete>(['bench','deadlift','curl','squat']);
/** Live 1RM estimate under each lift field, so the starting-load maths is visible. */
function estimate(key:keyof Athlete){
 const text=String(draft[key]??'').trim();if(!lifts.has(key)||!text)return null;
 const l=parseLift(text);
 if(!l)return {ok:false,text:/^\d+(?:[.,]\d+)?$/.test(text)&&key==='squat'?t('Вказано лише вагу — додайте повторення, напр. 100 × 5.','Weight only — add reps, e.g. 100 × 5.'):t('Формат: вага × повторення, напр. 100 × 6.','Format: weight × reps, e.g. 100 × 6.')};
 const max=Math.round(epley(l.weight,l.reps)*10)/10;
 return {ok:true,text:`≈ ${t('1ПМ','1RM')} ${max} ${t('кг','kg')} = ${l.weight} × (1 + ${l.reps}/30)${l.reps>10?' · '+t('понад 10 повторень — оцінка менш точна','over 10 reps — less accurate'):''}`};
}
let picked=$derived(new Set(draft.limitation.split(',').filter(Boolean)));
function toggle(code:string){const next=new Set(picked);if(next.has(code))next.delete(code);else next.add(code);draft.limitation=limitations.map(o=>o.value).filter(v=>next.has(v)).join(',');msg=''}
const hintOf=(options:typeof approaches,value:string)=>options.find(o=>o.value===value)?.hint?.[lang];
function save(){const parsed=athleteSchema.safeParse($state.snapshot(draft));if(!parsed.success){msg=t('Перевірте значення полів.','Check your field values.');return}onsave(parsed.data);msg=t('Профіль збережено','Profile saved')}
</script>
<h1>{t('Профіль','Profile')}</h1>
<form class="panel profile" onsubmit={e=>{e.preventDefault();save()}}>
<h2><UserRound size={20}/>{t('Профіль атлета','Athlete profile')}</h2>
{#each sections as section,i}<fieldset><legend>{t(section.uk,section.en)}</legend>{#if section.hint}<p class="hint">{t(...section.hint)}</p>{/if}
 <div class="fieldgrid">{#each section.fields as [key,uk,en,placeholder]}<label>{t(uk,en)}<input aria-describedby={estimate(key)?'est-'+key:undefined} required={numeric(key)||key==='name'} type={numeric(key)?'number':'text'} step="any" {placeholder} value={draft[key]} oninput={e=>{Object.assign(draft,{[key]:numeric(key)?e.currentTarget.valueAsNumber:e.currentTarget.value});msg=''}}/>{#if estimate(key)}{@const est=estimate(key)!}<small id={'est-'+key} aria-hidden="true" class:warn={!est.ok}>{est.text}</small>{/if}</label>{/each}
 {#if i===1}
  <label>{t('Підхід','Approach')}<select bind:value={draft.approach} onchange={()=>msg=''}><option value="">—</option>{#each approaches as o}<option value={o.value}>{o[lang]}</option>{/each}</select>{#if hintOf(approaches,draft.approach)}<small>{hintOf(approaches,draft.approach)}</small>{/if}</label>
  <label>{t('Основна мета','Primary goal')}<select bind:value={draft.goal} onchange={()=>msg=''}><option value="">—</option>{#each primaryGoals as o}<option value={o.value}>{o[lang]}</option>{/each}</select><small>{t('Що головне в тренуваннях. Програма лишається пауербілдингом; мета відображається в підказках.','What matters most in training. The program stays powerbuilding; the goal frames the advice.')}</small></label>
  <label>{t('Мета щодо маси тіла','Body-weight goal')}<select bind:value={draft.secondary} onchange={()=>msg=''}><option value="">—</option>{#each bodyGoals as o}<option value={o.value}>{o[lang]}</option>{/each}</select><small>{t('Визначає, яку зміну маси тренер вважає нормальною.','Sets which weight trend the coach treats as on track.')}</small></label>
 {/if}</div></fieldset>{/each}
<fieldset><legend>{t('Фізичні обмеження','Physical limitations')}</legend>
 <p class="hint">{t('Оберіть усе, що турбує під навантаженням. Для колін додається щоденне питання про стан і обережніші ваги у вправах з навантаженням на коліно.','Select anything that bothers you under load. Knees add a daily check-in question and more cautious loads on knee-loading exercises.')}</p>
 <div class="chips" role="group" aria-label={t('Фізичні обмеження','Physical limitations')}>{#each limitations as o}<button type="button" aria-pressed={picked.has(o.value)} onclick={()=>toggle(o.value)}>{o[lang]}</button>{/each}</div>
 {#if !picked.size}<p class="hint">{t('Обмежень не вказано.','No limitations selected.')}</p>{/if}</fieldset>
<div class="savebar"><button class="primary"><Save size={17}/>{t('Зберегти зміни','Save changes')}</button> <span role="status">{msg}</span></div></form>
<style>
 .profile{padding:24px}.profile h2{display:flex;align-items:center;gap:12px}
 fieldset{border:0;border-top:1px solid var(--border);padding:18px 0 6px;margin:0;min-width:0}legend{font-weight:700;font-size:.95rem;padding:0 8px 0 0}
 .hint{color:var(--muted);font-size:.84rem;margin:6px 0 12px}
 .fieldgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:18px;margin:12px 0 18px}
 .fieldgrid label{display:grid;gap:5px;font-size:.88rem;color:var(--muted);align-content:start}.fieldgrid small{font-size:.78rem;line-height:1.35}.fieldgrid small.warn{color:#b45309}
 input,select{width:100%;min-height:44px}
 .chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
 .chips button{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--border);background:var(--bg);color:var(--text);font:inherit;font-size:.9rem;cursor:pointer}
 .chips button[aria-pressed='true']{background:#dc2626;border-color:#dc2626;color:#fff}
 .chips button[aria-pressed='true']::before{content:'✓ '}
 .savebar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px}
</style>
