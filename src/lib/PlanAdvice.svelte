<script lang="ts">
 import {ClipboardCheck,TriangleAlert} from '@lucide/svelte';
 import {dayAdvice,type Source} from './baseline';
 import {dayName,explain,type Program,type Session,type Reason} from './training';
 import type {Athlete} from './repository';
 import type {Exercise,Lang} from './catalog';
 let {program,athlete,history,exercises,lang}:{program:Program;athlete:Athlete;history:Session[];exercises:Exercise[];lang:Lang}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 const sources:Record<Source,[string,string]>={history:['З ваших результатів','From your results'],estimate:['Оцінка з профілю','Profile estimate'],scaled:['Під ваш профіль','Scaled to your profile'],
  program:['За програмою','Program default'],user:['Ваше значення','Your setting'],none:['Підберіть на першому підході','Set on first set']};
 const days=$derived(program.days.map(d=>({day:d,advice:dayAdvice(d,athlete,history,exercises)})));
 const name=(id:string)=>exercises.find(e=>e.id===id);
 const kg=(n:number|null,id:string)=>{const e=name(id);if(n===null)return '—';if(e?.weightType==='bodyweight'||e?.weightType==='none')return t('власна вага','bodyweight');return (e?.weightType==='added'?'+':'')+n+' '+t('кг','kg')};
 const unitNote=(id:string)=>{const w=name(id)?.weightType;return w==='per-dumbbell'?t('кожна гантель','per dumbbell'):w==='added'?t('додаткова вага','added weight'):''};
</script>
<section class="panel advice"><h2><ClipboardCheck size={20}/>{t('Рекомендації для вашої програми','Recommendations for your program')}</h2>
 <p class="muted">{t('Без історії вправи вага рахується з профілю (жим, тяга, EZ-згинання, присідання, маса тіла) — консервативно, із запасом повторень. Після першого підходу вага уточнюється за фактичним результатом, а далі — за вашими тренуваннями.','Without history, loads are estimated from your profile (bench, deadlift, EZ curl, squat, body weight) — conservatively, with reps in reserve. Your first set refines the load, and after that your own sessions drive it.')}</p>
 {#each days as {day,advice},i}<details open={i===0}><summary><b>{dayName(day,lang)}</b><span>{advice.length} {t('вправ','exercises')}</span></summary>
  <ol>{#each advice as a (a.item.id)}{@const e=name(a.item.exerciseId)}<li>
   <div class="line"><span class="ex">{e?.name[lang]??a.item.exerciseId}{a.item.role==='top'?' · '+t('важкий','top set'):a.item.role==='backoff'?' · '+t('полегшені','back-off'):''}{#if e?.kneeSensitive} <TriangleAlert size={13} aria-label={t('Навантаження на коліно','Knee-sensitive')}/>{/if}</span>
    <strong>{kg(a.weight,a.item.exerciseId)} × {a.targetReps}</strong></div>
   <div class="meta"><span class="src" data-source={a.source}>{sources[a.source][lang==='uk'?0:1]}</span> · {a.item.sets} {t('підх.','sets')}{unitNote(a.item.exerciseId)?' · '+unitNote(a.item.exerciseId):''} · {t('діапазон','range')} {a.item.min}–{a.item.max} · RIR {a.item.rir}{a.item.rirMax!==a.item.rir?'–'+a.item.rirMax:''} · {t('відпочинок','rest')} {a.item.rest} {t('с','s')}</div>
   {#if a.source==='history'}<p class="why">{explain(a.reason as Reason,lang)}</p>{/if}
  </li>{/each}</ol></details>{/each}
 <p class="muted small">{t('Співвідношення між вправами — евристика застосунку; тренажери відрізняються, тому перший підхід виконуйте з запасом.','Exercise ratios are app heuristics; machines differ, so keep reps in reserve on the first set.')}</p>
</section>
<style>
 .advice{padding:clamp(16px,2.5vw,24px);margin-top:18px}.advice h2{display:flex;align-items:center;gap:10px;font-size:1.15rem}
 .muted{color:var(--muted);font-size:.88rem}.small{font-size:.8rem}
 details{border-top:1px solid var(--border)}summary{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:48px;cursor:pointer}summary span{color:var(--muted);font-size:.85rem}
 ol{list-style:none;padding:0;margin:0 0 10px;display:grid;gap:6px}li{background:var(--bg);border-radius:10px;padding:10px 12px}
 .line{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.ex{font-weight:600;font-size:.92rem}.line strong{white-space:nowrap;font-variant-numeric:tabular-nums;font-size:.95rem}
 .meta{color:var(--muted);font-size:.78rem;margin-top:3px}.src{font-weight:650;color:var(--text)}.src[data-source='estimate'],.src[data-source='none']{color:#b45309}.src[data-source='history']{color:#15803d}
 .why{margin:4px 0 0;font-size:.8rem;color:var(--muted)}
 @media(max-width:420px){.line{flex-direction:column;gap:2px}}
</style>
