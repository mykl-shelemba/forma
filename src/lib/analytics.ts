import {estimatedMax,workingResults,type Session} from './training';
import type {Exercise} from './catalog';
export type LoadType=Exercise['weightType']|'assisted'|'none';
export function volume(type:LoadType,load:number,reps:number,bodyWeight:number,implementCount=2){
 if(type==='none')return 0;
 const resistance=type==='per-dumbbell'?load*implementCount:type==='bodyweight'?bodyWeight:type==='added'?bodyWeight+load:type==='assisted'?Math.max(0,bodyWeight-load):load;
 return resistance*reps;
}
export function navyFat(formula:'male'|'female'|undefined,height:number,waist:number,neck:number,hip=0){
 if(!formula||Math.min(height,waist,neck)<=0||(formula==='female'&&hip<=0))return null;
 const circumference=(waist-neck+(formula==='female'?hip:0))/2.54;
 if(circumference<=0)return null;
 const fat=formula==='male'?86.010*Math.log10(circumference)-70.041*Math.log10(height/2.54)+36.76:163.205*Math.log10(circumference)-97.684*Math.log10(height/2.54)-78.387;
 return fat>0&&fat<100?fat:null;
}
export function performance(s:Session,id:string,type:LoadType,body:number) {
 const entries=s.exercises.filter(x=>x.plan.exerciseId===id);
 const sets=entries.flatMap(workingResults);
 const totalVolume=entries.reduce((total,entry)=>total+workingResults(entry).reduce(
   (sum,set)=>sum+volume(entry.weightType??type,set.weight??0,set.reps??0,s.bodyWeight??body,entry.count??2),0),0);
 return {time:s.started,sets:sets.length,reps:sets.reduce((n,x)=>n+(x.reps??0),0),load:Math.max(0,...sets.map(x=>x.weight??0)),
   volume:totalVolume,max:Math.max(0,...sets.map(x=>estimatedMax(id,x.weight??0,x.reps??0)??0))};
}
export function duration(s:Session){return Math.max(0,Math.round(((s.finished??Date.now())-s.started-(s.pausedMs??0))/60000))}
export interface ExerciseRecords {
 exerciseId:string; heaviest:{weight:number;reps:number;time:number}; bestE1rm:{value:number;weight:number;reps:number;time:number}|null;
 repMax:{weight:number;reps:number;time:number}[]; bestVolume:{value:number;time:number};
}
/** Personal records from completed working sets. Derived from history, so edits recalculate them. */
export function personalRecords(history:Session[],typeOf:(id:string)=>LoadType):ExerciseRecords[]{
 const map=new Map<string,ExerciseRecords>();
 for(const s of history.filter(s=>s.finished).toSorted((a,b)=>a.started-b.started)){
  const perSession=new Map<string,number>();
  for(const ex of s.exercises){
   const id=ex.plan.exerciseId,type=ex.weightType??typeOf(id);
   for(const set of workingResults(ex)){
    const w=set.weight??0,reps=set.reps??0;if(reps<1)continue;
    let r=map.get(id);
    if(!r){r={exerciseId:id,heaviest:{weight:w,reps,time:s.started},bestE1rm:null,repMax:[],bestVolume:{value:0,time:s.started}};map.set(id,r)}
    if(w>r.heaviest.weight||(w===r.heaviest.weight&&reps>r.heaviest.reps))r.heaviest={weight:w,reps,time:s.started};
    const e=estimatedMax(id,w,reps);
    if(e!==null&&(!r.bestE1rm||e>r.bestE1rm.value))r.bestE1rm={value:e,weight:w,reps,time:s.started};
    const at=r.repMax.find(x=>x.weight===w);
    if(!at)r.repMax.push({weight:w,reps,time:s.started});else if(reps>at.reps)Object.assign(at,{reps,time:s.started});
    perSession.set(id,(perSession.get(id)??0)+volume(type,w,reps,s.bodyWeight??0,ex.count??2));
   }
  }
  for(const [id,v] of perSession){const r=map.get(id)!;if(v>r.bestVolume.value)r.bestVolume={value:v,time:s.started}}
 }
 for(const r of map.values())r.repMax.sort((a,b)=>b.weight-a.weight);
 return [...map.values()];
}
