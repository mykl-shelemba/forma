<script lang="ts">
import {onMount} from 'svelte';
import {startCloud} from '../lib/cloud';
import {LayoutDashboard,CalendarRange,Dumbbell,ChartNoAxesColumnIncreasing,UserRound,CalendarDays,Sun,Moon,ChevronRight,PanelLeft} from '@lucide/svelte';
import {exercises as library} from '../lib/catalog';
import {startSession,phaseAt, type Day,type Program as Plan,type Session} from '../lib/training';
import {initialJournal,readJournal,writeJournal,athleteSchema,type Athlete,type Journal} from '../lib/repository';
import Dashboard from '../lib/Dashboard.svelte';
import Program from '../lib/Program.svelte';
import Exercises from '../lib/Exercises.svelte';
import Workout from '../lib/Workout.svelte';
import Profile from '../lib/Profile.svelte';
import Backups from '../lib/Backups.svelte';
import Account from '../lib/Account.svelte';
import Readiness from '../lib/Readiness.svelte';
import PlanAdvice from '../lib/PlanAdvice.svelte';
import {startBaselineSession} from '../lib/baseline';
import {uploadPhoto,usage,localPhoto,migrateLegacyPhotos,pruneLocalPhotos} from '../lib/photos';
import {cloudConfigured} from '../lib/cloud-client';
import {approaches,label,normalizeApproach,parseLimitations} from '../lib/profile-options';
import {applyCoaching,coachMessages,type Readiness as Checkin} from '../lib/coach';
let journal=$state<Journal>(initialJournal()),ready=$state(false),page=$state('today'),issue=$state(''),saving=$state(0),hasUpdate=$state(false);
let date=$state(new Date()),lang=$derived(journal.lang),program=$derived(journal.programs.find(p=>p.id===journal.programId)??journal.programs[0]);
let catalog=$derived([...library,...journal.custom]),day=$derived(program?.days.find(d=>d.id===journal.chosenDay)||[...(program?.days??[])].sort((a,b)=>(a.weekday-date.getDay()+7)%7-(b.weekday-date.getDay()+7)%7)[0]);
let week=$derived(Math.min(program?.weeks??12,1+Math.max(0,Math.floor((+date-journal.firstDay)/604800000))));
const nav=[{id:'today',uk:'Сьогодні',en:'Today',icon:LayoutDashboard},{id:'program',uk:'Програма',en:'Program',icon:CalendarRange},{id:'exercises',uk:'Вправи',en:'Exercises',icon:Dumbbell},{id:'progress',uk:'Прогрес',en:'Progress',icon:ChartNoAxesColumnIncreasing},{id:'profile',uk:'Профіль',en:'Profile',icon:UserRound}] as const;
const t=(u:string,e:string)=>lang==='uk'?u:e;
let queue=Promise.resolve();
async function reload(){await queue;journal=await readJournal();ready=true;
 try{const legacy=await migrateLegacyPhotos(journal);if(legacy)save(legacy);await pruneLocalPhotos(journal.photos??[])}catch{/* Photos stay where they were; retried on next load. */}
 if(import.meta.env.DEV && !journal.revision && !import.meta.env.PUBLIC_SUPABASE_URL){try{const res=await fetch('/__local-athlete');if(res.ok){const profile=athleteSchema.parse((await res.json()).athlete);athlete(profile);await queue}}catch{/* Manual import remains available. */}}
}
function save(change:Partial<Journal>){if(!ready||issue)return; journal={...journal,...change,revision:journal.revision+1};const snapshot=$state.snapshot(journal);saving++;
 queue=queue.then(()=>writeJournal(snapshot)).catch(()=>{issue=t('Не вдалося зберегти зміни. Експортуйте резервну копію і перезавантажте сторінку.','Save failed. Export a backup and reload the page.')}).finally(()=>{saving--});}
