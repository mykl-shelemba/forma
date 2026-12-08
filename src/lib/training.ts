import {volume,type LoadType} from './analytics';
import { byId,type Exercise, type Lang } from './catalog';

export type Warmup = { weight: number; reps: number; rest: number };
export interface Prescription {
  id: string; exerciseId: string; weightType?:LoadType; role: 'normal'|'top'|'backoff'; sets: number;
  min: number; max: number; weight: number|null; rir: number; rirMax: number;
  rest: number; increment: number; notes: string; auto: boolean; warmups: boolean;
  warmupSets?: Warmup[]; backoff: number;
}
export interface Day { id: string; name: string; weekday: number; items: Prescription[] }
export interface Program { id: string; name: string; weeks: number; days: Day[]; phases?: Phase[] }
export interface Phase { start:number; end:number; name:string; rirMin:number|null; rirMax:number|null; deload:boolean }
export const defaultPhases=():Phase[]=>[
 {start:1,end:3,name:'Accumulation',rirMin:2,rirMax:3,deload:false},
 {start:4,end:6,name:'Overload',rirMin:1,rirMax:2,deload:false},
 {start:7,end:7,name:'Optional deload',rirMin:null,rirMax:null,deload:true},
 {start:8,end:11,name:'Strength and hypertrophy',rirMin:null,rirMax:null,deload:false},
 {start:12,end:12,name:'Evaluation',rirMin:null,rirMax:null,deload:false}
];
export const phaseAt=(program:Program,week:number)=>(program.phases??defaultPhases()).find(p=>p.start<=week && p.end>=week);
const phaseTranslations:Record<string,string>={'Accumulation':'Накопичення','Overload':'Перевантаження','Optional deload':'Розвантаження за потреби','Strength and hypertrophy':'Сила та гіпертрофія','Evaluation':'Оцінювання'};
export const phaseName=(phase:Phase,lang:Lang)=>lang==='en'?phase.name:phaseTranslations[phase.name]??phase.name;
export interface LoggedSet {
  id: string; status: 'pending'|'done'|'skipped'; weight: number|null; reps: number|null;
  rir: number|null; pain: number; recommended: number|null; min: number; max: number;
  rest: number; warmup: boolean; reason: Reason; targetReps?: number;
}
export interface Readiness {sleep:number;soreness:number;energy:number;knee:number;joints?:Partial<Record<string,number>>;level?:'good'|'reduced'|'poor'}
export interface SessionExercise { weightType?:LoadType; count?:number; plan: Prescription; sets: LoggedSet[] }
export interface RestTimer { end: number|null; remaining: number; duration: number; started?: number; elapsed?:number; setId?:string; exerciseId?:string }
export interface Session {
  id: string; dayId: string; dayName: string; started: number; finished: number|null;
  exercises: SessionExercise[]; paused: boolean; timer: RestTimer|null; resumeTimer?:boolean; pausedAt?: number; pausedMs?: number; originalDay?:Day; bodyWeight?:number; poorRecovery?:boolean; fatigue?:boolean; nextDeload?:{accepted:boolean;volumePercent:number;loadPercent:number}; notes?:string; difficulty?:number; readiness?:Readiness; week?:number; deload?:boolean; restLog?:{exerciseId:string;setId:string;seconds:number}[];
}
const names: Record<string,string> = {
  'Upper Strength':'Сила верху', 'Lower Strength':'Сила низу',
  'Upper Hypertrophy':'Гіпертрофія верху', 'Lower Hypertrophy + Shoulders':'Гіпертрофія низу + плечі'
};
export const dayName = (day: {name:string}, lang:Lang) => lang === 'uk' ? names[day.name] ?? day.name : day.name;
export const uid = () => crypto.randomUUID();
export function newPrescription(exerciseId: string): Prescription {
  const e = byId[exerciseId];
  return { id:uid(),exerciseId,role:'normal',sets:3,min:e?.reps[0]??8,max:e?.reps[1]??12,
    weight:e && ['bodyweight','none'].includes(e.weightType)?0:null,rir:2,rirMax:2,rest:e?.rest??120,
    increment:e?.increment??2.5,notes:'',auto:true,warmups:false,backoff:10 };
}
type Entry = [string,number,number,number,number|null,number,number,number,Prescription['role']?];
const seeds: [string,number,Entry[]][] = [
 ['Upper Strength',1,[
  ['bench',1,4,6,97.5,1,2,270,'top'],['bench',3,5,6,90,2,2,210,'backoff'],
  ['pullup',4,5,8,5,2,2,180],['incline-db',3,8,10,28,2,2,180],
  ['row-supported',3,6,8,null,2,2,150],['lateral-db',3,12,15,8,1,2,90],
  ['ez-curl',3,8,10,35,1,2,120],['pushdown',3,10,12,null,1,2,90]]],
 ['Lower Strength',2,[
  ['deadlift',1,3,4,130,2,2,300,'top'],['deadlift',2,4,5,120,2,2,240,'backoff'],
  ['leg-press',3,8,12,null,3,4,180],['hip-thrust',3,8,10,null,2,2,180],
  ['lying-curl',3,10,12,null,2,2,120],['standing-calf',4,10,15,null,2,2,90],
  ['crunch',3,10,15,null,2,2,90]]],
 ['Upper Hypertrophy',4,[
  ['paused-bench',3,6,8,77.5,2,2,180],['incline-db',3,8,12,26,2,2,150],
  ['pulldown',4,8,12,null,2,2,150],['cable-row',3,10,12,null,2,2,120],
  ['fly',2,12,15,null,1,2,90],['lateral-cable',4,12,20,null,1,2,90],
  ['reverse-fly',3,12,20,null,1,2,90],['incline-curl',3,10,12,12,1,2,90],
  ['overhead-triceps',3,10,15,null,1,2,90]]],
 ['Lower Hypertrophy + Shoulders',6,[
  ['rdl',3,8,10,80,2,2,180],['belt-squat',4,10,12,null,3,4,180],
  ['seated-curl',3,10,15,null,2,2,120],['leg-extension',2,12,15,null,3,4,120],
  ['seated-calf',4,12,20,null,2,2,90],['shoulder-press',3,8,12,20,2,2,150],
  ['lateral-db',3,15,20,8,1,2,90],['leg-raise',3,10,15,0,2,2,90],
  ['rollout',3,8,12,0,2,2,90]]]
];
export function seedProgram():Program {
 return { id:'upper-lower',name:'Upper / Lower Powerbuilding',weeks:12,phases:defaultPhases(),days:seeds.map(([name,weekday,entries])=>({
   id:'day-'+weekday,name,weekday,items:entries.map(([exerciseId,sets,min,max,weight,rir,rirMax,rest,role='normal'],i)=>({
     ...newPrescription(exerciseId),id:weekday+'-'+i,exerciseId,sets,min,max,weight,rir,rirMax,rest,role,
     warmups:i===0,backoff: exerciseId==='deadlift'?8:role==='backoff'?8:10
   }))
 })) };
}
export const explanations = {
  lightWeek:['Обрано розвантаження. Зменшено вагу й обсяг.','Deload selected. Load and volume are reduced.'],
  planned:['За планом тренування.','Use the programmed target.'],
  manual:['Автопоради вимкнено. Використовуйте власну ціль.','Automatic recommendations are off. Use your chosen target.'],
  calibration:['Підберіть комфортну вагу для заданих повторень і RIR.','Choose a comfortable load that allows the target reps and RIR.'],
  maintain:['Зберігайте вагу й поступово додавайте повторення.','Keep the load and build repetitions within the target range.'],
  increase:['Усі робочі підходи досягли верхньої межі із запасом повторень.','Every working set reached the top of the range with sufficient RIR.'],
  reduce:['Запас або кількість повторень нижчі за ціль. Зменште навантаження.','Reps or reserve fell below target. Reduce the load.'],
  deload:['Результати знижуються у порівнянних сесіях. Розгляньте легше тренування.','Performance has declined across comparable sessions. Consider a lighter workout.'],
  discomfort:['Позначено дискомфорт. Зупиніть болісний рух або замініть вправу.','Discomfort was logged. Stop the painful movement or select an alternative.'],
  model:['Вага узгоджена з вашою оцінкою сили (e1RM з урахуванням RIR) за останні тренування.','Load matched to your estimated strength (RIR-adjusted e1RM) from recent sessions.'],
  readiness:['Самопочуття сьогодні нижче звичайного. Вагу не збільшуємо, запас повторень більший.','Readiness is lower today. No load increase and a larger rep reserve.'],
  kneeCaution:['Коліно турбує. Легша вага, RIR 3–4. Зупиніться при болю або замініть вправу.','Knee is bothering you. Lighter load, RIR 3–4. Stop if painful or choose an alternative.'],
  estimate:['Стартова оцінка з вашого профілю. Відкоригуйте на першому підході — далі вага рахується з ваших результатів.','Starting estimate from your profile. Adjust it on the first set — after that, loads come from your results.'],
  recalibrated:['Вагу перераховано з вашого першого підходу (вага, повторення й RIR).','Load recalculated from your first set (weight, reps and RIR).'],
  jointCaution:['Позначена ділянка сьогодні турбує. Легша вага, RIR 3–4. Зупиніться при болю або замініть вправу.','A body area you flagged is bothering you today. Lighter load, RIR 3–4. Stop if painful or choose an alternative.'],
  nudge:['Попередній підхід значно перевищив ціль із великим запасом. Невелике збільшення ваги.','The previous set clearly exceeded the target with a large reserve. Small load increase.'],
  backoff:['Вага розрахована від фактичного важкого підходу.','Load is reduced from the completed top set.'],
  warmup:['Розминка. Зберігайте запас повторень.','Warm-up set. Keep reps comfortable.']
} as const;
export type Reason = keyof typeof explanations;
export const explain = (reason:Reason,lang:Lang) => explanations[reason][lang==='uk'?0:1];
export const roundedLoad = (n:number,step:number) => step>0?Number((Math.round(n/step)*step).toFixed(3)):n;
export function generateWarmups(weight:number|null,increment:number,barbell=true):Warmup[] {
  if(weight===null || weight<=0 || increment<=0)return [];
  const steps = barbell? [[20,12,60],[weight*.4,8,60],[weight*.6,5,90],[weight*.8,3,120],[weight*.92,1,180]] :
    [[weight*.5,8,60],[weight*.75,4,90]];
  const result:Warmup[]=[];
  for(const [w,reps,rest] of steps){
    const load=roundedLoad(w,barbell?Math.max(increment,5):increment);
    if(load>0 && load<weight && (!barbell || load>=20) && load>(result.at(-1)?.weight??0))
      result.push({weight:load,reps,rest});
  }
  return result;
}
export function epley(weight:number,reps:number,rir=0){return weight*(1+(reps+rir)/30)}
export function estimatedMax(id:string,weight:number,reps:number):number|null{
  return ['bench','deadlift','paused-bench','rdl','squat'].includes(id)&&reps>=1&&reps<=10&&weight>0 ? epley(weight,reps):null;
}
type Recommendation = {weight:number|null;reason:Reason};
export const workingResults=(ex:SessionExercise)=>ex.sets.filter(s=>!s.warmup && s.status==='done');
export function comparable(plan:Prescription,history:Session[],dayId?:string){
  return history.filter(s=>s.finished && (!dayId || s.dayId===dayId)).sort((a,b)=>b.started-a.started)
    .flatMap(s=>s.exercises.filter(x=>x.plan.exerciseId===plan.exerciseId && x.plan.role===plan.role &&
       x.plan.min===plan.min && x.plan.max===plan.max && workingResults(x).length));
}
export function recommendWorkout(p:Prescription,history:SessionExercise[]):Recommendation {
 if(!p.auto)return {weight:p.weight,reason:'manual'};
 const previous=history[0];
 if(!previous)return {weight:p.weight,reason:p.weight===null?'calibration':'planned'};
 const sets=workingResults(previous);
 if(!sets.length)return {weight:p.weight,reason:p.weight===null?'calibration':'planned'};
 const weight=sets.at(-1)?.weight??p.weight;
 const type=previous.weightType??p.weightType??byId[p.exerciseId]?.weightType;
 const step=type==='assisted'?-p.increment:p.increment;
 if(sets.some(s=>s.pain>0))return {weight:null,reason:'discomfort'};
 if(weight===null)return {weight,reason:'calibration'};
 const misses=(ex:SessionExercise)=>workingResults(ex).some(s=>(s.reps??0)<p.min || (s.rir??0)<p.rir);
 const declining=(newer:SessionExercise,older:SessionExercise)=>{
   const a=workingResults(newer),b=workingResults(older);
   if(a.length!==b.length || !a.length)return false;
   const lower=(x:number,y:number)=>type==='assisted'?x>=y:x<=y;
   return a.every((s,i)=>lower(s.weight??0,b[i].weight??0) && (s.reps??0)<=(b[i].reps??0)) &&
     a.some((s,i)=>s.weight!==b[i].weight || (s.reps??0)<(b[i].reps??0));
 };
 if(history.length>=3 && declining(history[0],history[1]) && declining(history[1],history[2]))
   return {weight:Math.max(0,roundedLoad(weight*(type==='assisted'?1.1:.9),p.increment)),reason:'deload'};
 if(history.length>=2 && misses(previous) && misses(history[1]))return {weight:Math.max(0,weight-step),reason:'reduce'};
 if(sets.length>=p.sets && sets.length===previous.sets.filter(s=>!s.warmup).length &&
   sets.every(s=>(s.reps??0)>=p.max && (s.rir??-1)>=p.rir && s.weight===weight) && !['bodyweight','none'].includes(type??'') && p.increment>0)
   return {weight:Math.max(0,weight+step),reason:'increase'};
 return {weight,reason:'maintain'};
}
export function recommendNext(p:Prescription,s:LoggedSet):Recommendation {
 if(!p.auto)return {weight:p.weight,reason:'manual'};
 if(s.pain>0)return {weight:null,reason:'discomfort'};
 if(s.weight===null)return {weight:null,reason:'calibration'};
 if((s.rir??0)<p.rir || (s.reps??0)<p.min)return {weight:Math.max(0,s.weight+(p.weightType==='assisted'?1:-1)*p.increment),reason:'reduce'};
 // Conservative nudge: only when the set clearly overshot both the rep range and the reserve.
 const type=p.weightType??byId[p.exerciseId]?.weightType;
 if(p.increment>0 && !['bodyweight','none'].includes(type??'') && (s.reps??0)>=p.max+2 && (s.rir??0)>=p.rirMax+2)
   return {weight:Math.max(0,s.weight+(type==='assisted'?-1:1)*p.increment),reason:'nudge'};
 return {weight:s.weight,reason:'maintain'};
}
export function pendingSet(p:Prescription,rec:Recommendation):LoggedSet {
 return {id:uid(),status:'pending',weight:null,reps:null,rir:null,pain:0,recommended:rec.weight,
  min:p.min,max:p.max,rest:p.rest,warmup:false,reason:rec.reason};
}
export function sessionExercise(p:Prescription,history:Session[]=[],dayId?:string):SessionExercise{
 const plan=JSON.parse(JSON.stringify(p)) as Prescription;
 const rec=recommendWorkout(plan,comparable(plan,history,dayId));
 const warm=plan.warmups?(plan.warmupSets??generateWarmups(rec.weight,plan.increment,byId[plan.exerciseId]?.weightType==='barbell')):[];
 return {plan,sets:[...warm.map(w=>({...pendingSet(plan,{weight:w.weight,reason:'warmup'}),min:w.reps,max:w.reps,rest:w.rest,warmup:true})),
   ...Array.from({length:plan.sets},()=>pendingSet(plan,rec))]};
}
export function startSession(day:Day,history:Session[]=[],options:{week?:number;deload?:boolean;phase?:Phase;bodyWeight?:number;catalog?:Exercise[]}={}):Session {
 const originalDay=JSON.parse(JSON.stringify(day)) as Day;
 const previous=history.filter(s=>s.dayId===day.id && s.finished).sort((a,b)=>b.started-a.started)[0];
 const accepted=previous?.nextDeload;
 const deload=options.deload || accepted?.accepted;
 const loadFactor=1-(accepted?.accepted?accepted.loadPercent:10)/100;
 const volumeFactor=1-(accepted?.accepted?accepted.volumePercent:40)/100;
 // Warm-ups depend on what is already warm: none when the same lift was just trained,
 // the last two ramp sets when its primary muscles were already worked, otherwise the full ramp.
 const region=(m:string)=>m.replace(/^chest(Upper|Middle|Lower)$/,'chest');
 const warmedMuscles=new Set<string>(),doneLifts=new Set<string>();
 const exercises=day.items.map((item)=>{
   const def=options.catalog?.find(e=>e.id===item.exerciseId)??byId[item.exerciseId];
   const p={...item,weightType:def?.weightType};
   if(p.auto && options.phase?.rirMin!=null){
     p.rir=Math.max(p.rir,options.phase.rirMin);
     p.rirMax=Math.max(p.rirMax,options.phase.rirMax??p.rir);
   }
   if(deload){p.sets=Math.max(1,Math.ceil(p.sets*volumeFactor));p.rir=Math.max(3,p.rir);p.rirMax=Math.max(p.rirMax,p.rir)}
   const ex=sessionExercise(p,history,day.id);
   const primary=(def?.primary??[]).map(region);
   const keep=doneLifts.has(item.exerciseId)?0:primary.length&&primary.every(m=>warmedMuscles.has(m))?2:Infinity;
   if(!p.warmupSets && keep!==Infinity){
     const warm=ex.sets.filter(s=>s.warmup);
     ex.sets=ex.sets.filter(s=>!s.warmup || (keep>0&&warm.slice(-keep).includes(s)));
   }
   doneLifts.add(item.exerciseId);for(const m of [...(def?.primary??[]),...(def?.secondary??[])])warmedMuscles.add(region(m));
   ex.weightType=def?.weightType;ex.count=def?.weightType==='per-dumbbell'?2:1;
   if(deload && p.auto){
     for(const set of ex.sets.filter(s=>!s.warmup)){
       if(set.recommended!==null){set.recommended=roundedLoad(set.recommended*(def?.weightType==='assisted'?2-loadFactor:loadFactor),p.increment);set.reason='lightWeek'}
     }
     if(p.warmups && !p.warmupSets){
       const work=ex.sets.filter(s=>!s.warmup);
       const steps=generateWarmups(work[0]?.recommended??null,p.increment,def?.weightType==='barbell');
       const warm=(keep===Infinity?steps:keep===0?[]:steps.slice(-keep)).map(w=>({...pendingSet(p,{weight:w.weight,reason:'warmup'}),min:w.reps,max:w.reps,rest:w.rest,warmup:true}));
       ex.sets=[...warm,...work];
     }
   }
   return ex;
 });
 return {id:uid(),dayId:day.id,dayName:day.name,started:Date.now(),finished:null,paused:false,timer:null,
   exercises,originalDay,restLog:[],week:options.week,bodyWeight:options.bodyWeight,deload};
}
export function closeRest(s:Session,now=Date.now()){
 const timer=s.timer;
 if(timer?.setId && timer.exerciseId){
   const seconds=(timer.elapsed??0)+(timer.started===undefined?0:Math.max(0,Math.round((now-timer.started)/1000)));
   (s.restLog??=[]).push({exerciseId:timer.exerciseId,setId:timer.setId,seconds});
 }
 s.timer=null;
}
export function pauseRest(t:RestTimer,now=Date.now()){
 if(t.end===null)return;
 t.remaining=remaining(t,now);
 t.elapsed=(t.elapsed??0)+(t.started===undefined?0:Math.max(0,Math.round((now-t.started)/1000)));
 delete t.started;t.end=null;
}
export function resumeRest(t:RestTimer,now=Date.now()){t.started=now;t.end=now+t.remaining*1000}
export function current(session:Session){
 for(const [i,ex] of session.exercises.entries()){
   const j=ex.sets.findIndex(s=>s.status==='pending');
   if(j>=0)return {i,j,ex,set:ex.sets[j]};
 }
 return null;
}
export const remaining=(timer:RestTimer,now=Date.now())=>Math.max(0,timer.end===null?timer.remaining:Math.ceil((timer.end-now)/1000));
export function completeSet(session:Session,actual:{weight:number;reps:number;rir:number;pain:number},now=Date.now()){
 const c=current(session);
 if(!c || session.paused)return;
 closeRest(session,now);
 Object.assign(c.set,actual,{status:'done'});
 const next=current(session);
 if(!next){session.timer=null;return}
 if(!c.set.warmup && !next.set.warmup){
   let rec:Recommendation|null=null;
   if(c.i===next.i){rec=recommendNext(next.ex.plan,c.set);
     // First set of an estimated or uncalibrated exercise: recalculate from the actual result (RIR-adjusted Epley).
     const plan=next.ex.plan,type=next.ex.weightType??plan.weightType??byId[plan.exerciseId]?.weightType;
     if(['estimate','calibration'].includes(c.set.reason)&&rec.reason!=='discomfort'&&plan.auto&&actual.weight>0&&plan.increment>0&&!['bodyweight','none','assisted','added'].includes(type??'')){
       const reps=next.set.targetReps??Math.round((next.set.min+next.set.max)/2);
       const raw=epley(actual.weight,actual.reps,actual.rir)/(1+(reps+plan.rir)/30);
       const load=Math.min(actual.weight*1.25,Math.max(actual.weight*.75,raw));
       const rounded=Number((Math.floor(load/plan.increment+1e-9)*plan.increment).toFixed(3));
       if(Math.abs(rounded-actual.weight)>=plan.increment)rec={weight:rounded,reason:'recalibrated'};
     }}
   else if(next.ex.plan.auto && next.ex.plan.role==='backoff' && c.ex.plan.role==='top' && next.ex.plan.exerciseId===c.ex.plan.exerciseId){
     const weight=roundedLoad(actual.weight*(1-next.ex.plan.backoff/100),next.ex.plan.increment);
     rec=actual.pain?{weight:null,reason:'discomfort'}:{weight:Math.max(0,weight-(actual.rir<c.ex.plan.rir?next.ex.plan.increment:0)),reason:'backoff'};
   }
   if(rec){next.set.recommended=rec.weight;next.set.reason=rec.reason;
     // Coached rep targets follow the actual result: match it at the same load, otherwise use the range.
     if(next.set.targetReps!==undefined){if(rec.reason==='maintain')next.set.targetReps=Math.max(next.set.min,Math.min(next.set.max,actual.reps));else delete next.set.targetReps}}
 }
 if(c.set.pain>0 && c.ex.plan.exerciseId===next.ex.plan.exerciseId){
   next.set.reason='discomfort';next.set.recommended=null;
 }
 const heavyTransition=c.i!==next.i && next.ex.plan.role==='top' && !next.set.warmup;
 const duration=heavyTransition?Math.max(180,c.set.rest):c.set.rest;
 session.timer=duration>0?{end:now+duration*1000,remaining:duration,duration,started:now,setId:c.set.id,exerciseId:c.ex.plan.exerciseId}:null;
}
export function finishSession(session:Session,now=Date.now()){
 for(const ex of session.exercises)for(const set of ex.sets)if(set.status==='pending')set.status='skipped';
 if(session.pausedAt)session.pausedMs=(session.pausedMs??0)+now-session.pausedAt;
 closeRest(session,now);session.finished=now;session.paused=false;delete session.pausedAt;session.timer=null;
}
export function records(session:Session,history:Session[]){
 const best=new Map<string,number>();
 const previous=new Map<string,number>();
 function collect(s:Session,map:Map<string,number>){
   for(const ex of s.exercises)for(const set of workingResults(ex)){
     const value=estimatedMax(ex.plan.exerciseId,set.weight??0,set.reps??0);
     if(value!==null)map.set(ex.plan.exerciseId,Math.max(map.get(ex.plan.exerciseId)??0,value));
   }
 }
 for(const s of history)if(s.id!==session.id && s.finished && s.started<=session.started)collect(s,previous);
 collect(session,best);
 return [...best].filter(([id,value])=>previous.has(id) && value>(previous.get(id)??0));
}
export function sessionStats(s:Session,now=Date.now()){
 const sets=s.exercises.flatMap(workingResults);
 const end=s.finished??s.pausedAt??now;
 return {minutes:Math.max(0,Math.round((end-s.started-(s.pausedMs??0))/60000)),
   sets:sets.length, reps:sets.reduce((v,set)=>v+(set.reps??0),0),
   volume:s.exercises.reduce((total,ex)=>total+workingResults(ex).reduce((sum,set)=>
     sum+volume(ex.weightType??byId[ex.plan.exerciseId]?.weightType??'external',set.weight??0,set.reps??0,s.bodyWeight??0,ex.count??2),0),0),
   avgRir:sets.length?sets.reduce((v,set)=>v+(set.rir??0),0)/sets.length:null};
}
export function fatigueSignals(session:Session,history:Session[]){
 const flags:string[]=[];
 const done=session.exercises.flatMap(ex=>workingResults(ex).map(set=>({set,plan:ex.plan})));
 if(done.filter(({set,plan})=>(set.rir??10)<plan.rir).length>=2)flags.push('rir');
 if(done.filter(({set,plan})=>(set.reps??100)<plan.min).length>=2)flags.push('miss');
 if(session.poorRecovery)flags.push('recovery');
 const last=history.filter(s=>s.finished && s.id!==session.id && s.started<=session.started).sort((a,b)=>b.started-a.started);
 if(session.fatigue && last.slice(0,2).some(s=>s.fatigue))flags.push('fatigue');
 if(session.exercises.some(ex=>recommendWorkout(ex.plan,[ex,...comparable(ex.plan,last,session.dayId)]).reason==='deload'))flags.push('decline');
 return flags;
}
