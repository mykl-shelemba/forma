<script lang="ts">
 import {Check,TriangleAlert,Trophy} from '@lucide/svelte';
 import {labels,type Lang,type Exercise} from './catalog';
 import {workingResults,sessionStats,records,comparable,recommendWorkout,explain,fatigueSignals,type Session,type SessionExercise,type LoggedSet} from './training';
 let {session,history,exercises,lang,onsave}: {session:Session;history:Session[];exercises:Exercise[];lang:Lang;onsave?:(s:Session)=>void}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let stats=$derived(sessionStats(session)),lookup=$derived(Object.fromEntries(exercises.map(x=>[x.id,x])));
 let skipped=$derived(session.exercises.flatMap(x=>x.sets).filter(s=>!s.warmup && s.status!=='done').length);
 let trained=$derived(session.exercises.filter(x=>workingResults(x).length));
 let groups=$derived([...new Set(trained.map(ex=>lookup[ex.plan.exerciseId]?.group).filter(Boolean))]);
 let last=$derived(history.filter(s=>s.id!==session.id && s.dayId===session.dayId && s.started<=session.started && s.finished).sort((a,b)=>b.started-a.started)[0]);
 let previous=$derived(last?sessionStats(last):null), flags=$derived(fatigueSignals(session,history));
 let edit=$state('');
 function change(fn:(s:Session)=>void){const copy=$state.snapshot(session);fn(copy);onsave?.(copy)}
 const recommendations=(ex:SessionExercise)=>recommendWorkout(ex.plan,[ex,...comparable(ex.plan,history.filter(s=>s.id!==session.id && s.started<=session.started),session.dayId)]);
 const flagNames:Record<string,[string,string]>={rir:['Низький RIR','Low RIR'],miss:['Пропущено ціль повторень','Missed rep targets'],recovery:['Слабке відновлення','Poor recovery'],fatigue:['Стійка втома','Persistent fatigue'],decline:['Спад результатів','Declining performance']};
 function updateSet(evt:SubmitEvent,ex:SessionExercise,set:LoggedSet){
   evt.preventDefault();const f=new FormData(evt.currentTarget as HTMLFormElement);
   const nums=Object.fromEntries(['weight','reps','rir','pain'].map(k=>[k,Number(f.get(k))]));
   change(s=>{const target=s.exercises.find(x=>x.plan.id===ex.plan.id)?.sets.find(x=>x.id===set.id);if(target)Object.assign(target,nums,{status:f.get('status')})});edit='';
 }
 function deload(choice:boolean,volume=40,load=10){change(s=>s.nextDeload={accepted:choice,volumePercent:volume,loadPercent:load})}