// Activation is offered only without an active workout, so a reload never interrupts training.
async function applyUpdate(){if(journal.active)return;await queue;const reg=await navigator.serviceWorker?.getRegistration();if(!reg?.waiting){location.reload();return}
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});reg.waiting.postMessage('skip-waiting')}
// Optional photo backup: uploads local photos that have no cloud copy yet, one at a time, through the normal save queue.
let photoState=$state({used:null as number|null,error:''}),uploading=false;
let pendingPhotos=$derived((journal.photos??[]).filter(p=>!p.storagePath).length);
async function backupPhotos(){
 if(uploading||!ready||!journal.cloudPhotos||!cloudConfigured||!navigator.onLine)return;uploading=true;
 try{photoState.used=await usage();if(photoState.used===null)return;photoState.error='';
  for(const p of (journal.photos??[]).filter(x=>!x.storagePath)){
   const file=await localPhoto(p.time);if(!file)continue;
   const done=await uploadPhoto(p.time,file.full,photoState.used);
   if(!done){photoState.error=t('Досягнуто ліміту 900 МБ. Нові фото залишаються лише на пристрої.','The 900 MB limit is reached. New photos stay on this device only.');break}
   photoState.used+=done.size;save({photos:(journal.photos??[]).map(x=>x.time===p.time?{...x,storagePath:done.path}:x)});await queue}
 }catch{photoState.error=t('Не вдалося завантажити фото. Спробуємо пізніше; локальні фото в безпеці.','Photo upload failed. It will retry later; local photos are safe.')}finally{uploading=false}}
