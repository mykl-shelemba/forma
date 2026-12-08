<script lang="ts">
 import {Trophy} from '@lucide/svelte';
 import Trend from './Trend.svelte';
 import {personalRecords,performance} from './analytics';
 import type {Session} from './training';
 import type {Exercise,Lang} from './catalog';
 let {history,exercises,lang}:{history:Session[];exercises:Exercise[];lang:Lang}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 const type=(id:string)=>exercises.find(e=>e.id===id)?.weightType??'external';
 let records=$derived(personalRecords(history,type).toSorted((a,b)=>exercises.findIndex(e=>e.id===a.exerciseId)-exercises.findIndex(e=>e.id===b.exerciseId)));
 let finished=$derived(history.filter(s=>s.finished).toSorted((a,b)=>a.started-b.started));
 const series=(id:string,key:'max'|'load')=>finished.map(s=>performance(s,id,type(id),s.bodyWeight??0)).filter(r=>r.sets&&r[key]>0).map(r=>({time:r.time,value:r[key]}));
 const name=(id:string)=>exercises.find(e=>e.id===id)?.name[lang]??id;
 const day=(n:number)=>new Date(n).toLocaleDateString(lang,{day:'numeric',month:'short',year:'numeric'});
 const kg=(n:number)=>(Math.round(n*10)/10).toLocaleString(lang);
 const charts=[{id:'bench',key:'max',uk:'Жим лежачи · e1RM',en:'Bench press · e1RM'},{id:'deadlift',key:'max',uk:'Станова тяга · e1RM',en:'Deadlift · e1RM'},{id:'ez-curl',key:'load',uk:'Згинання EZ · найбільша вага',en:'EZ-bar curl · heaviest load'}] as const;
</script>
<section class="panel analytics records"><h2><Trophy size={19}/>{t('Особисті рекорди','Personal records')}</h2>
 <p class="muted">{t('Розраховано з історії: після редагування записів рекорди оновлюються. e1RM — оцінка, а не перевірений максимум.','Derived from history, so edits update them. e1RM is an estimate, not a tested max.')}</p>
 <div class="charts">{#each charts as c}<div><h3>{lang==='uk'?c.uk:c.en}</h3><Trend points={series(c.id,c.key)} title={lang==='uk'?c.uk:c.en} unit={t('кг','kg')} {lang}/></div>{/each}</div>
 {#if !records.length}<p class="muted">{t('Рекорди з’являться після першого завершеного тренування.','Records appear after your first finished workout.')}</p>{/if}
 <ul>{#each records as r (r.exerciseId)}<li><details><summary><b>{name(r.exerciseId)}</b><span>{kg(r.heaviest.weight)} {t('кг','kg')} × {r.heaviest.reps}</span></summary>
  <dl><div><dt>{t('Найбільша вага','Heaviest set')}</dt><dd>{kg(r.heaviest.weight)} × {r.heaviest.reps} · {day(r.heaviest.time)}</dd></div>
  {#if r.bestE1rm}<div><dt>{t('Найкраща оцінка 1ПМ','Best estimated 1RM')}</dt><dd>{kg(r.bestE1rm.value)} {t('кг','kg')} ({kg(r.bestE1rm.weight)} × {r.bestE1rm.reps}) · {day(r.bestE1rm.time)}</dd></div>{/if}
  <div><dt>{t('Найбільший обсяг за тренування','Best session volume')}</dt><dd>{kg(r.bestVolume.value)} {t('кг','kg')} · {day(r.bestVolume.time)}</dd></div></dl>
  <table><caption>{t('Максимум повторень за вагою','Most reps at each load')}</caption><thead><tr><th>{t('Вага','Load')}</th><th>{t('Повт.','Reps')}</th><th>{t('Дата','Date')}</th></tr></thead>
  <tbody>{#each r.repMax.slice(0,8) as x}<tr><td>{kg(x.weight)}</td><td>{x.reps}</td><td>{day(x.time)}</td></tr>{/each}</tbody></table></details></li>{/each}</ul>
</section>
<style>
 .records h2{display:flex;align-items:center;gap:8px}.muted{color:var(--muted);font-size:.85rem}
 .charts{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin:10px 0 16px}.charts h3{font-size:.9rem;margin:0 0 6px}
 .records ul{list-style:none;padding:0;margin:0}.records li+li{border-top:1px solid var(--border)}
 summary{display:flex;justify-content:space-between;gap:10px;padding:12px 0;cursor:pointer;min-height:44px;align-items:center}summary span{font-variant-numeric:tabular-nums;color:var(--muted)}
 dl{display:grid;gap:6px;margin:0 0 10px}dl div{display:flex;justify-content:space-between;gap:10px;font-size:.85rem}dt{color:var(--muted)}dd{margin:0;text-align:right}
 table{width:100%;border-collapse:collapse;font-size:.85rem;margin-bottom:12px}caption{text-align:left;color:var(--muted);padding-bottom:4px}th,td{text-align:left;padding:6px 4px;border-bottom:1px solid var(--border)}
</style>