</script>
<div class="review">
 <div class="stats">{#each [[stats.minutes,t('Хвилини','Minutes')],[stats.sets,t('Робочі підходи','Working sets')],[stats.volume.toLocaleString(lang),t('Обсяг · кг','Volume · kg')],[new Set(trained.map(e=>e.plan.exerciseId)).size,t('Виконано вправ','Exercises performed')],[stats.reps,t('Повторення','Repetitions')],[skipped,t('Пропущені підходи','Skipped sets')]] as [v,k]}<div><b>{v}</b><small>{k}</small></div>{/each}</div>
 {#if previous}<p>{t('До попереднього такого дня','Compared with the previous matching day')} · {stats.volume>=previous.volume?'+':''}{(stats.volume-previous.volume).toLocaleString(lang)} {t('кг обсягу','kg volume')} · {stats.reps>=previous.reps?'+':''}{stats.reps-previous.reps} {t('повт.','reps')}</p>{/if}
 {#if groups.length}<p>{t('М’язи','Muscles')} · {groups.map(g=>labels(g,lang)).join(', ')}</p>{/if}
 {#each records(session,history) as [id,value]}<p class="record"><Trophy size={18}/>{lookup[id]?.name[lang]} · {t('Рекорд e1RM','e1RM record')} ≈ {value.toFixed(1)} {t('кг','kg')}</p>{/each}
 {#each session.exercises as ex}
 <details><summary>{lookup[ex.plan.exerciseId]?.name[lang]??ex.plan.exerciseId} <small>{workingResults(ex).length}/{ex.plan.sets}</small></summary>
 <p>{t('План','Plan')} · {ex.plan.sets} × {ex.plan.min}–{ex.plan.max} · RIR {ex.plan.rir}–{ex.plan.rirMax}</p>
 <div class="wide"><table><thead><tr>{#each [t('Підхід','Set'),t('План','Target'),t('Факт','Actual'),'RIR',t('Дискомфорт','Discomfort'),t('Відпочинок','Rest')] as title}<th>{title}</th>{/each}</tr></thead><tbody>
 {#each ex.sets as set,i}<tr><td>{set.warmup?t('Розм.','Warm-up')+' ':''}{i+1}</td><td>{set.recommended??'—'} × {set.min}{set.min!==set.max?'–'+set.max:''}</td><td>{set.status==='done'?set.weight+' × '+set.reps:t('Пропущено','Skipped')}</td><td>{set.status==='done'?set.rir:'—'}</td><td>{set.status==='done'?set.pain:'—'}</td><td>{session.restLog?.find(r=>r.setId===set.id)?.seconds??'—'}</td>{#if onsave}<td><button onclick={()=>edit=edit===set.id?'':set.id}>{t('Змінити','Edit')}</button></td>{/if}</tr>
 {#if onsave && edit===set.id}<tr><td colspan="7"><form class="fields" onsubmit={e=>updateSet(e,ex,set)}><label>{t('Стан','Status')}<select name="status" value={set.status==='done'?'done':'skipped'}><option value="done">{t('Виконано','Completed')}</option><option value="skipped">{t('Пропущено','Skipped')}</option></select></label>
 {#each ['weight','reps','rir','pain'] as k}<label>{k==='weight'?t('Вага','Weight'):k==='reps'?t('Повторення','Reps'):k==='rir'?'RIR':t('Біль','Pain')}<input type="number" name={k} min={k==='reps'?1:0} max={k==='weight'?2000:k==='reps'?999:10} step={k==='weight'?'any':1} required value={set[k as 'weight'|'reps'|'rir'|'pain']??(k==='weight'?set.recommended:k==='reps'?set.min:ex.plan.rir)}/></label>{/each}<button><Check size={16}/> {t('Зберегти','Save')}</button></form></td></tr>{/if}
 {/each}</tbody></table></div>
 {#if workingResults(ex).length}{@const rec=recommendations(ex)}<p><b>{t('Наступне тренування','Next workout')}</b> · {rec.weight??'—'} {t('кг','kg')}<br/>{explain(rec.reason,lang)}</p>{/if}
 </details>{/each}
 {#if session.originalDay}<details><summary>{t('Початковий план','Original prescription')}</summary>{#each session.originalDay.items as p}<p>{lookup[p.exerciseId]?.name[lang]??p.exerciseId} · {p.sets} × {p.min}–{p.max} · {p.weight??'—'} {t('кг','kg')} · RIR {p.rir}–{p.rirMax}</p>{/each}</details>{/if}
 {#if onsave}
 <div class="fields"><label>{t('Складність','Difficulty')}<select value={session.difficulty??0} onchange={e=>{const n=+e.currentTarget.value;change(s=>s.difficulty=n)}}><option value="0">—</option>{#each [1,2,3,4,5,6,7,8,9,10] as n}<option value={n}>{n}/10</option>{/each}</select></label><label class="inline"><input type="checkbox" checked={session.fatigue??false} onchange={e=>{const v=e.currentTarget.checked;change(s=>s.fatigue=v)}}/>{t('Відчуваю втому','Feeling fatigued')}</label><label class="inline"><input type="checkbox" checked={session.poorRecovery??false} onchange={e=>{const v=e.currentTarget.checked;change(s=>s.poorRecovery=v)}}/>{t('Слабке відновлення','Poor recovery')}</label></div>
 <label>{t('Нотатки','Session notes')}<textarea value={session.notes??''} oninput={e=>{const v=e.currentTarget.value;change(s=>s.notes=v)}}></textarea></label>
 {:else}<p>{t('Складність','Difficulty')} · {session.difficulty||'—'}/10</p>{#if session.notes}<p>{session.notes}</p>{/if}{/if}
 {#if flags.length>=2 || session.nextDeload}<section class="fatigue"><h3><TriangleAlert size={18}/>{t('Розвантаження','Deload review')}</h3><p>{flags.map(f=>flagNames[f][lang==='uk'?0:1]).join(' · ')}</p>
 {#if session.nextDeload}<p>{session.nextDeload.accepted?t('Наступного разу зменшити обсяг і вагу','Reduce volume and load next session')+' · −'+session.nextDeload.volumePercent+'% / −'+session.nextDeload.loadPercent+'%':t('Пораду відхилено','Recommendation dismissed')}</p>{/if}
 {#if onsave}<form class="fields" onsubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);deload(true,Number(f.get('volume')),Number(f.get('load')))}}><label>{t('Знизити обсяг · %','Reduce volume · %')}<input name="volume" type="number" min="5" max="60" required value={session.nextDeload?.volumePercent??40}/></label><label>{t('Знизити вагу · %','Reduce load · %')}<input name="load" type="number" min="0" max="30" required value={session.nextDeload?.loadPercent??10}/></label><button>{t('Прийняти','Accept')}</button><button type="button" onclick={()=>deload(false)}>{t('Відхилити','Dismiss')}</button></form>{/if}
 </section>{/if}
</div>
<style>
.review{display:grid;gap:12px}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;background:var(--bg);border-radius:12px;padding:16px}.stats b,.stats small{display:block}.stats b{font-size:clamp(1.3rem,3vw,1.9rem);line-height:1.2}.review small{color:var(--muted);font-size:.82rem}.review p{margin:5px 0;line-height:1.5}.review details{border-bottom:1px solid var(--border);padding:10px 0}.review summary{cursor:pointer;font-weight:600;min-height:32px}.review summary small{margin-left:8px}.wide{overflow:auto}.review table{border-collapse:collapse;font-size:.86rem;text-align:left;width:100%}.review td,.review th{padding:9px 5px;border-top:1px solid var(--border)}.review th{color:var(--muted)}.review button,.review input,.review select,.review textarea{color:var(--text);background:var(--bg);border:1px solid var(--border);border-radius:7px;min-height:44px;padding:7px 10px;font:inherit}.review button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}.record,.fatigue h3{display:flex;align-items:center;gap:8px}.fields{display:grid;grid-template-columns:minmax(110px,160px) 1fr 1fr;align-items:end;gap:10px}.fields label{min-width:0}@media(max-width:520px){.fields{grid-template-columns:1fr 1fr}.fields label:first-child{grid-column:1/-1}}.review label{font-size:.86rem;display:grid;gap:5px}.review input,.review textarea,.review select{min-width:0;width:100%}.review textarea{min-height:72px}.fields .inline{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:1px solid var(--border);border-radius:7px;background:var(--bg);line-height:1.2;cursor:pointer}.inline input{width:auto;min-height:0}.fatigue{border-left:3px solid #dc2626;padding:10px;background:var(--bg)}.fatigue h3{margin:0}.record :global(svg){color:#c93332}
</style>
