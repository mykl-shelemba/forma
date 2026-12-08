<script lang="ts">
 import {Target,Pencil,Check,RotateCcw} from '@lucide/svelte';
 import {proposeGoals,goalProgress,type Goal,type GoalState} from './coach';
 import {evidence} from './evidence';
 import type {Journal} from './repository';
 import type {Exercise,Lang} from './catalog';
 let {journal,exercises,lang,onchange}:{journal:Journal;exercises:Exercise[];lang:Lang;onchange:(j:Partial<Journal>)=>void}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let proposed=$derived(proposeGoals(journal.athlete,journal.history,journal.measurements));
 let goals=$derived(journal.goals??proposed),saved=$derived(!!journal.goals);
 let editing=$state(''),target=$state(0),min=$state(0),max=$state(0),msg=$state('');
 const states:Record<GoalState,[string,string]>={achieved:['Досягнуто','Achieved'],onTrack:['За графіком','On track'],behind:['Відстає','Behind'],insufficient:['Недостатньо даних','Not enough data']};
 const unit=(g:Goal)=>g.kind==='waist'?t('см','cm'):t('кг','kg');
 const title=(g:Goal)=>g.kind==='strength'?(exercises.find(e=>e.id===g.exerciseId)?.name[lang]??g.exerciseId)+' · e1RM':g.kind==='bodyweight'?t('Маса тіла (7-денне середнє)','Body weight (7-day average)'):t('Обхват талії','Waist circumference');
 const fmt=(n:number|null)=>n===null?'—':(Math.round(n*10)/10).toLocaleString(lang);
 function edit(g:Goal){editing=g.id;target=g.target;min=g.min??g.target;max=g.max??g.target;msg=''}
 function store(g:Goal){
  const bad=!Number.isFinite(target)||target<=0||(g.kind==='bodyweight'&&(!Number.isFinite(min)||!Number.isFinite(max)||min<=0||min>max));
  if(bad){msg=t('Перевірте значення цілі.','Check the goal values.');return}
  const next:Goal=g.kind==='bodyweight'?{...g,min,max,target:(min+max)/2,source:'user'}:{...g,target,source:'user'};
  onchange({goals:goals.map(x=>x.id===g.id?next:x)});editing=''
 }
 function share(g:Goal,current:number|null){
  if(current===null)return 0;
  if(g.kind==='bodyweight')return current>=(g.min??0)&&current<=(g.max??0)?100:50;
  const span=g.target-g.start;if(span===0)return 100;
  return Math.max(0,Math.min(100,(current-g.start)/span*100));
 }
