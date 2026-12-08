<script lang="ts">
 import { onMount } from 'svelte';
 import { z } from 'zod';
 import { Check, ChevronUp, ChevronDown, Clock3, Dumbbell, ListOrdered, Pause, Play, RotateCcw, Timer, X, SkipForward, Volume2, Bell } from '@lucide/svelte';
 import SessionReview from './SessionReview.svelte';
 import Anatomy from './Anatomy.svelte';
 import Movement from './Movement.svelte';
 import {reasonEvidence} from './coach';
 import {stressedAreas,areaOf} from './joints';
 import {limitations as limitOptions,label as optionLabel} from './profile-options';
 import {evidence} from './evidence';
 import PhotoButton from './PhotoButton.svelte';
 import type {ProgressPhoto} from './repository';
 import { exercises as defaults,labels,type Lang,type Exercise } from './catalog';
 import { current,dayName,explain,remaining,completeSet,comparable,workingResults,pendingSet,newPrescription,sessionExercise,finishSession,sessionStats,closeRest,pauseRest,resumeRest,
 type Day,type Session } from './training';
 interface Props {session:Session;history:Session[];lang:Lang;exercises?:Exercise[];onsave:(s:Session)=>void;onfinish:(s:Session)=>void;onclose:()=>void;programDay?:Day;onprogram?:(day:Day)=>void;limits?:string[];onphoto?:(p:ProgressPhoto)=>void}
 let {session,history,lang,exercises=defaults,onsave,onfinish,onclose,programDay,onprogram,limits=[],onphoto}:Props=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let active=$derived(current(session)), ex=$derived(exercises.find(e=>e.id===active?.ex.plan.exerciseId));
 let previous=$derived(active?comparable(active.ex.plan,history,session.dayId)[0]:null);
 let pane=$state<'work'|'order'|'review'>('work'), map=$state(false), replacement=$state(''), permanent=$state(false), editId=$state('');
 let now=$state(Date.now()), audio:AudioContext|undefined, sound=$state(true), vibrating=$state(true), notify=$state(false),msg=$state(''),timerDuration=$state(90);
 let review=$derived(pane==='review'||!active),stats=$derived(sessionStats(session,now));
 let left=$derived(session.timer?remaining(session.timer,now):0);
 const fmt=(sec:number)=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 const kg=()=>t('кг','kg');
 function change(fn:(s:Session)=>void){const s=$state.snapshot(session);fn(s);onsave(s)}
 function draftSet(id:string,field:'weight'|'reps'|'rir'|'pain',value:number|null){
   const limit={weight:2000,reps:999,rir:10,pain:10}[field];
   if(value===null || !Number.isFinite(value))value=field==='pain'?0:null;
   else if(value<(field==='reps'?1:0) || value>limit || (field!=='weight'&&!Number.isInteger(value)))return;
   change(s=>{for(const e of s.exercises){const set=e.sets.find(x=>x.id===id);if(set){Object.assign(set,{[field]:value});return}}});
 }
 const actualSchema=z.object({weight:z.number().min(0).max(2000),reps:z.number().int().min(1).max(999),rir:z.number().int().min(0).max(10),pain:z.number().int().min(0).max(10)});
 function armSound(){if(sound)try{audio??=new AudioContext();void audio.resume().catch(()=>{})}catch{/* Audio unavailable. */}}
 function log(){
  if(!active)return;
  const set=active.set;
  const actual=actualSchema.safeParse({weight:set.weight??set.recommended,reps:set.reps??set.targetReps??set.min,rir:set.rir??active.ex.plan.rir,pain:set.pain});
  if(!actual.success){msg=t('Перевірте вагу, повторення та RIR.','Check weight, reps and RIR.');return}
  msg='';armSound();now=Date.now();change(s=>completeSet(s,actual.data,now));map=false;
 }
 function skip(all=false){change(s=>{closeRest(s);const c=current(s);if(!c)return;for(const set of all?c.ex.sets:[c.set])if(set.status==='pending')set.status='skipped'});msg=''}
 function pauseWorkout(){change(s=>{if(s.paused){s.pausedMs=(s.pausedMs??0)+Date.now()-(s.pausedAt??Date.now());delete s.pausedAt;s.paused=false;if(s.timer && s.resumeTimer)resumeRest(s.timer);delete s.resumeTimer}else{s.pausedAt=Date.now();s.paused=true;s.resumeTimer=s.timer?.end!=null;if(s.timer)pauseRest(s.timer)}})}
 function changeClock(seconds:number,absolute=false){change(s=>{if(!s.timer)return;const n=Math.max(0,Math.min(3600,absolute?seconds:remaining(s.timer)+seconds));s.timer.remaining=n;if(absolute)s.timer.duration=n;if(s.timer.end!==null)s.timer.end=Date.now()+n*1000})}
 function alertRest(){
   if(vibrating)try{navigator.vibrate?.([140,60,140])}catch{/* Platform settings may restrict haptics. */}
   if(sound && audio?.state==='running'){const osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);gain.gain.setValueAtTime(.08,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.35);osc.frequency.value=670;osc.start();osc.stop(audio.currentTime+.35)}
   if(notify && 'Notification' in window && Notification.permission==='granted'){
    void navigator.serviceWorker?.getRegistration().then(r=>r?.showNotification(t('Відпочинок завершено','Rest complete'))).catch(()=>{});
   }
 }
 onMount(()=>{
   try{sound=localStorage.getItem('rest-sound')!=='off';vibrating=localStorage.getItem('rest-vibrate')!=='off';notify=localStorage.getItem('rest-notify')==='on'}catch{/* Saved preferences are unavailable in some browsing modes. */}
   const tick=()=>{now=Date.now();if(session.timer?.end!=null && session.timer.end<=now && !session.paused){alertRest();change(s=>closeRest(s,s.timer?.end??now))}};
   let lock:WakeLockSentinel|undefined;let destroyed=false;
   async function wake(){if(document.visibilityState==='visible' && !destroyed && !session.paused && 'wakeLock' in navigator){try{const next=await navigator.wakeLock.request('screen');if(destroyed)await next.release();else lock=next}catch{/* Wake lock depends on device power and visibility. */}}}
   function visible(){tick();void wake()}
   const id=setInterval(tick,500);document.addEventListener('visibilitychange',visible);visible();
   return ()=>{destroyed=true;clearInterval(id);document.removeEventListener('visibilitychange',visible);void lock?.release();void audio?.close()};
 });
 function reorder(from:number,to:number){
  if(to<0 || to>=session.exercises.length || from===to)return;
  change(s=>{s.exercises.splice(to,0,s.exercises.splice(from,1)[0]);if(permanent && programDay && onprogram){
   const ids=s.exercises.map(x=>x.plan.id);
   onprogram({...programDay,items:[...programDay.items].sort((a,b)=>{const aIndex=ids.indexOf(a.id),bIndex=ids.indexOf(b.id);return (aIndex<0?Infinity:aIndex)-(bIndex<0?Infinity:bIndex)})});
  }});
 }
 function replace(){
  const target=exercises.find(e=>e.id===replacement);if(!active||!target)return;
  change(s=>{const c=current(s);if(!c)return;
   const plan={...newPrescription(target.id),min:target.reps[0],max:target.reps[1],increment:target.increment,rest:target.rest,weight:['bodyweight','none'].includes(target.weightType)?0:null,weightType:target.weightType,sets:Math.max(1,c.ex.sets.filter(set=>!set.warmup && set.status==='pending').length)};
   const next=sessionExercise(plan,history,s.dayId);next.weightType=target.weightType;next.count=target.weightType==='per-dumbbell'?2:1;
   if(c.ex.sets.some(set=>set.status==='done')){for(const set of c.ex.sets)if(set.status==='pending')set.status='skipped';s.exercises.splice(c.i+1,0,next)}
   else s.exercises.splice(c.i,1,next);
   closeRest(s);
   if(permanent && programDay && onprogram)onprogram({...programDay,items:programDay.items.map(p=>p.id===c.ex.plan.id?{...plan,id:p.id,sets:p.sets}:p)});
  });replacement='';map=false;
 }
 function finish(){const s=$state.snapshot(session);finishSession(s);onfinish(s)}
 function lastSet(){return session.exercises.flatMap(e=>e.sets).find(set=>set.id===session.timer?.setId)}
 const roleLabel=(r:string)=>r==='top'?t('Важкий підхід','Top set'):r==='backoff'?t('Полегшений підхід','Back-off set'):t('Робочий підхід','Working set');
 let drag=-1;
