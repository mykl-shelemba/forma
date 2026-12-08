import {describe,it,expect} from 'vitest';
import {byId} from './catalog';
import {seedProgram,startSession,sessionExercise,completeSet,current,newPrescription,recommendNext,recommendWorkout,generateWarmups,finishSession,epley,estimatedMax,remaining,pauseRest,resumeRest,closeRest,sessionStats,records,phaseAt,type Prescription,type SessionExercise} from './training';

const p:Prescription={...newPrescription('ez-curl'),weight:35,sets:3,min:8,max:10,rir:1,rirMax:2,increment:2.5};
function performance(reps:number[],rirs:number[],weight=35):SessionExercise{
 const ex=sessionExercise({...p,sets:reps.length});
 ex.sets.forEach((s,i)=>Object.assign(s,{reps:reps[i],rir:rirs[i],weight,status:'done'}));
 return ex;
}
describe('adaptive loads',()=>{
 it('progresses only after every set reaches the top with sufficient reserve',()=>{
   expect(recommendWorkout(p,[performance([10,10,10],[2,2,1])])).toEqual({weight:37.5,reason:'increase'});
   expect(recommendWorkout(p,[performance([10,9,8],[2,2,1])]).weight).toBe(35);
   expect(recommendWorkout(p,[performance([10,10,10],[2,2,0])]).weight).toBe(35);
   expect(recommendWorkout(p,[performance([10],[2])]).weight).toBe(35);
 });
 it('reduces on repeated misses or low intra-workout RIR',()=>{
   const low=performance([7,6,6],[1,1,1]);
   expect(recommendWorkout(p,[low,low]).reason).toBe('reduce');
   expect(recommendNext({...p,weight:90,min:6,rir:2},{...low.sets[0],weight:90,reps:6,rir:0}).weight).toBe(87.5);
 });
 it('maintains on target and increases only after a clear overshoot without pain',()=>{
   const plan={...p,weight:90,min:5,max:6,rir:2,rirMax:2};
   const set=performance([6],[2]).sets[0];
   expect(recommendNext(plan,{...set,weight:90,reps:6,rir:2})).toEqual({weight:90,reason:'maintain'});
   expect(recommendNext(plan,{...set,weight:90,reps:7,rir:3})).toEqual({weight:90,reason:'maintain'});
   expect(recommendNext(plan,{...set,weight:90,reps:8,rir:4})).toEqual({weight:92.5,reason:'nudge'});
   expect(recommendNext(plan,{...set,weight:90,reps:8,rir:4,pain:2}).reason).toBe('discomfort');
   expect(recommendNext({...plan,weightType:'assisted'},{...set,weight:20,reps:8,rir:4}).weight).toBe(17.5);
   expect(recommendNext({...plan,weightType:'bodyweight'},{...set,weight:0,reps:20,rir:5}).reason).toBe('maintain');
 });
 it('requests calibration for unknown loads and defers recommendations for discomfort',()=>{
   expect(recommendWorkout({...p,weight:null},[])).toEqual({weight:null,reason:'calibration'});
   const sore=performance([10,10,10],[2,2,1]);sore.sets[1].pain=3;
   expect(recommendWorkout(p,[sore])).toEqual({weight:null,reason:'discomfort'});
   expect(recommendNext(p,sore.sets[1]).reason).toBe('discomfort');
   expect(recommendWorkout({...p,auto:false},[sore]).weight).toBe(35);
 });
 it('uses comparable trends for deload advice',()=>{
   expect(recommendWorkout(p,[performance([8],[1],30),performance([8],[1],32.5),performance([8],[1],35)]).reason).toBe('deload');
 });
});
describe('program, sessions and rest',()=>{
 it('matches the four prescribed days and references known exercises',()=>{
   const program=seedProgram();
   expect(program.days.map(d=>d.weekday)).toEqual([1,2,4,6]);
   expect(program.days.map(d=>d.items.length)).toEqual([8,7,9,9]);
   for(const day of program.days)for(const plan of day.items)expect(byId[plan.exerciseId]).toBeDefined();
   expect(phaseAt(program,7)?.deload).toBe(true);
 });
 it('builds rising warm-ups under the working load, with no machine guess',()=>{
   expect(generateWarmups(97.5,2.5).map(s=>s.weight)).toEqual([20,40,60,80,90]);
   expect(generateWarmups(null,2.5)).toEqual([]);
   expect(generateWarmups(20,2.5)).toEqual([]);
 });
 it('keeps original prescriptions separate from logged and deloaded sessions',()=>{
   const d=seedProgram().days[0],s=startSession(d,[],{deload:true});
   const before=JSON.stringify(s.originalDay);
   d.items[0].weight=1;s.exercises[0].plan.weight=2;
   expect(JSON.stringify(s.originalDay)).toBe(before);
   expect(s.exercises[1].sets.length).toBe(2);
 });
 it('bases back-offs on actual top set and separately retains the prescribed target',()=>{
   const d=seedProgram().days[0];d.items[0].warmups=false;
   const s=startSession(d);completeSet(s,{weight:100,reps:5,rir:2,pain:0},1000);
   expect(s.exercises[0].sets[0].recommended).toBe(97.5);
   expect(current(s)?.set.recommended).toBe(92.5);
 });
 it('keeps clock accurate after serialization and excludes paused time',()=>{
   const d=seedProgram().days[0];const s=startSession(d);
   completeSet(s,{weight:20,reps:12,rir:4,pain:0},1000);
   expect(s.timer?.end).toBe(61000);
   pauseRest(s.timer!,11000);expect(remaining(s.timer!,50000)).toBe(50);
   resumeRest(s.timer!,60000);
   expect(remaining(JSON.parse(JSON.stringify(s.timer)),70000)).toBe(40);
   closeRest(s,70000);
   expect(s.restLog?.[0].seconds).toBe(20);
 });
 it('excludes warm-ups from statistics and marks early-finish sets skipped',()=>{
   const s=startSession(seedProgram().days[0]);
   completeSet(s,{weight:20,reps:12,rir:4,pain:0});finishSession(s);
   expect(s.exercises[0].sets[0].status).toBe('done');
   expect(current(s)).toBeNull();expect(sessionStats(s).volume).toBe(0);
 });
 it('restricts approximate strength estimates to supported sets and compares prior records',()=>{
   expect(epley(100,6)).toBe(120);expect(epley(100,6,2)).toBeCloseTo(126.6667,3);
   expect(estimatedMax('lateral-db',10,10)).toBeNull();expect(estimatedMax('bench',20,30)).toBeNull();
   const day=seedProgram().days[0];day.items[0].warmups=false;
   const a=startSession(day),b=startSession(day);
   completeSet(a,{weight:90,reps:5,rir:1,pain:0});finishSession(a);
   completeSet(b,{weight:100,reps:5,rir:2,pain:0});
   expect(records(b,[])).toEqual([]);expect(records(b,[a])[0][0]).toBe('bench');
 });
});
describe('recovery and workload snapshots',()=>{
 it('flags independent performance and recovery indicators',async()=>{
   const {fatigueSignals}=await import('./training');
   const d=seedProgram().days[0],s=startSession(d);s.exercises=[performance([7,6,6],[0,0,0])];s.poorRecovery=true;
   expect(fatigueSignals(s,[])).toEqual(['rir','miss','recovery']);
 });
 it('applies accepted deload percentages to the next matching workout and generates warmups again',()=>{
   const d=seedProgram().days[0],prior=startSession(d);finishSession(prior);
   prior.nextDeload={accepted:true,loadPercent:20,volumePercent:50};
   const next=startSession(d,[prior]);
   expect(next.deload).toBe(true);
   expect(next.exercises[1].plan.sets).toBe(2);
   expect(next.exercises[0].sets.at(-1)?.recommended).toBe(77.5);
   expect(next.exercises[0].sets[0].recommended).toBe(20);
 });
 it('counts external load and body mass from the session snapshot',()=>{
   const s=startSession(seedProgram().days[0],[],{bodyWeight:80});
   s.exercises=[performance([5],[2],5)];s.exercises[0].weightType='added';
   expect(sessionStats(s).volume).toBe(425);
   s.exercises[0].weightType='per-dumbbell';s.exercises[0].count=2;expect(sessionStats(s).volume).toBe(50);
 });
 it('interrupts automatic recommendations if pain is logged during a warmup',()=>{
   const s=startSession(seedProgram().days[0]);
   completeSet(s,{weight:20,reps:6,rir:4,pain:3});
   expect(current(s)?.set.reason).toBe('discomfort');
   expect(current(s)?.set.recommended).toBeNull();
 });
});
