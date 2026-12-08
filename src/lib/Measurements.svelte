<script lang="ts">
import Trend from './Trend.svelte';
import {navyFat} from './analytics';
import {bodyGuidance} from './coach';
import {normalizeBodyGoal} from './profile-options';
import {measurementSchema} from './validation';
import type {Journal,Measurement} from './repository';
import type {Lang} from './catalog';
let {journal,lang,from,to,onchange}:{journal:Journal;lang:Lang;from:number;to:number;onchange:(j:Partial<Journal>)=>void}=$props();
const t=(u:string,e:string)=>lang==='uk'?u:e;
let metric=$state<'weight'|'waist'|'arm'|'fat'>('weight'),open=$state(false),draft=$state<Measurement>({time:0,weight:0,waist:0,neck:0,arm:0,fat:0}),message=$state('');
const fields=[['weight','Маса','Weight','kg'],['waist','Талія','Waist','cm'],['neck','Шия','Neck','cm'],['arm','Біцепс','Biceps','cm'],['chest','Груди','Chest','cm'],['shoulder','Обхват плечей','Shoulders','cm'],['thigh','Стегно','Thigh','cm'],['calf','Гомілка','Calf','cm'],['fat','Оцінка жиру','Estimated body fat','%'],['hip','Обхват таза','Hip','cm']] as const;
let guide=$derived(bodyGuidance(journal.measurements,journal.athlete));
let filtered=$derived(journal.measurements.filter(m=>m.time>=from&&m.time<=to).toSorted((a,b)=>a.time-b.time)),last=$derived(filtered.at(-1)),navy=$derived(last?navyFat(last.formula,journal.athlete.height,last.waist,last.neck,last.hip):null);
let lean=$derived(last&&(navy??last.fat)>0?last.weight*(1-(navy??last.fat)/100):0),weekly=$derived(filtered.filter(x=>x.weight>0&&x.time>(last?.time??Date.now())-7*86400000));
function add(){const a=journal.athlete;draft={weight:a.weight,waist:a.waist,arm:a.arm,neck:a.neck,fat:a.fat,...journal.measurements.at(-1),time:Date.now(),photo:undefined,storagePath:undefined};open=true;message=''}
function save(){const res=measurementSchema.safeParse(draft);if(!res.success||!draft.weight){message=t('Вкажіть масу й перевірте заміри.','Enter weight and check the measurements.');return}const {weight,waist,arm,neck,fat}=res.data;onchange({measurements:[...journal.measurements,res.data],athlete:{...journal.athlete,weight,waist,arm,neck,fat}});open=false}
</script>
<section class="panel analytics"><header><h2>{t('Склад тіла','Body composition')}</h2><button class="plain" onclick={add}>{t('Додати замір','Log measurement')}</button></header>
<select aria-label={t('Показник','Metric')} bind:value={metric}>{#each fields.filter(f=>['weight','waist','arm','fat'].includes(f[0])) as f}<option value={f[0]}>{t(f[1],f[2])}</option>{/each}</select>
<Trend points={filtered.filter(m=>m[metric]>0).map(m=>({time:m.time,value:m[metric]}))} title={metric} unit={metric==='weight'?'kg':metric==='fat'?'%':'cm'} {lang}/>
<p class="guide">{#if guide.ratePerWeek!==null}{t('Зміна маси','Weight change')}: <b>{guide.ratePerWeek>0?'+':''}{guide.ratePerWeek.toFixed(2)} %/{t('тиж.','wk')}</b>{guide.ratePerWeek<(normalizeBodyGoal(journal.athlete.secondary)==='fat-loss'?-1:-.5)?' · '+(normalizeBodyGoal(journal.athlete.secondary)==='fat-loss'?t('швидше за ≈1 %/тиж.','faster than ~1%/wk'):t('швидше, ніж потрібно для рекомпозиції','faster than needed for recomposition')):''} · {/if}{#if guide.protein}{t('Орієнтир білка','Protein guide')}: <b>{guide.protein[0]}–{guide.protein[1]} {t('г/день','g/day')}</b> (1.6–2.2 {t('г/кг','g/kg')}, Morton 2018){/if}. {t('Усі показники — оцінки, не медичні дані.','All values are estimates, not medical data.')}</p>
{#if last}<div class="numbers"><span>{t('Середня маса за 7 днів','7-day average')}<b>{weekly.length?(weekly.reduce((n,x)=>n+x.weight,0)/weekly.length).toFixed(1):'—'} kg</b></span><span>{t('Талія / зріст','Waist / height')}<b>{journal.athlete.height&&last.waist?(last.waist/journal.athlete.height).toFixed(2):'—'}</b></span><span>{t('Оцінка US Navy','US Navy estimate')}<b>{navy?.toFixed(1)??'—'} %</b></span><span>{t('Оцінка сухої маси','Estimated lean mass')}<b>{lean?lean.toFixed(1):'—'} kg</b></span><span>{t('Оцінка FFMI','Estimated FFMI')}<b>{lean&&journal.athlete.height?(lean/(journal.athlete.height/100)**2).toFixed(1):'—'}</b></span></div>{/if}
{#if open}<form onsubmit={e=>{e.preventDefault();save()}}><div class="measurefields">{#each fields as f}<label>{t(f[1],f[2])} ({f[3]})<input type="number" step=".1" min="0" max={f[0]==='fat'?80:600} value={draft[f[0]]||''} oninput={e=>Object.assign(draft,{[f[0]]:e.currentTarget.valueAsNumber||0})}/></label>{/each}<label>{t('Формула US Navy','US Navy equation')}<select bind:value={draft.formula}><option value={undefined}>—</option><option value="male">{t('Чоловіча','Male')}</option><option value="female">{t('Жіноча','Female')}</option></select></label></div><button class="primary">{t('Зберегти замір','Save measurement')}</button> <button type="button" class="plain" onclick={()=>open=false}>{t('Скасувати','Cancel')}</button><p role="status">{message}</p></form>{/if}
</section>

<style>.guide{color:var(--muted);font-size:.85rem;margin:8px 0}</style>
