import {describe,it,expect} from 'vitest';
import {byId,exercises} from './catalog';
import {seedProgram,startSession,newPrescription,completeSet,current,epley,type Day,type Session,type Prescription} from './training';
import {strengthModel,repTarget,modelLoad,readinessLevel,applyCoaching,fractionalSets,proposeGoals,goalProgress,bodyGuidance,coachMessages,parseLift} from './coach';
import {personalRecords} from './analytics';
import {initialJournal,type Measurement} from './repository';
import {parseJournal} from './validation';
import {encodeJournal,decodeJournal} from './sync-records';

const DAY=86400000,NOW=Date.UTC(2026,11,8,12);
const upper=seedProgram().days[0];
/** Finished session of `day` where `fill` logs results per exercise; everything else is skipped. */
function logged(day:Day,started:number,fill:Record<string,{weight:number;reps:number;rir:number;pain?:number}[]>):Session{
 const s=startSession(day,[]);
 s.started=started;s.finished=started+3600000;
 for(const ex of s.exercises){
  const results=fill[ex.plan.id]??[];let i=0;
  for(const set of ex.sets){
   if(!set.warmup&&results[i]){Object.assign(set,{pain:0,...results[i],status:'done'});i++}else set.status='skipped';
  }
 }
 return s;
}
const top=upper.items[0].id,backoff=upper.items[1].id;

describe('strength model',()=>{
 it('needs two sessions, smooths RIR-adjusted e1RM and ignores high-rep sets',()=>{
  const a=logged(upper,NOW-14*DAY,{[top]:[{weight:100,reps:5,rir:1}]});
  expect(strengthModel('bench',[a])).toBeNull();
  const b=logged(upper,NOW-7*DAY,{[top]:[{weight:102.5,reps:5,rir:1}],[backoff]:[{weight:60,reps:12,rir:3}]});
  const m=strengthModel('bench',[a,b])!;
  expect(m.points.map(p=>p.value)).toEqual([epley(100,5,1),epley(102.5,5,1)]);
  expect(m.estimate).toBeGreaterThan(120);expect(m.estimate).toBeLessThan(123);
  expect(m.slope).toBeCloseTo(3,5);
 });
 it('predicts rep targets, clamps them and falls back to beating the logbook',()=>{
  expect(repTarget({min:4,max:6,rir:1},100,120,null)).toBe(5);
  expect(repTarget({min:4,max:6,rir:1},80,120,null)).toBe(6);
  expect(repTarget({min:4,max:6,rir:1},115,120,null)).toBe(4);
  expect(repTarget({min:8,max:10,rir:2},35,null,8)).toBe(9);
  expect(repTarget({min:8,max:10,rir:2},35,null,10)).toBe(10);
  expect(repTarget({min:8,max:10,rir:2},null,null,null)).toBe(8);
  expect(modelLoad({min:4,max:6,rir:1,increment:2.5},120)).toBe(100);
 });
});