$effect(()=>{if(ready&&journal.cloudPhotos&&pendingPhotos)void backupPhotos()});
function go(id:string){page=id;window.location.hash=id;window.scrollTo(0,0)}
function route(){const hash=location.hash.slice(1);page=nav.some(n=>n.id===hash)||hash==='workout'&&journal.active?hash:'today'}
onMount(()=>{let mounted=true;let stopCloud=()=>{};const changed=()=>route();const onlinePhotos=()=>void backupPhotos();window.addEventListener('online',onlinePhotos);reload().then(()=>{if(mounted){route();stopCloud=startCloud(reload)}}).catch(()=>issue='IndexedDB unavailable');window.addEventListener('hashchange',changed);
const interval=setInterval(()=>date=new Date(),30000);
navigator.serviceWorker?.getRegistration().then(reg=>{if(reg){hasUpdate=!!reg.waiting;reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',()=>hasUpdate=!!reg.waiting))}});
return()=>{mounted=false;stopCloud();window.removeEventListener('hashchange',changed);window.removeEventListener('online',onlinePhotos);clearInterval(interval)}});
$effect(()=>{document.documentElement.lang=lang;document.documentElement.classList.toggle('dark',journal.dark)});
let checkin=$state<{deload:boolean}|null>(null);
let lastCheckin=$derived(journal.history.toSorted((a,b)=>b.started-a.started).find(s=>s.readiness)?.readiness);
let messages=$derived(ready?coachMessages({athlete:journal.athlete,history:journal.history,measurements:journal.measurements,program,day,goals:journal.goals,dismissed:journal.coachDismissed,catalog}):[]);
function dismiss(id:string){save({coachDismissed:[...(journal.coachDismissed??[]),id].slice(-500)})}
function start(deload:boolean){if(journal.active)go('workout');else if(day)checkin={deload}}
function begin(deload:boolean,readiness:Checkin|null){void navigator.storage?.persisted?.().then(granted=>granted||navigator.storage.persist?.()).catch(()=>{});checkin=null;
 if(!journal.active&&day){const history=$state.snapshot(journal.history);
  // Exercises without own history start from the profile baseline; real results take over afterwards.
  const session=startBaselineSession($state.snapshot(day),$state.snapshot(journal.athlete),history,catalog,{week,deload,bodyWeight:journal.athlete.weight,phase:phaseAt(program,week)});
  save({active:applyCoaching(session,history,catalog,readiness)})}go('workout')}
function complete(s:Session){save({history:[s,...journal.history.filter(x=>x.id!==s.id)],active:null});go('progress')}
function programs(next:Plan[],selectedId:string){save({programs:next,programId:selectedId,chosenDay:selectedId===journal.programId?journal.chosenDay:''})}
function changeDay(d:Day){programs(journal.programs.map(p=>p.days.some(x=>x.id===d.id)?{...p,days:p.days.map(x=>x.id===d.id?d:x)}:p),journal.programId)}
function athlete(a:Athlete){const {weight,waist,arm,neck,fat}=a;const record={time:Date.now(),weight,waist,arm,neck,fat};save({athlete:a,measurements:[...journal.measurements,record]})}
</script>
<svelte:head><title>Forma — Training Log</title><meta name="description" content="Особистий щоденник силових тренувань. Personal powerbuilding journal."/></svelte:head>
<div class="layout"><aside class="rail"><div class="brand"><img src="/icon.svg" alt=""/><div><b>FORMA</b><small>TRAINING LOG</small></div></div>
<nav aria-label={t('Навігація','Navigation')}>{#each nav as n}<button class:active={page===n.id} aria-current={page===n.id?'page':undefined} onclick={()=>go(n.id)}><n.icon size={19}/><span>{n[lang]}</span></button>{/each}</nav>
<div class="railfoot"><div class="avatar"><UserRound size={18}/></div><div><b>{journal.athlete.name}</b><small>{label(approaches,normalizeApproach(journal.athlete.approach),lang)}</small></div></div></aside>
<div class="main"><header class="topbar"><div class="topbrand"><img src="/icon.svg" alt=""/>FORMA</div><PanelLeft size={17} class="bread"/><span class="bread muted">{t('Мій простір','Workspace')}</span><ChevronRight size={13} class="bread"/><b class="bread">{nav.find(n=>n.id===page)?.[lang]??t('Тренування','Workout')}</b><div class="spacer"></div>
{#if journal.active&&page!=='workout'}<button class="resume" onclick={()=>go('workout')}>▶ {t('Продовжити','Resume')}</button>{/if}
<CalendarDays size={16} class="dateicon"/><time class="rightdate">{date.toLocaleDateString(lang,{day:'numeric',month:'long',year:'numeric'})}</time>
<button class="icon lang" aria-label="Українська / English" onclick={()=>save({lang:lang==='uk'?'en':'uk'})}>{lang==='uk'?'UA':'EN'}</button>
<button class="icon" aria-label={t('Змінити тему','Change theme')} onclick={()=>save({dark:!journal.dark})}>{#if journal.dark}<Sun size={16}/>{:else}<Moon size={16}/>{/if}</button></header>
<main class="maincontent" aria-busy={saving>0}>{#if issue}<div role="alert" class="errorbox">{issue} <button onclick={()=>go('profile')}>{t('Резервна копія','Backup')}</button></div>{/if}
{#if hasUpdate&&!journal.active}<p class="updatebar" role="status">{t('Доступна нова версія.','A new version is available.')} <button class="plain" onclick={applyUpdate}>{t('Оновити зараз','Update now')}</button></p>{/if}
{#if ready}
{#if page==='program'}<Program programs={journal.programs} selectedId={journal.programId} exercises={catalog} {lang} onprograms={programs}/>
{:else if page==='exercises'}<Exercises exercises={catalog} {lang} oncreate={e=>save({custom:[...journal.custom,e]})}/>
{:else if page==='profile'}<Profile athlete={journal.athlete} {lang} onsave={athlete}/>{#if program}<PlanAdvice {program} athlete={journal.athlete} history={journal.history} exercises={catalog} {lang}/>{/if}<Backups {journal} {lang} onrestore={save}/><Account {lang} onaccountchange={reload} photos={{enabled:!!journal.cloudPhotos,pending:pendingPhotos,used:photoState.used,error:photoState.error}} onphotos={enabled=>{save({cloudPhotos:enabled});if(enabled)void backupPhotos()}}/>
{:else if page==='progress'}{#await import('../lib/Progress.svelte') then module}<module.default {journal} exercises={catalog} {lang} onchange={save} onduplicate={d=>{if(!journal.active){save({active:startSession(d,journal.history,{bodyWeight:journal.athlete.weight,catalog})});go('workout')}}}/>{/await}
{:else if page==='workout'&&journal.active}<Workout session={journal.active} exercises={catalog} history={journal.history} {lang} onsave={s=>save({active:s})} onfinish={complete} onclose={()=>go('today')} programDay={program?.days.find(d=>d.id===journal.active?.dayId)} onprogram={changeDay} limits={parseLimitations(journal.athlete.limitation)} onphoto={p=>save({photos:[...(journal.photos??[]),p]})}/>
{:else}<Dashboard {lang} {program} {day} athlete={journal.athlete} exercises={catalog} history={journal.history} active={!!journal.active} {week} frequency={journal.athlete.frequency} onstart={start} {messages} ondismiss={dismiss} onselect={id=>save({chosenDay:id})} onprogram={()=>go('program')} onprogress={()=>go('progress')}/>{/if}
{:else}<p>{t('Відкриваємо журнал…','Opening journal…')}</p>{/if}
{#if checkin}<Readiness {lang} last={lastCheckin} limits={parseLimitations(journal.athlete.limitation)} onstart={r=>begin(checkin?.deload??false,r)} oncancel={()=>checkin=null}/>{/if}</main></div>
<nav class="bottomnav" aria-label={t('Розділи','Sections')}>{#each nav as n}<button class:active={page===n.id} onclick={()=>go(n.id)}><n.icon/><span>{n[lang]}</span></button>{/each}</nav></div>