</script>
<section class="panel analytics goals"><header><h2><Target size={19}/>{t('Цілі на цикл','Cycle goals')}</h2>
 {#if !saved&&proposed.length}<button class="primary" onclick={()=>onchange({goals:proposed})}><Check size={16}/>{t('Прийняти запропоновані','Accept proposed')}</button>
 {:else}<button class="plain" onclick={()=>{if(confirm(t('Замінити цілі новими пропозиціями з урахуванням поточних даних?','Replace goals with fresh proposals based on current data?')))onchange({goals:proposed})}}><RotateCcw size={15}/>{t('Нові пропозиції','Re-propose')}</button>{/if}</header>
 <p class="muted">{saved?t('Цілі не змінюють вагу автоматично — лише показують, чи ви на шляху.','Goals never change loads automatically — they show whether you are on course.'):t('Запропоновано з профілю та історії. Приріст сили для 5+ років стажу — близько 2,5 % за 12 тижнів (евристика).','Proposed from your profile and history. Strength gain for 5+ years of training: ~2.5% over 12 weeks (heuristic).')}</p>
 {#if !goals.length}<p class="muted">{t('Заповніть профіль (жим і тяга «кг × повтори», талія, цільова маса) або завершіть кілька тренувань — тоді з’являться пропозиції цілей.','Fill in your profile (bench and deadlift as “kg × reps”, waist, target weight) or finish a few workouts to get goal proposals.')}</p>{/if}
 <ul>{#each goals as g (g.id)}{@const p=goalProgress(g,journal.history,journal.measurements)}<li>
  <div class="head"><b>{title(g)}</b><span class="state" data-state={p.state}>{states[p.state][lang==='uk'?0:1]}</span></div>
  <div class="nums"><span>{t('Старт','Start')} <b>{fmt(g.start)}</b></span><span>{t('Зараз','Now')} <b>{fmt(p.current)}</b></span><span>{t('Ціль','Target')} <b>{g.kind==='bodyweight'?fmt(g.min??0)+'–'+fmt(g.max??0):fmt(g.target)}</b> {unit(g)}</span>{#if p.projected!==null&&g.kind!=='bodyweight'}<span>{t('Прогноз','Projected')} <b>{fmt(p.projected)}</b></span>{/if}</div>
  <div class="bar" role="progressbar" aria-label={title(g)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share(g,p.current))}><i style={'width:'+share(g,p.current)+'%'}></i></div>
  <small class="muted">{t('До','By')} {new Date(g.targetDate).toLocaleDateString(lang,{day:'numeric',month:'short',year:'numeric'})}{g.source==='user'?' · '+t('власна ціль','your target'):''}</small>
  {#if saved}{#if editing===g.id}<form class="edit" onsubmit={e=>{e.preventDefault();store(g)}}>
   {#if g.kind==='bodyweight'}<label>{t('Від, кг','From, kg')}<input type="number" step="0.1" bind:value={min}/></label><label>{t('До, кг','To, kg')}<input type="number" step="0.1" bind:value={max}/></label>
   {:else}<label>{t('Ціль','Target')}, {unit(g)}<input type="number" step={g.kind==='waist'?0.5:2.5} bind:value={target}/></label>{/if}
   <button class="primary">{t('Зберегти ціль','Save goal')}</button><button type="button" class="plain" onclick={()=>editing=''}>{t('Скасувати','Cancel')}</button>{#if msg}<p role="alert">{msg}</p>{/if}</form>
  {:else}<button class="plain small" onclick={()=>edit(g)} aria-label={t('Змінити ціль','Edit goal')+': '+title(g)}><Pencil size={14}/>{t('Змінити','Edit')}</button>{/if}{/if}
 </li>{/each}</ul>
 <details><summary>{t('Джерела','Sources')}</summary><p class="muted">{evidence.heuristic.finding[lang]}</p><p class="muted">{evidence.weightRate.finding[lang]} <cite>{evidence.weightRate.citation}</cite></p></details>
</section>
<style>
 .goals header{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.goals h2{display:flex;align-items:center;gap:8px;margin:0}
 .goals ul{list-style:none;padding:0;margin:12px 0;display:grid;gap:10px}.goals li{background:var(--bg);border-radius:12px;padding:12px;display:grid;gap:8px}
 .head{display:flex;justify-content:space-between;gap:8px;align-items:center}.nums{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem;color:var(--muted)}.nums b{color:var(--text);font-variant-numeric:tabular-nums}
 .state{font-size:.75rem;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--surface);border:1px solid var(--border);white-space:nowrap}
 .state[data-state='achieved'],.state[data-state='onTrack']{color:#15803d;border-color:#86efac}.state[data-state='behind']{color:#b45309;border-color:#fcd34d}
 .bar{height:6px;border-radius:9px;background:var(--border);overflow:hidden}.bar i{display:block;height:100%;background:#dc2626}
 .muted{color:var(--muted);font-size:.85rem;margin:0}.edit{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.edit label{display:grid;gap:4px;font-size:.82rem}.edit input{width:110px;min-height:44px}
 .small{display:inline-flex;align-items:center;gap:6px;justify-self:start;min-height:40px}cite{font-style:normal;opacity:.8}
 header .primary,header .plain{display:inline-flex;align-items:center;gap:6px;min-height:44px;border-radius:10px}
</style>
