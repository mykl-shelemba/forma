<script lang="ts">
 import {CalendarDays,ChevronDown,Copy,History as HistoryIcon,Pencil,Trash2} from '@lucide/svelte';
 import {dayName,sessionStats,type Session,type Day} from './training';
 import type {Lang,Exercise} from './catalog';
 import EditorDialog from './EditorDialog.svelte';
 import SessionReview from './SessionReview.svelte';
 let {history,exercises,lang,onhistory,onduplicate,active}:{history:Session[];exercises:Exercise[];lang:Lang;onhistory:(s:Session[])=>void;onduplicate:(day:Day)=>void;active:boolean}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let selected=$state(''),editing=$state<Session|null>(null),deleting=$state(false),compare=$state('');
 let sorted=$derived([...history].sort((a,b)=>b.started-a.started)),session=$derived(sorted.find(s=>s.id===selected));
 let other=$derived(sorted.find(s=>s.id===compare)),locale=$derived(lang==='uk'?'uk-UA':'en-GB');
 const date=(n:number)=>new Date(n).toLocaleString(locale,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
 function open(s:Session){selected=s.id;editing=null;deleting=false;compare=''}
 function close(){selected='';editing=null;deleting=false;compare=''}
 function duplicate(s:Session){
   const day=s.originalDay??{id:s.dayId,name:s.dayName,weekday:new Date(s.started).getDay(),items:s.exercises.map(x=>x.plan)};
   close();onduplicate(structuredClone($state.snapshot(day)));
 }
</script>
<section class="history"><h2><HistoryIcon size={20}/>{t('Історія тренувань','Workout history')}</h2>
{#if !sorted.length}<p>{t('Тут з’являться завершені тренування.','Completed workouts will appear here.')}</p>{:else}
<ul>{#each sorted as s}{@const stat=sessionStats(s)}<li><button onclick={()=>open(s)}><span class="icon"><CalendarDays size={18}/></span><span class="name"><b>{dayName({name:s.dayName},lang)}</b><small>{date(s.started)}</small></span><span class="total">{stat.sets} {t('підх.','sets')}<small>{stat.minutes} {t('хв','min')}</small></span><ChevronDown size={16}/></button></li>{/each}</ul>{/if}
</section>
{#if session}<EditorDialog title={dayName({name:session.dayName},lang)} closeLabel={t('Закрити','Close')} onclose={close}>
<div class="detail"><p>{date(session.started)}{session.finished?' – '+new Date(session.finished).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}):''}</p>
{#if editing}<SessionReview session={editing} {exercises} {history} {lang} onsave={s=>editing=s}/>
<div class="controls"><button onclick={()=>{const next=editing;if(next)onhistory(history.map(s=>s.id===next.id?next:s));editing=null}}>{t('Зберегти зміни','Save changes')}</button><button onclick={()=>editing=null}>{t('Скасувати','Cancel')}</button></div>
{:else}
<SessionReview {session} {exercises} {history} {lang}/>
{#if sorted.length>1}<label>{t('Порівняти з тренуванням','Compare with workout')}<select bind:value={compare}><option value="">{t('Оберіть тренування','Select workout')}</option>{#each sorted.filter(r=>r.id!==session?.id) as s}<option value={s.id}>{date(s.started)} · {dayName({name:s.dayName},lang)}</option>{/each}</select></label>
{#if other}{@const a=sessionStats(session)}{@const b=sessionStats(other)}<table><thead><tr><th></th><th>{date(session.started)}</th><th>{date(other.started)}</th></tr></thead><tbody>{#each [[t('Обсяг · кг','Volume · kg'),a.volume,b.volume],[t('Робочі підходи','Working sets'),a.sets,b.sets],[t('Повторення','Repetitions'),a.reps,b.reps],[t('Хвилини','Minutes'),a.minutes,b.minutes]] as [k,l,r]}<tr><th>{k}</th><td>{l.toLocaleString(lang)}</td><td>{r.toLocaleString(lang)}</td></tr>{/each}</tbody></table>{/if}{/if}
<div class="controls"><button onclick={()=>editing=$state.snapshot(session!)}><Pencil size={15}/>{t('Редагувати запис','Edit record')}</button><button disabled={active} onclick={()=>session&&duplicate(session)}><Copy size={15}/>{t('Повторити тренування','Repeat workout')}</button><button onclick={()=>deleting=true}><Trash2 size={15}/>{t('Видалити','Delete')}</button></div>
{#if deleting}<p>{t('Видалити цей запис з історії?','Delete this workout from history?')}</p><div class="controls"><button onclick={()=>{onhistory(history.filter(s=>s.id!==selected));close()}}>{t('Підтвердити видалення','Confirm deletion')}</button><button onclick={()=>deleting=false}>{t('Скасувати','Cancel')}</button></div>{/if}{/if}</div>
</EditorDialog>{/if}
<style>
.history{background:var(--surface);padding:clamp(16px,2.5vw,25px);border:1px solid var(--border);border-radius:14px}.history h2{display:flex;align-items:center;gap:10px;font-size:1.2rem;margin:0 0 16px}.history p,.detail>p{color:var(--muted)}.history ul{list-style:none;padding:0;margin:0}.history li+li{border-top:1px solid var(--border)}.history li button{display:flex;align-items:center;gap:12px;border:0;background:transparent;color:var(--text);width:100%;padding:12px 0;text-align:left;cursor:pointer}.history .icon{background:var(--bg);padding:9px;border-radius:10px}.name{flex:1}.history small{display:block;color:var(--muted);font-size:.83rem}.total{text-align:right}.detail{display:grid;gap:14px}.controls{display:flex;gap:8px;flex-wrap:wrap}.detail .controls button,.detail select{font:inherit;min-height:44px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:8px 12px}.controls button{display:flex;align-items:center;gap:6px;cursor:pointer}.controls button:disabled{opacity:.5}.detail label{display:grid;gap:6px}.detail table{border-collapse:collapse;text-align:left;font-size:.85rem}.detail td,.detail th{border-bottom:1px solid var(--border);padding:7px}.detail select{width:100%;min-width:0}
</style>
