<script lang="ts">
import {HardDrive,Download,Upload} from '@lucide/svelte';
import {initialJournal,athleteSchema,type Journal} from './repository';
import {parseJournal} from './validation';
import type {Lang} from './catalog';
let {journal,lang,onrestore}:{journal:Journal;lang:Lang;onrestore:(s:Partial<Journal>)=>void}=$props();
const t=(u:string,e:string)=>lang==='uk'?u:e;
let msg=$state(''),input:HTMLInputElement;
function download(file:string,body:string,mime:string){const url=URL.createObjectURL(new Blob([body],{type:mime}));const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function backup(){download('forma-backup.json',JSON.stringify({format:'forma-backup',version:1,journal},null,2),'application/json');onrestore({lastBackup:Date.now()})}
function csv(which:'history'|'measurements'){
 const rows:unknown[][]=[];
 if(which==='history'){rows.push(['session','date','day','exercise','role','set','status','weight_kg','reps','rir','pain','target_kg','rest_s']);for(const s of journal.history)for(const e of s.exercises)for(const x of e.sets)rows.push([s.id,new Date(s.started).toISOString(),s.dayName,e.plan.exerciseId,x.warmup?'warmup':e.plan.role,x.id,x.status,x.weight,x.reps,x.rir,x.pain,x.recommended,x.rest]);}
 else{const fields=['time','weight','waist','neck','arm','fat','chest','shoulder','thigh','calf','hip'] as const;rows.push([...fields]);for(const m of journal.measurements)rows.push(fields.map(k=>k==='time'?new Date(m.time).toISOString():m[k]))}
 download('forma-'+which+'.csv','\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
async function restore(f?:File){if(!f)return;try{const data=JSON.parse(await f.text());if(data.version!==1)throw Error();
if(data.format==='forma-private-profile'){const athlete=athleteSchema.parse(data.athlete);onrestore({athlete,measurements:[...journal.measurements,{time:Date.now(),weight:athlete.weight,waist:athlete.waist,arm:athlete.arm,neck:athlete.neck,fat:athlete.fat}]})}
else{if(data.format!=='forma-backup')throw Error();const parsed=parseJournal(data.journal);if(!confirm(t('Замінити дані поточного журналу резервною копією?','Replace the current journal with this backup?')))return;onrestore(parsed)}
msg=t('Імпортовано','Imported')}catch{msg=t('Неприпустимий формат резервної копії','Invalid backup format')}finally{input.value=''}}
</script>
<section class="panel backups"><h2><HardDrive size={19}/>{t('Дані та резервні копії','Data and backups')}</h2><p>{t('Очищення браузера або зміна пристрою може видалити локальні дані. Зберігайте копію в безпечному місці.','Clearing browser storage or switching devices can remove local data. Keep a backup in a private location.')}</p>
{#if !journal.lastBackup||Date.now()-journal.lastBackup>30*86400000}<p><b>{t('Час створити резервну копію.','A backup is due.')}</b></p>{/if}
<div><button class="plain" onclick={backup}><Download size={16}/>JSON</button><button class="plain" onclick={()=>input.click()}><Upload size={16}/>{t('Імпортувати JSON','Import JSON')}</button><input bind:this={input} hidden type="file" accept=".json,application/json" onchange={e=>restore(e.currentTarget.files?.[0])}/>
<button class="plain" onclick={()=>csv('history')}>{t('Тренування','Workouts')} CSV</button><button class="plain" onclick={()=>csv('measurements')}>{t('Заміри','Measurements')} CSV</button><button class="plain" onclick={async()=>msg=await navigator.storage?.persist?.()?t('Постійне сховище увімкнено','Persistent storage enabled'):t('Браузер не надав постійне сховище','Persistent storage unavailable')}>{t('Захистити сховище','Request persistent storage')}</button>
<button class="plain" onclick={()=>{if(confirm(t('Скинути весь журнал цього облікового запису? Синхронізація також передасть видалення.','Reset this entire journal? Sync will propagate these deletions.')))onrestore(initialJournal())}}>{t('Скинути дані','Reset data')}</button></div><p role="status">{msg}</p></section>
<style>.backups{padding:22px;margin-top:18px}.backups h2,.backups div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.backups p{margin:12px 0;color:var(--muted);font-size:.9rem}</style>
