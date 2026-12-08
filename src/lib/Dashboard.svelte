<script lang="ts">
import {Clock3,Dumbbell,Layers,Play,Repeat2,CalendarCheck2,ScanLine,ClipboardList,ChevronRight,Check,Lightbulb,History,TriangleAlert} from '@lucide/svelte';
import {labels,type Exercise,type Lang} from './catalog';
import {phaseName,phaseAt,dayName,explain,recommendWorkout,comparable,workingResults,type Day,type Program,type Session} from './training';
import Anatomy from './Anatomy.svelte';
import Button from './components/ui/button/button.svelte';
let {lang,program,day,exercises,history,week,active,onstart,onselect,onprogram,onprogress,frequency}:{lang:Lang;program:Program;day:Day|undefined;exercises:Exercise[];history:Session[];week:number;active:boolean;onstart:(deload:boolean)=>void;onselect:(id:string)=>void;onprogram:()=>void;onprogress:()=>void;frequency:number}=$props();
const t=(u:string,e:string)=>lang==='uk'?u:e;
let today=new Date(), monday=new Date(today);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
const dates=Array.from({length:7},(_,i)=>new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i));
let lookup=$derived(Object.fromEntries(exercises.map(x=>[x.id,x]))), items=$derived(day?.items??[]), sets=$derived(items.reduce((a,p)=>a+p.sets,0));
let done=$derived(history.filter(s=>s.finished && s.finished>=+monday&&s.finished<=+today+86400000&&s.exercises.some(e=>workingResults(e).length)));
let groups=$derived([...new Set(items.map(p=>lookup[p.exerciseId]?.group).filter(Boolean))]);
let primary=$derived([...new Set(items.flatMap(p=>lookup[p.exerciseId]?.primary??[]))]),secondary=$derived([...new Set(items.flatMap(p=>lookup[p.exerciseId]?.secondary??[]))].filter(m=>!primary.includes(m)));
let toggle=$state(false),selection=$state(''),deload=$state(false);
let last=$derived([...history].sort((a,b)=>b.started-a.started)[0]);
let recommended=$derived(items.map(p=>({p,rec:recommendWorkout(p,comparable(p,history,day?.id))})).find(x=>['reduce','deload','discomfort','increase'].includes(x.rec.reason)));
let estimate=$derived(Math.max(5,Math.round((items.reduce((a,p)=>a+p.sets*(p.rest+40),0)/60+8)/5)*5));
</script>
<div class="dashboard-title"><div class="overline"><span class="redline"></span>{t('ТРЕНУВАЛЬНИЙ ЦЕНТР','TRAINING CENTER')}</div><h1>{t('Сьогодні','Today')}</h1></div>
<div class="dashgrid">
<section class="hero">
<div class="hero-content"><div class="overline hero-label"><span></span>{t('ЗАПЛАНОВАНЕ ТРЕНУВАННЯ','SCHEDULED WORKOUT')}</div>
<h2>{day?dayName(day,lang):t('Новий день','New day')}</h2>
<p>{program.name} · {t("Тиждень","Week")} {week}/{program.weeks}</p>
<div class="facts"><span><Clock3/>{estimate} {t('хв','min')}</span><span><Dumbbell/>{new Set(items.map(p=>p.exerciseId)).size} {t('вправ','exercises')}</span><span><Layers/>{sets} {t('підх.','sets')}</span></div>
<div class="herobuttons"><Button class="primary" onclick={()=>onstart(deload)} disabled={!items.length&&!active}><Play size={16} fill="currentColor"/>{active?t('Продовжити','Resume workout'):t('Почати тренування','Start workout')}</Button><button class="swap" onclick={()=>toggle=!toggle} aria-expanded={toggle}><Repeat2 size={16}/>{t('Змінити день','Switch day')}</button></div>
</div></section>
<section class="panel week"><div class="card-title"><span class="miniicon"><CalendarCheck2/></span><h2>{t('Цей тиждень','This week')}</h2></div>
<div class="weeknumber">{done.length}<small> / {frequency}</small></div><div class="muted">{t('тренувань завершено','workouts completed')}</div>
<div class="segments">{#each Array(frequency) as _,i}<i class:filled={i<done.length}></i>{/each}</div>
<div class="weekdays">{#each dates as d}<div class:current={d.getDay()===today.getDay()}><small>{d.toLocaleDateString(lang,{weekday:'short'})}</small><b>{d.getDate()}</b>{#if done.some(s=>new Date(s.finished!).toDateString()===d.toDateString())}<Check size={12}/>{:else}<i class:scheduled={program.days.some(x=>x.weekday===d.getDay())}></i>{/if}</div>{/each}</div></section>
{#if toggle}<section class="panel selector"><label>{t('Тренувальний день','Workout day')} <select value={day?.id} onchange={e=>{onselect(e.currentTarget.value);toggle=false}}>{#each program.days as d}<option value={d.id}>{dayName(d,lang)}</option>{/each}</select></label><button class="plain" onclick={onprogram}>{t('Редагувати розклад','Edit schedule')}</button></section>{/if}
<section class="panel plan"><header class="card-title"><span class="miniicon"><ClipboardList/></span><h2>{t('План тренування','Workout plan')}</h2><button class="icon last" title={t('Редагувати програму','Edit program')} onclick={onprogram}><ChevronRight size={18}/></button></header>
<div class="listhead"><span>{t('ВПРАВА','EXERCISE')}</span><span>{t('ПІДХ. × ПОВТ.','SETS × REPS')}</span></div>
{#each items as p,i}{@const ex=lookup[p.exerciseId]}<button class="exrow" onclick={()=>selection=selection===p.id?'':p.id} aria-expanded={selection===p.id}><span class="ord">{String(i+1).padStart(2,'0')}</span><div><b>{ex?.name[lang]}</b><small>{p.role==='top'?t('Важкий підхід','Top set'):p.role==='backoff'?t('Полегшені підходи','Back-off sets'):labels(ex?.group??'',lang)}{#if ex?.kneeSensitive} <TriangleAlert size={12}/>{/if}</small></div><strong>{p.sets} × {p.min}{p.max!==p.min?'–'+p.max:''}</strong><ChevronRight size={15}/></button>
{#if selection===p.id}<div class="rowdetail"><b>{p.weight??t('Калібрування','Calibrate')} {p.weight!==null?t('кг','kg'):''} · RIR {p.rir} · {p.rest} {t('с','s')}</b><p>{ex?.instructions[lang]}</p></div>{/if}{/each}</section>
<div class="sidecards"><section class="panel map"><header class="card-title"><span class="miniicon"><ScanLine/></span><h2>{t('Карта м’язів','Muscle map')}</h2></header>
<div class="anatomy"><Anatomy {primary} {secondary} {lang}/></div><div class="legend"><span><i></i>{t('Основні','Primary')}</span><span><i></i>{t('Допоміжні','Secondary')}</span></div><div class="chips">{#each groups as g}<span>{labels(g,lang)}</span>{/each}</div></section>
<section class="panel note"><header class="card-title"><span class="miniicon"><Lightbulb/></span><h2>{t('Порада тренера','Coach notes')}</h2></header><p>{recommended?explain(recommended.rec.reason,lang):t('Залишайте запас повторень за планом. Для нових тренажерів підберіть вагу за фактичним RIR.','Keep the prescribed repetitions in reserve. Calibrate unfamiliar machine loads using actual RIR.')}</p>{#if phaseAt(program,week)}<p>{phaseName(phaseAt(program,week)!,lang)}</p>{/if}<label><input type="checkbox" bind:checked={deload}/> {t('Полегшене тренування','Use deload session')}</label></section>
<section class="panel note"><header class="card-title"><span class="miniicon"><History/></span><h2>{t('Остання сесія','Last session')}</h2></header><p>{last?dayName({name:last.dayName},lang)+' · '+last.exercises.flatMap(workingResults).length+' '+t('робочих підходів','working sets'):t('Завершені тренування з’являться тут.','Completed workouts will appear here.')}</p>{#if last}<button class="plain" onclick={onprogress}>{t('Переглянути журнал','View history')}</button>{/if}</section></div></div>
