// Deterministic coaching engine. Pure functions only: no DOM, no network, no AI.
// Load direction comes from the logbook rules in training.ts (double progression, RIR, pain).
// This module adds a strength model, rep targets, readiness autoregulation, weekly-volume
// checks, goals and body-composition guidance. Each message cites ids from evidence.ts.
import {epley,estimatedMax,workingResults,comparable,recommendWorkout,fatigueSignals,type Session,type SessionExercise,type Prescription,type Program,type Day,type Reason,type Readiness} from './training';
export type {Readiness};
import {byId,type Exercise,type Lang} from './catalog';
import type {Athlete,Measurement} from './repository';
import {normalizeBodyGoal} from './profile-options';
import {exerciseDiscomfort} from './joints';

const DAY=86400000, WEEK=7*DAY;
type Text={uk:string;en:string};

// ---------- Strength model ----------
export interface ModelPoint {time:number;value:number}
export interface StrengthModel {points:ModelPoint[];estimate:number;slope:number;monthly:number}

/** Best RIR-adjusted e1RM in one exercise block. Uses only low-rep barbell sets (reps + RIR ≤ 12). */
export function blockE1rm(ex:SessionExercise):number|null{
 let best:number|null=null;
 for(const s of workingResults(ex)){
  const w=s.weight??0,reps=s.reps??0,rir=s.rir??0;
  if(w<=0||reps<1||reps+rir>12||estimatedMax(ex.plan.exerciseId,w,reps)===null)continue;
  const value=epley(w,reps,rir);
  if(best===null||value>best)best=value;
 }
 return best;
}
/** Least-squares slope in value units per week. */
export function slopePerWeek(points:ModelPoint[]):number{
 if(points.length<2)return 0;
 const xs=points.map(p=>p.time/WEEK),mx=xs.reduce((a,b)=>a+b,0)/xs.length,my=points.reduce((a,p)=>a+p.value,0)/points.length;
 let num=0,den=0;
 points.forEach((p,i)=>{num+=(xs[i]-mx)*(p.value-my);den+=(xs[i]-mx)**2});
 return den>0?num/den:0;
}
/** Smoothed e1RM (EWMA, half-life 3 sessions) and its 8-week trend. Null with < 2 sessions. */
export function strengthModel(exerciseId:string,history:Session[]):StrengthModel|null{
 const points:ModelPoint[]=[];
 for(const s of history.filter(s=>s.finished).toSorted((a,b)=>a.started-b.started)){
  let best:number|null=null;
  for(const ex of s.exercises.filter(x=>x.plan.exerciseId===exerciseId)){const v=blockE1rm(ex);if(v!==null&&(best===null||v>best))best=v}
  if(best!==null)points.push({time:s.started,value:best});
 }
 if(points.length<2)return null;
 const alpha=1-2**(-1/3);
 let estimate=points[0].value;
 for(const p of points.slice(1))estimate=alpha*p.value+(1-alpha)*estimate;
 const recent=points.filter(p=>p.time>=points.at(-1)!.time-8*WEEK);
 const span=recent.length>1?recent.at(-1)!.time-recent[0].time:0;
 const slope=span>=WEEK?slopePerWeek(recent):0;
 return {points,estimate,slope,monthly:estimate>0?slope*4.345/estimate*100:0};
}

// ---------- Rep targets and model loads ----------
/** Predicted reps at the target RIR for a load (Epley inverted), clamped to the rep range. */
export function repTarget(p:{min:number;max:number;rir:number},load:number|null,e1rm:number|null,lastReps:number|null):number{
 const clamp=(n:number)=>Math.max(p.min,Math.min(p.max,Math.floor(n)));
 if(load!==null&&load>0&&e1rm!==null&&e1rm>0)return clamp(30*(e1rm/load-1)-p.rir+1e-9);
 if(lastReps!==null)return clamp(lastReps+1);
 return p.min;
}
/** Load for the middle of the rep range at the target RIR, rounded down to the increment. */
export function modelLoad(p:{min:number;max:number;rir:number;increment:number},e1rm:number):number{
 const reps=Math.round((p.min+p.max)/2),raw=e1rm/(1+(reps+p.rir)/30),step=p.increment>0?p.increment:2.5;
 return Number((Math.floor(raw/step+1e-9)*step).toFixed(3));
}
const floorTo=(n:number,step:number)=>step>0?Number((Math.floor(n/step+1e-9)*step).toFixed(3)):n;
const ceilTo=(n:number,step:number)=>step>0?Number((Math.ceil(n/step-1e-9)*step).toFixed(3)):n;