describe('applyCoaching',()=>{
 it('brakes a top set toward the model but never below two increments, and never raises it',()=>{
  // Only the latest session missed the RIR target, so the logbook rule says 'maintain' and the model may brake.
  const h=[logged(upper,NOW-14*DAY,{[top]:[{weight:97.5,reps:5,rir:1}]}),logged(upper,NOW-7*DAY,{[top]:[{weight:100,reps:5,rir:0}]})];
  const s=applyCoaching(startSession(upper,h),h,exercises);
  const set=s.exercises[0].sets.find(x=>!x.warmup)!;
  expect(set.recommended).toBe(95);expect(set.reason).toBe('model');
  expect(set.targetReps).toBeGreaterThanOrEqual(4);expect(set.targetReps).toBeLessThanOrEqual(6);
  const strong=[logged(upper,NOW-14*DAY,{[top]:[{weight:90,reps:6,rir:4}]}),logged(upper,NOW-7*DAY,{[top]:[{weight:97.5,reps:6,rir:3}]})];
  const next=applyCoaching(startSession(upper,strong),strong,exercises).exercises[0].sets.find(x=>!x.warmup)!;
  expect(next.recommended).toBeLessThanOrEqual(100);
 });
 it('keeps pain-blocked sets untouched',()=>{
  const h=[logged(upper,NOW-14*DAY,{[top]:[{weight:100,reps:5,rir:1}]}),logged(upper,NOW-7*DAY,{[top]:[{weight:100,reps:5,rir:1,pain:3}]})];
  const set=applyCoaching(startSession(upper,h),h,exercises).exercises[0].sets.find(x=>!x.warmup)!;
  expect(set.recommended).toBeNull();expect(set.reason).toBe('discomfort');
 });
 it('scores readiness from sleep, soreness and energy',()=>{
  expect(readinessLevel({sleep:8,soreness:2,energy:4,knee:0})).toBe('good');
  expect(readinessLevel({sleep:6.5,soreness:2,energy:4,knee:0})).toBe('reduced');
  expect(readinessLevel({sleep:5,soreness:4,energy:3,knee:0})).toBe('poor');
 });
 it('on a poor day lowers load 5%, adds 1 RIR and trims one set from 3+ set exercises',()=>{
  const s=applyCoaching(startSession(upper,[]),[],exercises,{sleep:5,soreness:5,energy:1,knee:0});
  expect(s.readiness?.level).toBe('poor');
  const topSet=s.exercises[0].sets.find(x=>!x.warmup)!;
  expect(topSet.recommended).toBe(92.5);expect(topSet.reason).toBe('readiness');
  expect(s.exercises[0].plan.rir).toBe(upper.items[0].rir+1);
  expect(s.exercises[1].sets.filter(x=>!x.warmup)).toHaveLength(upper.items[1].sets-1);
 });
 it('on a reduced day cancels planned increases',()=>{
  const curl:Prescription={...newPrescription('ez-curl'),id:'c',weight:35,sets:3,min:8,max:10,rir:1,rirMax:2,increment:2.5};
  const day:Day={id:'arms',name:'Arms',weekday:1,items:[curl]};
  const h=[logged(day,NOW-7*DAY,{c:[{weight:35,reps:10,rir:2},{weight:35,reps:10,rir:2},{weight:35,reps:10,rir:1}]})];
  expect(startSession(day,h).exercises[0].sets.find(x=>!x.warmup)!.recommended).toBe(37.5);
  const set=applyCoaching(startSession(day,h),h,exercises,{sleep:6.5,soreness:2,energy:4,knee:0}).exercises[0].sets.find(x=>!x.warmup)!;
  expect(set.recommended).toBe(35);expect(set.reason).toBe('readiness');expect(set.targetReps).toBe(10);
 });
 it('protects knee-sensitive exercises when the knee is reported at 3+',()=>{
  const knee=exercises.find(e=>e.kneeSensitive&&e.weightType==='machine')!;
  const day:Day={id:'legs',name:'Legs',weekday:2,items:[{...newPrescription(knee.id),id:'k',weight:100,rir:2,rirMax:2,increment:5}]};
  const s=applyCoaching(startSession(day,[]),[],exercises,{sleep:8,soreness:2,energy:4,knee:4});
  const set=s.exercises[0].sets.find(x=>!x.warmup)!;
  expect(set.recommended).toBe(90);expect(set.reason).toBe('kneeCaution');expect(s.exercises[0].plan.rir).toBeGreaterThanOrEqual(3);
 });
 it('updates coached rep targets after an intra-workout adjustment',()=>{
  const s=applyCoaching(startSession(upper,[]),[],exercises);
  while(current(s)?.set.warmup)current(s)!.set.status='skipped';
  completeSet(s,{weight:97.5,reps:5,rir:1,pain:0});
  completeSet(s,{weight:90,reps:6,rir:2,pain:0});
  expect(current(s)!.set.targetReps).toBe(6);
  completeSet(s,{weight:90,reps:5,rir:0,pain:0});
  expect(current(s)!.set.targetReps).toBeUndefined();
  expect(current(s)!.set.recommended).toBe(87.5);
 });
});