</script>
<section class="workout">
 <header class="whead"><div><p>{dayName({name:session.dayName},lang)}</p><h1>{review?t('Підсумок тренування','Workout review'):t('Активне тренування','Active workout')}</h1></div><button aria-label={t('Згорнути тренування','Minimize workout')} onclick={onclose}><X size={20}/></button></header>
 {#if review}
 <article class="box summary">
 <h2>{dayName({name:session.dayName},lang)}</h2>
 <SessionReview {session} {history} {lang} {exercises} {onsave}/>
 {#if onphoto}<div class="afterphoto"><p>{t('Фото прогресу (необов’язково)','Progress photo (optional)')}</p><PhotoButton {lang} session={session.id} label={t('Додати фото після тренування','Add post-workout photo')} onadd={onphoto}/></div>{/if}
 <div class="actions">{#if active}<button onclick={()=>pane='work'}>{t('Продовжити','Continue')}</button>{/if}<button class="primary" onclick={finish}><Check size={18}/>{t('Зберегти тренування','Save workout')}</button></div>
 </article>
 {:else if active && ex}
 <div class="toolbar"><span><Clock3 size={16}/> {stats.minutes} {t('хв','min')}</span>{#if session.readiness?.level && session.readiness.level!=='good'}<span class="badge" data-level={session.readiness.level}>{session.readiness.level==='poor'?t('Легший день','Easier day'):t('Без збільшень','No increases')}</span>{/if}<button onclick={pauseWorkout}>{#if session.paused}<Play size={16}/>{t('Продовжити','Resume')}{:else}<Pause size={16}/>{t('Пауза','Pause')}{/if}</button><button onclick={()=>pane=pane==='order'?'work':'order'}><ListOrdered size={16}/>{t('Порядок','Order')}</button><button onclick={()=>pane='review'}>{t('Завершити','Finish')}</button></div>
 {#if pane==='order'}
 <article class="box"><h2>{t('Порядок вправ','Exercise order')}</h2>{#if onprogram}<label class="inline"><input type="checkbox" bind:checked={permanent}/>{t('Застосувати також до програми','Also update program')}</label>{/if}
 {#each session.exercises as e,i}<div class="orderrow" role="group" draggable="true" ondragstart={()=>drag=i} ondragover={e=>e.preventDefault()} ondrop={()=>reorder(drag,i)}><span>{i+1}. {exercises.find(x=>x.id===e.plan.exerciseId)?.name[lang]}</span><button aria-label={t('Вгору','Move up')} disabled={i===0} onclick={()=>reorder(i,i-1)}><ChevronUp/></button><button aria-label={t('Вниз','Move down')} disabled={i===session.exercises.length-1} onclick={()=>reorder(i,i+1)}><ChevronDown/></button></div>{/each}
 <button onclick={()=>pane='work'}>{t('До вправи','Return to exercise')}</button></article>
 {:else if session.paused}
 <article class="box"><Pause/><h2>{t('Тренування призупинено','Workout paused')}</h2><button class="primary" onclick={pauseWorkout}><Play size={18}/>{t('Продовжити тренування','Resume workout')}</button></article>
 {:else}
 {#if session.timer}
 <article class="box rest" aria-label={t('Таймер відпочинку','Rest timer')}><div class="ring" style={'--angle:'+Math.min(360,360*left/Math.max(1,session.timer.duration))+'deg'}><strong>{fmt(left)}</strong></div><div><p class="eyebrow"><Timer size={15}/>{t('Відпочинок','Rest timer')}</p><b>{t('Далі','Up next')} · {ex.name[lang]}</b><p>{active.set.recommended??'—'} {kg()} × {active.set.targetReps??active.set.min+'–'+active.set.max} · RIR {active.ex.plan.rir}</p>{#if lastSet()}<small>{t('Попередній','Previous')} · {lastSet()?.weight} × {lastSet()?.reps} · RIR {lastSet()?.rir}</small>{/if}</div>
 <div class="actions clock"><button aria-label={t('Пауза / запуск таймера','Pause / resume timer')} onclick={()=>change(s=>{if(!s.timer)return;if(s.timer.end===null)resumeRest(s.timer);else pauseRest(s.timer)})}>{#if session.timer.end===null}<Play size={17}/>{:else}<Pause size={17}/>{/if}</button><button onclick={()=>changeClock(-15)}>−15s</button><button onclick={()=>changeClock(15)}>+15s</button><button onclick={()=>changeClock(30)}>+30s</button><button aria-label={t('Скинути таймер','Reset timer')} onclick={()=>changeClock(session.timer?.duration??90,true)}><RotateCcw size={16}/></button><button onclick={()=>change(s=>closeRest(s))}><SkipForward size={15}/><span class="skiplabel">{t('Пропустити','Skip')}</span></button></div></article>{/if}
 <div class="wgrid"><article class="box exercise"><p class="eyebrow"><Dumbbell size={16}/>{t('Вправа','Exercise')} {active.i+1} / {session.exercises.length}</p><h2>{ex.name[lang]}</h2><div class="tabs"><button class:on={!map} onclick={()=>map=false}>{t('Рух','Movement')}</button><button class:on={map} onclick={()=>map=true}>{t('М’язи','Muscles')}</button></div>
 <div class="diagram">{#if map}<Anatomy primary={ex.primary} secondary={ex.secondary} {lang}/>{:else}<Movement exercise={ex} {lang}/>{/if}</div>
 <p>{ex.instructions[lang]}</p><small>{t('Основні','Primary')} · {ex.primary.map(m=>labels(m,lang)).join(', ')}<br/>{t('Допоміжні','Secondary')} · {ex.secondary.map(m=>labels(m,lang)).join(', ')}</small>
 {#if ex}{@const flagged=limits.filter(code=>code!=='knee-left'&&code!=='knee-right'&&stressedAreas(ex).includes(areaOf(code)))}{#if flagged.length}<p class="notice">{t('Навантажує позначені ділянки','Loads your flagged areas')}: {flagged.map(c=>optionLabel(limitOptions,c,lang)).join(', ')}. {t('Працюйте без болю; за дискомфорту зменште вагу або замініть вправу.','Keep it pain-free; with discomfort, reduce the load or choose an alternative.')}</p>{/if}{/if}
 {#if ex.kneeSensitive}<p class="notice">{t('Увага до коліна.','Knee-sensitive exercise.')} {ex.safety[lang]}</p>{/if}{#if active.ex.plan.notes}<p>{active.ex.plan.notes}</p>{/if}
 {#if previous}<details><summary>{t('Минуле тренування','Previous workout')}</summary>{#each workingResults(previous) as s}<p>{s.weight} {kg()} × {s.reps} · RIR {s.rir}</p>{/each}</details>{/if}
 </article>
 <article class="box set"><p class="eyebrow">{active.set.warmup?t('Розминка','Warm-up'):roleLabel(active.ex.plan.role)} · {active.j+1}/{active.ex.sets.length}</p>
 <h2>{t('Запис підходу','Log set')}</h2><div class="prescribed"><small>{t('Рекомендація','Recommended')}</small><strong>{active.set.recommended??'—'} {kg()} × {active.set.targetReps??active.set.min+(active.set.min!==active.set.max?'–'+active.set.max:'')}</strong>{#if active.set.targetReps!==undefined && active.set.min!==active.set.max}<small>{t('Діапазон','Range')} {active.set.min}–{active.set.max} {t('повт.','reps')}</small>{/if}<small>{t('Цільовий','Target')} RIR {active.ex.plan.rir}{active.ex.plan.rirMax!==active.ex.plan.rir?'–'+active.ex.plan.rirMax:''} · {labels(ex.weightType,lang)}</small></div>
 <p class="reason">{explain(active.set.reason,lang)}</p>{#if reasonEvidence[active.set.reason]?.length}<details class="why"><summary>{t('Чому?','Why?')}</summary>{#each reasonEvidence[active.set.reason]??[] as id}<p>{evidence[id].finding[lang]} <cite>{evidence[id].citation}</cite></p>{/each}</details>{/if}
 <form onsubmit={e=>{e.preventDefault();log()}}>
 <label>{t('Фактична вага','Actual weight')} · {kg()}<input aria-label={t('Фактична вага','Actual weight')} type="number" step="any" min="0" max="2000" required placeholder={t('Підберіть вагу','Calibrate load')} value={active.set.weight??active.set.recommended??''} oninput={e=>active && draftSet(active.set.id,'weight',Number.isFinite(e.currentTarget.valueAsNumber)?e.currentTarget.valueAsNumber:null)}/></label>
 <div class="adjust">{#each [-2,-1,1,2] as mult}<button type="button" onclick={()=>active && draftSet(active.set.id,'weight',Math.max(0,(active.set.weight??active.set.recommended??0)+active.ex.plan.increment*mult))}>{mult>0?'+':''}{active.ex.plan.increment*mult}</button>{/each}</div>
 <div class="pair"><label>{t('Повторення','Actual reps')}<input type="number" min="1" max="999" required value={active.set.reps??active.set.targetReps??active.set.min} oninput={e=>active && draftSet(active.set.id,'reps',e.currentTarget.valueAsNumber)}/></label><label>RIR<input type="number" min="0" max="10" required value={active.set.rir??active.ex.plan.rir} oninput={e=>active && draftSet(active.set.id,'rir',e.currentTarget.valueAsNumber)}/></label></div>
 <div class="adjust">{#each [-1,1] as n}<button type="button" onclick={()=>active && draftSet(active.set.id,'reps',Math.max(1,(active.set.reps??active.set.targetReps??active.set.min)+n))}>{n>0?'+1':'−1'} {t('повт.','rep')}</button>{/each}</div>
 <details><summary>{t('Що таке RIR?','What is RIR?')}</summary><p>{t('Кількість повторень у запасі','Repetitions remaining')} · 0 = 0, 1 = 1, 2 = 2, 3 = 3, 4 = 4.</p></details>
 <label>{t('Дискомфорт · 0–10','Discomfort · 0–10')}<input type="number" min="0" max="10" value={active.set.pain} oninput={e=>active && draftSet(active.set.id,'pain',e.currentTarget.valueAsNumber)}/></label>
 {#if active.set.pain>0}<p class="notice">{t('Не тренуйтеся через біль: зупиніть рух, зменште навантаження або замініть вправу. Автоматичне збільшення ваги вимкнено. Якщо є гострий біль, набряк, нестабільність чи «заклинювання» суглоба — припиніть вправу та зверніться до фахівця.','Do not train through pain: stop the movement, reduce the load or replace the exercise. Automatic load increases are disabled. If you notice sharp pain, swelling, instability or joint locking, stop the exercise and seek professional assessment.')}</p>{/if}
 {#if msg}<p role="alert">{msg}</p>{/if}<button class="primary complete" type="submit"><Check size={18}/>{t('Завершити підхід','Complete set')}</button>
 </form><button class="full" onclick={()=>skip()}>{t('Пропустити підхід','Skip set')}</button>
 </article></div>
 <article class="box"><h2>{t('Підходи','Sets')}</h2><div class="scroll"><table><thead><tr>{#each [t('Підхід','Set'),t('План','Target'),t('Факт','Actual'),'RIR',t('Стан','Status')] as th}<th>{th}</th>{/each}</tr></thead><tbody>
 {#each active.ex.sets as set,i}<tr><td>{set.warmup?t('Розм.','Warm-up')+' ':''}{i+1}</td><td>{set.recommended??'—'} × {set.targetReps??set.min+(set.min!==set.max?'–'+set.max:'')}</td><td>{set.status==='done'?set.weight+' × '+set.reps:'—'}</td><td>{set.status==='done'?set.rir:'—'}</td><td>{#if set.status==='done'}<button onclick={()=>editId=editId===set.id?'':set.id}>{t('Змінити','Edit')}</button>{:else if set.status==='skipped'}{t('Пропущено','Skipped')}{:else}{set.id===active.set.id?t('Далі','Next'):'—'}{/if}</td></tr>
 {#if editId===set.id}<tr><td colspan="5"><form class="editset" onsubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);const values=actualSchema.safeParse({weight:Number(d.get('weight')),reps:Number(d.get('reps')),rir:Number(d.get('rir')),pain:Number(d.get('pain'))});if(values.success){change(s=>Object.assign(s.exercises.flatMap(x=>x.sets).find(x=>x.id===set.id)!,values.data));editId=''}}}>
 {#each ['weight','reps','rir','pain'] as k}<label>{k==='weight'?kg():k==='reps'?t('Повт.','Reps'):k==='pain'?t('Біль','Pain'):'RIR'}<input type="number" name={k} required step={k==='weight'?'any':1} min={k==='reps'?1:0} max={k==='weight'?2000:k==='reps'?999:10} value={set[k as 'weight'|'reps'|'rir'|'pain']??0}/></label>{/each}<button>{t('Зберегти','Save')}</button></form></td></tr>{/if}
 {/each}</tbody></table></div>
 <div class="actions"><button onclick={()=>change(s=>{const c=current(s);if(c)c.ex.sets.push(pendingSet(c.ex.plan,{weight:c.set.recommended,reason:c.set.reason}))})}>{t('Додати підхід','Add set')}</button><button onclick={()=>change(s=>{const c=current(s);if(c)c.ex.sets.splice(c.j,1)})}>{t('Видалити наступний','Remove next set')}</button><button onclick={()=>skip(true)}>{t('Пропустити вправу','Skip exercise')}</button></div>
 <details><summary>{t('Заміна вправи','Replace exercise')}</summary><label>{t('Альтернатива','Alternative')}<select bind:value={replacement}><option value="">{t('Оберіть вправу','Select exercise')}</option>{#each [...exercises].filter(e=>e.id!==ex?.id).sort((a,b)=>Number(ex?.alternatives.includes(b.id))-Number(ex?.alternatives.includes(a.id))) as alt}<option value={alt.id}>{alt.name[lang]}</option>{/each}</select></label>
 {#if onprogram}<label class="inline"><input type="checkbox" bind:checked={permanent}/>{t('Застосувати також до програми','Also update program')}</label>{/if}<button disabled={!replacement} onclick={replace}>{t('Замінити','Replace')}</button></details>
 <details><summary>{t('Налаштування відпочинку','Rest settings')}</summary><label>{t('Тривалість · с','Duration · sec')}<input type="number" min="1" max="3600" bind:value={timerDuration}/></label><div class="actions"><button disabled={!Number.isFinite(timerDuration)||timerDuration<1||timerDuration>3600} onclick={()=>{armSound();if(session.timer)changeClock(timerDuration,true);else change(s=>{s.timer={remaining:timerDuration,duration:timerDuration,end:Date.now()+1000*timerDuration}})}}><Timer size={15}/>{t('Запустити / змінити','Start / change')}</button>
 <button aria-pressed={sound} onclick={()=>{sound=!sound;localStorage.setItem('rest-sound',sound?'on':'off');armSound()}}><Volume2 size={15}/>{t('Звук','Sound')} {sound?'✓':'–'}</button>
 <button aria-pressed={vibrating} onclick={()=>{vibrating=!vibrating;localStorage.setItem('rest-vibrate',vibrating?'on':'off')}}>{t('Вібрація','Vibrate')} {vibrating?'✓':'–'}</button>
 {#if typeof window!=='undefined' && 'Notification' in window}<button aria-pressed={notify} onclick={async()=>{try{notify=!notify && (await Notification.requestPermission())==='granted';localStorage.setItem('rest-notify',notify?'on':'off')}catch{notify=false}}}><Bell size={15}/>{t('Сповіщення','Notifications')} {notify?'✓':'–'}</button>{/if}</div></details></article>
 {/if}{/if}
</section>
<style>
 .workout{display:grid;gap:16px;max-width:1120px;margin:auto;color:var(--text);padding-bottom:32px}.whead,.toolbar,.actions,.orderrow,.inline,.tabs,.eyebrow,.toolbar span{display:flex;align-items:center;gap:9px}.whead{justify-content:space-between}.whead p,.eyebrow{margin:0;color:var(--muted);font-size:.85rem;font-weight:650}.whead h1,.box h2{margin:.3em 0;letter-spacing:-.04em}.whead h1{font-size:clamp(1.7rem,4vw,2.6rem)}.box h2{font-size:1.55rem}.toolbar,.actions{flex-wrap:wrap}.toolbar span{margin-right:auto}.box{padding:clamp(16px,2.5vw,28px);border:1px solid var(--border);border-radius:16px;background:var(--surface);min-width:0}.wgrid{display:grid;grid-template-columns:1.12fr 1fr;gap:16px;align-items:start}.workout button{border:1px solid var(--border);border-radius:8px;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:8px 13px;color:var(--text);background:var(--surface);cursor:pointer;font:inherit;font-weight:550;font-size:.88rem}.workout button:disabled{opacity:.45}.workout button.primary,.tabs button.on{background:var(--text);color:var(--surface);border-color:transparent}.workout .complete{margin-top:16px;background:#c32928;color:#fff}.complete,.full{width:100%}.full{margin-top:8px}.diagram{margin:14px 0;background:var(--bg);border-radius:12px;padding:12px;display:grid;place-items:center;min-height:160px}.diagram :global(svg){max-height:230px;width:100%}.tabs{gap:4px;margin-top:12px}.tabs button{border-radius:20px;min-height:40px}.workout small,.reason,.workout th,.rest p{color:var(--muted)}.workout small{line-height:1.5}.workout label{display:grid;gap:5px;margin:12px 0 6px;font-size:.84rem;font-weight:600}.workout input,.workout select{background:var(--bg);color:var(--text);width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:8px;min-height:44px;font:inherit}.set input{--mobile-field-size:1.35rem;font-size:1.35rem;font-weight:650}.pair,.editset{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}.prescribed strong{font-size:1.6rem}.prescribed strong,.prescribed small{display:block}.prescribed{background:var(--bg);padding:14px;border-radius:10px;margin:14px 0}.reason,.notice{font-size:.92rem}.notice{padding:10px 12px;border-left:3px solid #dc2626;background:var(--bg)}.adjust{display:flex;gap:5px}.adjust button{flex:1}.workout details{border-top:1px solid var(--border);padding:12px 0;margin-top:12px}.workout summary{cursor:pointer;font-weight:600}.workout .inline{display:flex}.inline input{width:auto;min-height:0}.rest{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:14px}.rest p{margin:3px 0}.ring{width:90px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#dc2626 var(--angle),var(--border) 0)}.ring strong{width:calc(100% - 8px);aspect-ratio:1;display:grid;place-items:center;border-radius:50%;background:var(--surface);font-size:1.45rem;font-variant-numeric:tabular-nums}.clock{grid-column:1/-1}.orderrow{padding:8px 0;border-bottom:1px solid var(--border)}.orderrow span{margin-right:auto}.scroll{overflow:auto}.workout table{border-collapse:collapse;width:100%;text-align:left;font-size:.9rem}.workout td,.workout th{padding:8px 5px;border-bottom:1px solid var(--border)}.scroll+.actions{margin-top:12px}.editset{grid-template-columns:repeat(4,minmax(0,1fr))}.editset button{grid-column:1/-1}
 /* Pin the rest timer above the bottom navigation so it stays visible after logging a set. */
 .afterphoto{margin-top:16px;padding-top:14px;border-top:1px solid var(--border)}.afterphoto p{margin:0 0 8px;font-weight:600}
 .summary .actions{margin-top:20px;padding-top:16px;border-top:1px solid var(--border)}
 @media(max-width:700px){.summary .actions{display:grid;grid-template-columns:1fr}.summary .actions button{min-height:52px;justify-content:center}}
 .why summary{cursor:pointer;color:var(--muted);font-size:.82rem;min-height:32px}.why p{font-size:.8rem;color:var(--muted);margin:4px 0}.why cite{display:block;font-style:normal;opacity:.8}
 .badge{font-size:.78rem;font-weight:650;padding:4px 9px;border-radius:999px;background:#fef3c7;color:#92400e}.badge[data-level='poor']{background:#fee2e2;color:#991b1b}
 @media(max-width:700px){.workout:has(.rest){padding-bottom:150px}.rest{position:fixed;z-index:8;inset-inline:8px;bottom:calc(64px + env(safe-area-inset-bottom));margin:0;padding:10px 12px;gap:4px 12px;box-shadow:0 -4px 18px rgb(0 0 0 / .14)}.rest .ring{width:58px}.rest .ring strong{font-size:1rem}.rest p,.rest small{font-size:.78rem;margin:1px 0}.rest .eyebrow{display:none}.rest .clock{grid-column:1/-1;display:grid;grid-template-columns:repeat(6,1fr);gap:5px}.rest .clock button{min-width:0;min-height:44px;padding:0;justify-content:center;font-size:.82rem}.rest .skiplabel{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
 @media(max-width:750px){.wgrid{grid-template-columns:1fr}.diagram{min-height:106px}.diagram :global(svg){max-height:145px}.workout{gap:10px}.toolbar{gap:5px}.toolbar button{font-size:.82rem;padding:6px 9px}.clock button{padding:6px 10px}}
</style>