// ---------- Readiness ----------
export type ReadinessLevel='good'|'reduced'|'poor';
/** Sleep in hours, soreness 1–5 (5 = very sore), energy 1–5 (1 = very low). Knee is handled separately. */
export function readinessLevel(r:Readiness):ReadinessLevel{
 let score=0;
 if(r.sleep<6)score+=2;else if(r.sleep<7)score+=1;
 if(r.soreness>=5)score+=2;else if(r.soreness>=4)score+=1;
 if(r.energy<=1)score+=2;else if(r.energy<=2)score+=1;
 return score>=3?'poor':score>=1?'reduced':'good';
}
const PROTECTED:Reason[]=['discomfort','deload','reduce','manual','lightWeek','warmup'];

/**
 * Applies the strength model, rep targets and readiness to a freshly started session.
 * Safety rules first: pain, deload, reduce and manual reasons are never overridden upward.
 */
export function applyCoaching(session:Session,history:Session[],catalog:Exercise[],readiness?:Readiness|null){
 const level=readiness?readinessLevel(readiness):null;
 if(readiness&&level)session.readiness={...readiness,level};
 for(const ex of session.exercises){
  const plan=ex.plan,def=catalog.find(e=>e.id===plan.exerciseId)??byId[plan.exerciseId];
  if(!plan.auto)continue;
  const type=ex.weightType??def?.weightType,assisted=type==='assisted',loaded=!['bodyweight','none'].includes(type??'');
  const previous=comparable(plan,history,session.dayId)[0],prevSets=previous?workingResults(previous):[];
  const model=loaded&&!assisted?strengthModel(plan.exerciseId,history):null;
  let work=ex.sets.filter(s=>!s.warmup&&s.status==='pending');
  // 1. Strength model: calibrates unknown barbell loads, and only ever brakes known ones.
  if(model){
   const fromModel=modelLoad(plan,model.estimate);
   for(const s of work){
    if(PROTECTED.includes(s.reason))continue;
    if(s.recommended===null){s.recommended=fromModel;s.reason='model';continue}
    const last=prevSets[0]?.weight??s.recommended,floor=Math.max(0,last-2*plan.increment);
    const braked=Math.max(floor,Math.min(s.recommended,fromModel));
    if(braked<s.recommended){s.recommended=braked;s.reason='model'}
   }
  }
  // 2. Readiness autoregulation (never raises a load).
  const step=plan.increment;
  const lower=(w:number,f:number)=>assisted?ceilTo(w*(2-f),step):floorTo(w*f,step);
  if(level==='reduced')for(const s of work)if(s.reason==='increase'&&prevSets.length){s.recommended=prevSets.at(-1)!.weight;s.reason='readiness'}
  if(level==='poor'){
   plan.rir=Math.min(10,plan.rir+1);plan.rirMax=Math.max(plan.rirMax,plan.rir);
   for(const s of work)if(!['discomfort','manual'].includes(s.reason)){if(loaded&&s.recommended!==null&&s.recommended>0)s.recommended=lower(s.recommended,.95);s.reason='readiness'}
   if(work.length>=3){const drop=work.at(-1)!;ex.sets=ex.sets.filter(s=>s!==drop);work=work.slice(0,-1)}
  }
  // Discomfort in a flagged area this exercise loads (knee, lower back, shoulder, elbow, wrist, hip).
  if(readiness&&def&&exerciseDiscomfort(def,readiness)>=3){
   const knee=def.kneeSensitive&&readiness.knee>=3;
   plan.rir=Math.max(plan.rir,3);plan.rirMax=Math.max(plan.rirMax,4);
   for(const s of work)if(s.reason!=='manual'){if(loaded&&s.recommended!==null&&s.recommended>0)s.recommended=lower(s.recommended,.9);s.reason=knee?'kneeCaution':'jointCaution'}
  }
  // 3. Specific rep targets: model prediction, otherwise beat the logbook by one rep.
  work.forEach((s,i)=>{
   const prev=prevSets[i]??prevSets.at(-1);
   s.targetReps=repTarget({min:s.min,max:s.max,rir:plan.rir},s.recommended,model?.estimate??null,prev&&prev.weight===s.recommended?prev.reps:null);
  });
 }
 return session;
}

