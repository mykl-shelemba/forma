// Starting recommendations for exercises without own history.
// Profile lifts (or the strength model once real sessions exist) act as anchors; every other
// exercise gets a conservative estimate from typical strength ratios. Real results then take over
// through the logbook rules in training.ts. Ratios are app heuristics, not measured standards.
import {epley,comparable,seedProgram,recommendWorkout,workingResults,startSession,type Day,type Prescription,type Session} from './training';
import {byId,type Exercise} from './catalog';
import {parseLift,strengthModel,repTarget} from './coach';
import type {Athlete} from './repository';

export type Anchor='bench'|'deadlift'|'curl'|'squat'|'bodyweight';
/** Exercise e1RM ≈ anchor e1RM × ratio, in the exercise's own load units (per dumbbell, machine stack…). */
export const ratios:Record<string,[Anchor,number]>={
 bench:['bench',1],'paused-bench':['bench',.9],'incline-db':['bench',.32],'shoulder-press':['bench',.25],'lateral-db':['bench',.11],
 'lateral-cable':['bench',.075],fly:['bench',.3],pushdown:['bench',.42],'overhead-triceps':['bench',.35],'reverse-fly':['bench',.4],
 'row-supported':['bench',.6],pulldown:['bench',.65],'cable-row':['bench',.65],
 'ez-curl':['curl',1],'incline-curl':['curl',.32],
 deadlift:['deadlift',1],rdl:['deadlift',.72],'hip-thrust':['deadlift',.9],'lying-curl':['deadlift',.3],'seated-curl':['deadlift',.33],
 'standing-calf':['deadlift',.7],'seated-calf':['deadlift',.45],
 'leg-press':['squat',1.6],'belt-squat':['squat',.9],'leg-extension':['squat',.55],
 crunch:['bodyweight',.8]
};
/** Anchor values the default program weights were written for (bench 100×6, deadlift 140×4, EZ curl 40×10). */
export const seedAnchors:Record<Anchor,number>={bench:epley(100,6),deadlift:epley(140,4),curl:epley(40,10),squat:120,bodyweight:80};
const MACHINE=.9,KNEE=.85;

export function anchors(athlete:Athlete,history:Session[]=[]):Partial<Record<Anchor,number>>{
 const lift=(text:string)=>{const l=parseLift(text);return l?epley(l.weight,l.reps):undefined};
 const result:Partial<Record<Anchor,number>>={};
 const bench=strengthModel('bench',history)?.estimate??lift(athlete.bench),deadlift=strengthModel('deadlift',history)?.estimate??lift(athlete.deadlift);
 if(bench)result.bench=bench;
 if(deadlift)result.deadlift=deadlift;
 const curl=lift(athlete.curl);if(curl)result.curl=curl;
 // "≈120": an approximate max with unknown reps. Without it, assume ~75% of the deadlift.
 const squat=parseLift(athlete.squat)?lift(athlete.squat):Number((/(\d+(?:[.,]\d+)?)/.exec(athlete.squat??'')?.[1]??'').replace(',','.'))||undefined;
 if(squat)result.squat=squat;else if(deadlift)result.squat=deadlift*.75;
 if(athlete.weight>0)result.bodyweight=athlete.weight;
 return result;
}

export type Source='history'|'estimate'|'scaled'|'program'|'user'|'none';
const seedItems=new Map(seedProgram().days.flatMap(d=>d.items.map(i=>[i.id,i] as const)));
const down=(n:number,step:number)=>step>0?Number((Math.floor(n/step+1e-9)*step).toFixed(3)):n;
const near=(n:number,step:number)=>step>0?Number((Math.round(n/step)*step).toFixed(3)):n;

/** Starting load for one prescription, ignoring the exercise's own history. */
export function startingLoad(p:Prescription,a:Partial<Record<Anchor,number>>,catalog:Exercise[]=[]):{weight:number|null;source:Source}{
 const def=catalog.find(e=>e.id===p.exerciseId)??byId[p.exerciseId],type=def?.weightType;
 if(type==='bodyweight'||type==='none')return {weight:p.weight??0,source:'program'};
 const seed=seedItems.get(p.id),rule=ratios[p.exerciseId];
 const isDefault=seed!==undefined&&seed.exerciseId===p.exerciseId&&seed.weight===p.weight;
 if(p.weight!==null&&!isDefault)return {weight:p.weight,source:'user'};
 if(p.weight!==null){
  // Default program weight: rescale when your profile anchors differ from the reference ones.
  if(!rule||type==='added'||!a[rule[0]])return {weight:p.weight,source:'program'};
  const scaled=near(p.weight*a[rule[0]]!/seedAnchors[rule[0]],p.increment);
  return {weight:scaled,source:scaled===p.weight?'program':'scaled'};
 }
 if(!rule||!a[rule[0]]||p.increment<=0||type==='assisted')return {weight:null,source:'none'};
 const e1rm=a[rule[0]]!*rule[1];
 let load=e1rm/(1+(p.max+p.rirMax)/30);
 if(type==='machine'||type==='external')load*=MACHINE;
 if(def?.kneeSensitive)load*=KNEE;
 const weight=down(load,p.increment);
 return weight>0?{weight,source:'estimate'}:{weight:null,source:'none'};
}

/** Copy of a day where exercises without own history start from the baseline load. */
export function resolveDay(day:Day,athlete:Athlete,history:Session[],catalog:Exercise[]){
 const a=anchors(athlete,history),estimated=new Set<string>();
 const items=day.items.map(p=>{
  if(!p.auto||comparable(p,history,day.id).length)return p;
  const start=startingLoad(p,a,catalog);
  if(start.source==='estimate'||start.source==='scaled')estimated.add(p.id);
  return {...p,weight:start.weight};
 });
 return {day:{...day,items},estimated};
}

export interface Advice {item:Prescription;weight:number|null;targetReps:number;source:Source;reason:string}
/**
 * Recommendation for every exercise of a day: from your own results when they exist,
 * otherwise from the profile baseline. Mirrors what a started workout will prescribe.
 */
export function dayAdvice(day:Day,athlete:Athlete,history:Session[],catalog:Exercise[]):Advice[]{
 const a=anchors(athlete,history);
 return day.items.map(p=>{
  const prev=comparable(p,history,day.id);
  const mid=Math.round((p.min+p.max)/2);
  if(prev.length&&p.auto){
   const rec=recommendWorkout(p,prev),model=strengthModel(p.exerciseId,history),last=workingResults(prev[0]);
   const same=last.find(s=>s.weight===rec.weight);
   return {item:p,weight:rec.weight,targetReps:repTarget(p,rec.weight,model?.estimate??null,same?.reps??null),source:'history',reason:rec.reason};
  }
  const start=p.auto?startingLoad(p,a,catalog):{weight:p.weight,source:p.weight===null?'none' as const:'user' as const};
  return {item:p,weight:start.weight,targetReps:start.source==='estimate'?p.max:p.weight===null?mid:p.min,source:start.source,reason:start.source==='none'?'calibration':start.source==='estimate'||start.source==='scaled'?'estimate':'planned'};
 });
}

/** Starts a session where exercises without own history use the baseline load, labelled as estimates. */
export function startBaselineSession(day:Day,athlete:Athlete,history:Session[],catalog:Exercise[],options:Parameters<typeof startSession>[2]={}):Session{
 const resolved=resolveDay(day,athlete,history,catalog);
 const session=startSession(resolved.day,history,{...options,catalog});
 for(const ex of session.exercises)if(resolved.estimated.has(ex.plan.id))for(const set of ex.sets)if(!set.warmup&&set.reason==='planned')set.reason='estimate';
 return session;
}