describe('volume, goals and body guidance',()=>{
 it('counts primary muscle groups as one set and secondary-only groups as half',()=>{
  expect(fractionalSets([{exerciseId:'bench',sets:3}],exercises)).toMatchObject({chest:3,frontDelts:1.5,triceps:1.5});
 });
 const athlete={...initialJournal().athlete,height:173,weight:80,waist:87,experience:'5–8',target:'80–82',bench:'100 × 6',deadlift:'140 × 4'};
 it('proposes conservative goals from the profile',()=>{
  expect(parseLift('100 × 6')).toEqual({weight:100,reps:6});
  for(const [text,weight,reps] of [['10x10',10,10],['100 X 3',100,3],['3 *  2',3,2],[' 62,5 кг х 8 ',62.5,8],['1 00 × 6',100,6]] as const)expect(parseLift(text)).toEqual({weight,reps});
  for(const text of ['≈120','100','x6','100 × 0','100 × 6 × 2'])expect(parseLift(text)).toBeNull();
  const goals=proposeGoals(athlete,[],[],NOW);
  expect(goals.find(g=>g.exerciseId==='bench')).toMatchObject({start:120,target:122.5});
  expect(goals.find(g=>g.exerciseId==='deadlift')?.target).toBe(162.5);
  expect(goals.find(g=>g.kind==='bodyweight')).toMatchObject({min:80,max:82});
  expect(goals.find(g=>g.kind==='waist')?.target).toBe(85);
 });
 it('tracks strength goals from the model',()=>{
  const goal=proposeGoals(athlete,[],[],NOW)[0];
  expect(goalProgress(goal,[],[],NOW).state).toBe('insufficient');
  const h=[logged(upper,NOW-14*DAY,{[top]:[{weight:100,reps:5,rir:1}]}),logged(upper,NOW-7*DAY,{[top]:[{weight:101,reps:5,rir:1}]})];
  expect(goalProgress(goal,h,[],NOW).state).toBe('onTrack');
 });
 const m=(daysAgo:number,weight:number,waist=86):Measurement=>({time:NOW-daysAgo*DAY,weight,waist,neck:39,arm:39.5,fat:0});
 it('warns about fast weight loss and gives a protein range',()=>{
  const ms=[...[13,12,11,10,9,8].map(d=>m(d,81)),...[6,5,4,3,2,1,0].map(d=>m(d,80))];
  const body=bodyGuidance(ms,athlete,NOW);
  expect(body.ratePerWeek).toBeCloseTo(-1.23,1);expect(body.protein).toEqual([128,176]);
  const ids=coachMessages({athlete,history:[],measurements:ms,catalog:exercises,now:NOW}).map(x=>x.id);
  expect(ids.some(id=>id.startsWith('bw-fast'))).toBe(true);
  expect(ids.some(id=>id.startsWith('protein'))).toBe(true);
  const hidden=coachMessages({athlete,history:[],measurements:ms,catalog:exercises,now:NOW,dismissed:ids});
  expect(hidden).toHaveLength(0);
 });
 it('lists weekly volume outside the evidence range for the program',()=>{
  const msgs=coachMessages({athlete,history:[],measurements:[],program:seedProgram(),catalog:exercises,now:NOW});
  expect(msgs.every(x=>x.text.uk&&x.text.en)).toBe(true);
  expect(msgs.filter(x=>x.id.startsWith('vol-')).every(x=>x.evidence.includes('volume'))).toBe(true);
 });
});

describe('records and persistence',()=>{
 it('extracts heaviest set, e1RM, rep maxes and best session volume',()=>{
  const h=[logged(upper,NOW-14*DAY,{[top]:[{weight:100,reps:5,rir:1}],[backoff]:[{weight:90,reps:6,rir:2},{weight:90,reps:7,rir:1}]}),
   logged(upper,NOW-7*DAY,{[top]:[{weight:102.5,reps:4,rir:1}]})];
  const bench=personalRecords(h,id=>byId[id]?.weightType??'external').find(r=>r.exerciseId==='bench')!;
  expect(bench.heaviest).toMatchObject({weight:102.5,reps:4});
  expect(bench.bestE1rm).toMatchObject({value:epley(100,5),weight:100,reps:5});
  expect(bench.repMax.map(r=>[r.weight,r.reps])).toEqual([[102.5,4],[100,5],[90,7]]);
  expect(bench.bestVolume.value).toBe(100*5+90*6+90*7);
 });
 it('validates and syncs goals, dismissed messages, readiness and rep targets',()=>{
  const j=initialJournal();
  j.goals=proposeGoals({...j.athlete,bench:'100 × 6',target:'80–82'},[],[],NOW);
  j.coachDismissed=['protein-1'];
  j.active=applyCoaching(startSession(upper,[]),[],exercises,{sleep:7,soreness:2,energy:3,knee:0});
  const back=parseJournal(decodeJournal(encodeJournal(j),1));
  expect(back.goals).toEqual(j.goals);expect(back.coachDismissed).toEqual(['protein-1']);
  expect(back.active?.readiness).toEqual(j.active.readiness);
  expect(back.active?.exercises[0].sets.at(-1)?.targetReps).toBe(j.active.exercises[0].sets.at(-1)?.targetReps);
  expect(()=>parseJournal({...j,goals:[{id:'x'}]})).toThrow();
 });
});