// ---------- Weekly volume vs evidence range ----------
export const groupOf:Record<string,string>={chestUpper:'chest',chestMiddle:'chest',chestLower:'chest',lats:'back',rhomboids:'back',trapezius:'back',
 deltoidAnterior:'frontDelts',deltoidLateral:'sideDelts',deltoidPosterior:'rearDelts',biceps:'biceps',triceps:'triceps',quadriceps:'quads',
 hamstrings:'hamstrings',glutes:'glutes',calves:'calves',abs:'abs',obliques:'abs'};
export const groupNames:Record<string,Text>={chest:{uk:'Груди',en:'Chest'},back:{uk:'Спина',en:'Back'},frontDelts:{uk:'Передні дельти',en:'Front delts'},
 sideDelts:{uk:'Середні дельти',en:'Side delts'},rearDelts:{uk:'Задні дельти',en:'Rear delts'},biceps:{uk:'Біцепс',en:'Biceps'},triceps:{uk:'Трицепс',en:'Triceps'},
 quads:{uk:'Квадрицепси',en:'Quads'},hamstrings:{uk:'Задня поверхня стегна',en:'Hamstrings'},glutes:{uk:'Сідниці',en:'Glutes'},calves:{uk:'Литки',en:'Calves'},abs:{uk:'Прес',en:'Abs'}};
/** Hard sets per week; ~10–20 is the commonly supported hypertrophy range. Front delts get ample work from pressing. */
export const volumeRange=(group:string)=>({min:group==='frontDelts'?0:10,max:20});
/** Fractional sets: primary muscle group = 1 set, secondary-only group = 0.5 set. */
export function fractionalSets(items:{exerciseId:string;sets:number}[],catalog:Exercise[]){
 const result:Record<string,number>={};
 for(const item of items){
  const def=catalog.find(e=>e.id===item.exerciseId)??byId[item.exerciseId];if(!def||item.sets<=0)continue;
  const primary=new Set(def.primary.map(m=>groupOf[m]).filter(Boolean));
  const secondary=new Set(def.secondary.map(m=>groupOf[m]).filter(g=>g&&!primary.has(g)));
  for(const g of primary)result[g]=(result[g]??0)+item.sets;
  for(const g of secondary)result[g]=(result[g]??0)+item.sets*.5;
 }
 return result;
}
export const plannedVolume=(program:Program,catalog:Exercise[])=>fractionalSets(program.days.flatMap((d:Day)=>d.items.map((p:Prescription)=>({exerciseId:p.exerciseId,sets:p.sets}))),catalog);
export const loggedVolume=(sessions:Session[],catalog:Exercise[])=>fractionalSets(sessions.flatMap(s=>s.exercises.map(x=>({exerciseId:x.plan.exerciseId,sets:workingResults(x).length}))),catalog);

// ---------- Goals ----------
export interface Goal {id:string;kind:'strength'|'bodyweight'|'waist';exerciseId?:string;start:number;target:number;min?:number;max?:number;startDate:number;targetDate:number;source:'proposed'|'user'}
export type GoalState='achieved'|'onTrack'|'behind'|'insufficient';
/** "kg × reps": accepts ×, x, X, *, Cyrillic х and any spacing — "100 × 6", "10x10", "100 X 3", "3 *  2", "100кг×6". */
export function parseLift(text:string):{weight:number;reps:number}|null{
 const m=/^(\d+(?:[.,]\d+)?)(?:kg|кг)?[×xх*](\d+)$/i.exec((text??'').replace(/\s+/g,''));
 if(!m)return null;
 const weight=Number(m[1].replace(',','.')),reps=Number(m[2]);
 return weight>0&&reps>0?{weight,reps}:null;
}
const firstNumber=(text:string)=>{const m=/(\d+(?:[.,]\d+)?)/.exec(text??'');return m?Number(m[1].replace(',','.')):null};
const sorted=(ms:Measurement[])=>ms.toSorted((a,b)=>a.time-b.time);
/** Heuristic: expected 12-week e1RM gain shrinks with training age (2.5% at 5+ years). */
export function expectedGain(years:number|null){return years===null?.03:years>=5?.025:years>=2?.05:.08}
export function proposeGoals(athlete:Athlete,history:Session[],measurements:Measurement[],now=Date.now(),weeks=12):Goal[]{
 const goals:Goal[]=[],end=now+weeks*WEEK,years=firstNumber(athlete.experience),rate=expectedGain(years)*weeks/12;
 for(const [id,text] of [['bench',athlete.bench],['deadlift',athlete.deadlift]] as const){
  const lift=parseLift(text),model=strengthModel(id,history);
  const current=model?.estimate??(lift?epley(lift.weight,lift.reps):null);
  if(!current)continue;
  goals.push({id:'goal-'+id,kind:'strength',exerciseId:id,start:Math.round(current*10)/10,target:Math.round(current*(1+rate)/2.5)*2.5,startDate:now,targetDate:end,source:'proposed'});
 }
 const range=/(\d+(?:[.,]\d+)?)\s*[–-]\s*(\d+(?:[.,]\d+)?)/.exec(athlete.target??'');
 const latest=sorted(measurements).filter(m=>m.weight>0).at(-1)?.weight??athlete.weight;
 if(range){const min=Number(range[1].replace(',','.')),max=Number(range[2].replace(',','.'));goals.push({id:'goal-bodyweight',kind:'bodyweight',start:latest,target:(min+max)/2,min,max,startDate:now,targetDate:end,source:'proposed'})}
 const waist=sorted(measurements).filter(m=>m.waist>0).at(-1)?.waist??athlete.waist;
 if(waist>0)goals.push({id:'goal-waist',kind:'waist',start:waist,target:Math.round((waist-2*weeks/12)*10)/10,startDate:now,targetDate:end,source:'proposed'});
 return goals;
}
export function weeklyAverage(ms:Measurement[],key:'weight'|'waist',until:number){
 const xs=ms.filter(m=>m[key]>0&&m.time>until-WEEK&&m.time<=until);
 return xs.length?xs.reduce((a,m)=>a+m[key],0)/xs.length:null;
}
export interface GoalProgress {state:GoalState;current:number|null;projected:number|null;points:ModelPoint[]}
export function goalProgress(goal:Goal,history:Session[],measurements:Measurement[],now=Date.now()):GoalProgress{
 const weeksLeft=Math.max(0,(goal.targetDate-now)/WEEK);
 if(goal.kind==='strength'){
  const model=strengthModel(goal.exerciseId??'',history);
  if(!model)return {state:'insufficient',current:null,projected:null,points:[]};
  const projected=model.estimate+model.slope*weeksLeft;
  return {state:model.estimate>=goal.target?'achieved':projected>=goal.target?'onTrack':'behind',current:model.estimate,projected,points:model.points};
 }
 const key=goal.kind==='bodyweight'?'weight':'waist';
 const points=sorted(measurements).filter(m=>m[key]>0).map(m=>({time:m.time,value:m[key]}));
 const current=weeklyAverage(measurements,key,now);
 if(current===null)return {state:'insufficient',current:null,projected:null,points};
 if(goal.kind==='bodyweight'){
  const inRange=current>=(goal.min??goal.target)&&current<=(goal.max??goal.target);
  return {state:inRange?'onTrack':'behind',current,projected:current,points};
 }
 const recent=points.filter(p=>p.time>=now-8*WEEK);
 if(recent.length<2||recent.at(-1)!.time-recent[0].time<WEEK)return {state:current<=goal.target?'achieved':'insufficient',current,projected:null,points};
 const projected=current+slopePerWeek(recent)*weeksLeft;
 return {state:current<=goal.target?'achieved':projected<=goal.target?'onTrack':'behind',current,projected,points};
}

// ---------- Body composition guidance ----------
export interface BodyGuidance {average:number|null;ratePerWeek:number|null;waistSlope:number|null;protein:[number,number]|null;waistToHeight:number|null}
export function bodyGuidance(measurements:Measurement[],athlete:Athlete,now=Date.now()):BodyGuidance{
 const average=weeklyAverage(measurements,'weight',now),before=weeklyAverage(measurements,'weight',now-WEEK);
 const waists=sorted(measurements).filter(m=>m.waist>0&&m.time>=now-8*WEEK).map(m=>({time:m.time,value:m.waist}));
 const waistSlope=waists.length>1&&waists.at(-1)!.time-waists[0].time>=WEEK?slopePerWeek(waists):null;
 const weight=average??(athlete.weight>0?athlete.weight:null);
 const waist=sorted(measurements).filter(m=>m.waist>0).at(-1)?.waist??athlete.waist;
 return {average,ratePerWeek:average!==null&&before!==null&&before>0?(average-before)/before*100:null,waistSlope,
  protein:weight?[Math.round(weight*1.6),Math.round(weight*2.2)]:null,waistToHeight:athlete.height>0&&waist>0?waist/athlete.height:null};
}

// ---------- Coach messages ----------
export interface CoachMessage {id:string;severity:'info'|'warn'|'good';text:Text;evidence:string[]}
export const reasonEvidence:Partial<Record<Reason,string[]>>={increase:['rir','failure'],maintain:['rir'],reduce:['rir'],nudge:['rir'],model:['rir'],deload:['deload'],lightWeek:['deload'],readiness:['rir','sleep'],backoff:['rir']};
export function coachMessages(input:{athlete:Athlete;history:Session[];measurements:Measurement[];program?:Program;day?:Day;goals?:Goal[];dismissed?:string[];catalog:Exercise[];lang?:Lang;now?:number}):CoachMessage[]{
 const {athlete,history,measurements,program,day,catalog,now=Date.now()}=input,week=Math.floor(now/WEEK),out:CoachMessage[]=[];
 const name=(id:string)=>{const e=catalog.find(x=>x.id===id)??byId[id];return e?.name??{uk:id,en:id}};
 // Upcoming adjustments for the selected day.
 for(const p of day?.items??[]){
  const rec=recommendWorkout(p,comparable(p,history,day!.id)),n=name(p.exerciseId),kg=rec.weight===null?'':` → ${rec.weight} кг`,kgEn=rec.weight===null?'':` → ${rec.weight} kg`;
  if(rec.reason==='increase')out.push({id:`inc-${p.id}-${week}`,severity:'good',text:{uk:`${n.uk}: збільште вагу${kg}. Усі підходи досягли верхньої межі із запасом.`,en:`${n.en}: increase the load${kgEn}. Every set reached the top of the range with reserve.`},evidence:['rir','failure']});
  if(rec.reason==='reduce')out.push({id:`red-${p.id}-${week}`,severity:'warn',text:{uk:`${n.uk}: зменште вагу${kg}. Двічі поспіль не досягнуто ціль повторень або RIR.`,en:`${n.en}: reduce the load${kgEn}. Reps or RIR fell short twice in a row.`},evidence:['rir']});
  if(rec.reason==='deload')out.push({id:`del-${p.id}-${week}`,severity:'warn',text:{uk:`${n.uk}: результати знижуються три сесії поспіль. Розгляньте розвантаження.`,en:`${n.en}: performance declined over three sessions. Consider a deload.`},evidence:['deload']});
  if(rec.reason==='discomfort')out.push({id:`pain-${p.id}-${week}`,severity:'warn',text:{uk:`${n.uk}: минулого разу був дискомфорт. Підберіть вагу без болю або замініть вправу.`,en:`${n.en}: discomfort was logged last time. Choose a pain-free load or an alternative.`},evidence:[]});
 }
 // Fatigue: several independent indicators in the last session.
 const last=history.filter(s=>s.finished).toSorted((a,b)=>b.started-a.started)[0];
 if(last){
  const flags=fatigueSignals(last,history);
  if(flags.length>=2)out.push({id:`fatigue-${week}`,severity:'warn',text:{uk:'Кілька ознак втоми в останньому тренуванні. Розгляньте легший тиждень: менше підходів і ваги.',en:'Several fatigue indicators in the last session. Consider a lighter week with fewer sets and less load.'},evidence:['deload']});
  if(last.readiness&&last.readiness.sleep<7)out.push({id:`sleep-${week}`,severity:'info',text:{uk:`Останній сон: ${last.readiness.sleep} год. Для відновлення дорослим рекомендовано ≥7 год.`,en:`Last recorded sleep: ${last.readiness.sleep} h. Adults are advised to sleep ≥7 h for recovery.`},evidence:['sleep']});
 }
 // Planned weekly volume per muscle group.
 if(program){
  const planned=plannedVolume(program,catalog);
  for(const [g,label] of Object.entries(groupNames)){
   const n=planned[g]??0,{min,max}=volumeRange(g);
   if(n<min)out.push({id:`vol-low-${g}`,severity:'info',text:{uk:`${label.uk}: ${n} підх./тиждень за планом — нижче типового діапазону 10–20 для гіпертрофії.`,en:`${label.en}: ${n} planned sets/week — below the typical 10–20 hypertrophy range.`},evidence:['volume']});
   if(n>max)out.push({id:`vol-high-${g}`,severity:'info',text:{uk:`${label.uk}: ${n} підх./тиждень — вище 20. Стежте за відновленням.`,en:`${label.en}: ${n} sets/week — above 20. Monitor recovery.`},evidence:['volume']});
  }
 }
 // Goals.
 for(const goal of input.goals??[]){
  const p=goalProgress(goal,history,measurements,now);
  const label=goal.kind==='strength'?name(goal.exerciseId??''):goal.kind==='bodyweight'?{uk:'Маса тіла',en:'Body weight'}:{uk:'Талія',en:'Waist'};
  if(p.state==='achieved')out.push({id:`goal-ok-${goal.id}-${week}`,severity:'good',text:{uk:`${label.uk}: ціль досягнута. Оновіть ціль у розділі «Прогрес».`,en:`${label.en}: goal reached. Set a new target in Progress.`},evidence:['heuristic']});
  if(p.state==='behind'&&goal.kind==='strength')out.push({id:`goal-behind-${goal.id}-${week}`,severity:'info',text:{uk:`${label.uk}: поточний темп не досягає цілі. Тримайтеся плану; якщо є ознаки втоми, розвантаження часто корисніше за додаткову вагу.`,en:`${label.en}: current pace falls short of the goal. Stay on plan; with fatigue signs, a deload usually helps more than extra load.`},evidence:['deload','heuristic']});
  if(p.state==='behind'&&goal.kind==='bodyweight'&&p.current!==null)out.push({id:`goal-bw-${week}`,severity:'info',text:{uk:`Середня маса за тиждень ${p.current.toFixed(1)} кг — поза ціллю ${goal.min}–${goal.max} кг.`,en:`7-day average weight ${p.current.toFixed(1)} kg — outside the ${goal.min}–${goal.max} kg target.`},evidence:['weightRate']});
 }
 // Body composition and protein.
 const body=bodyGuidance(measurements,athlete,now);
 // The body-weight goal sets what counts as too fast: ~0.5%/week for recomposition, ~1%/week when losing fat.
 const mode=normalizeBodyGoal(athlete.secondary),lossLimit=mode==='fat-loss'?-1:-.5;
 if(body.ratePerWeek!==null&&body.ratePerWeek<lossLimit)out.push({id:`bw-fast-${week}`,severity:'warn',text:mode==='fat-loss'?{uk:`Маса знижується на ${Math.abs(body.ratePerWeek).toFixed(1)} %/тиждень — понад 1 %. Повільніше зниження краще зберігає м’язи та силу.`,en:`Weight is dropping ${Math.abs(body.ratePerWeek).toFixed(1)}%/week — over 1%. Slower loss better preserves muscle and strength.`}:{uk:`Маса знижується на ${Math.abs(body.ratePerWeek).toFixed(1)} %/тиждень — швидше, ніж потрібно для рекомпозиції. Повільніше зниження краще зберігає м’язи та силу.`,en:`Weight is dropping ${Math.abs(body.ratePerWeek).toFixed(1)}%/week — faster than needed for recomposition. Slower loss better preserves muscle and strength.`},evidence:['weightRate']});
 if(mode==='lean-gain'&&body.ratePerWeek!==null&&body.ratePerWeek>.5)out.push({id:`bw-gain-fast-${week}`,severity:'info',text:{uk:`Маса зростає на ${body.ratePerWeek.toFixed(1)} %/тиждень. Для повільного набору зазвичай достатньо ≈0,25–0,5 %.`,en:`Weight is rising ${body.ratePerWeek.toFixed(1)}%/week. Slow lean gain usually needs only ~0.25–0.5%.`},evidence:['heuristic']});
 if(mode!=='lean-gain'&&body.ratePerWeek!==null&&body.ratePerWeek>.25&&(body.waistSlope??0)>0)out.push({id:`bw-gain-${week}`,severity:'info',text:{uk:'Маса й талія зростають одночасно. Для рекомпозиції тримайте масу стабільною.',en:'Weight and waist are rising together. For recomposition, keep body weight stable.'},evidence:['weightRate']});
 if(body.protein)out.push({id:`protein-${week}`,severity:'info',text:{uk:`Загальна орієнтація: ${body.protein[0]}–${body.protein[1]} г білка на день (1,6–2,2 г/кг) підтримує ріст м’язів. Це не медична чи дієтологічна порада.`,en:`General guide: ${body.protein[0]}–${body.protein[1]} g protein per day (1.6–2.2 g/kg) supports muscle growth. Not medical or dietetic advice.`},evidence:['protein']});
 const hidden=new Set(input.dismissed??[]);
 return out.filter(m=>!hidden.has(m.id));
}
