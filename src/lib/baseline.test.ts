import {describe,it,expect} from 'vitest';
import {exercises} from './catalog';
import {seedProgram,startSession,completeSet,current,epley,type Day,type Session} from './training';
import {anchors,startingLoad,dayAdvice,startBaselineSession} from './baseline';
import {initialJournal} from './repository';

const athlete={...initialJournal().athlete,weight:80,bench:'100 × 6',deadlift:'140 × 4',curl:'40 × 10',squat:'≈120'};
const [upper,lower,,legs]=seedProgram().days;
const item=(day:Day,id:string)=>day.items.find(p=>p.exerciseId===id)!;
const NOW=Date.UTC(2026,11,8,12),DAY=86400000;
function finished(day:Day,started:number,results:Record<string,{weight:number;reps:number;rir:number}>):Session{
 const s=startSession(day,[]);s.started=started;s.finished=started+3600000;
 for(const ex of s.exercises)for(const set of ex.sets){const r=results[ex.plan.id];if(r&&!set.warmup)Object.assign(set,r,{status:'done'});else set.status='skipped'}
 return s;
}

describe('profile anchors',()=>{
 it('turns profile lifts into approximate maxes',()=>{
  const a=anchors(athlete);
  expect(a.bench).toBe(120);expect(a.deadlift).toBeCloseTo(epley(140,4),6);expect(a.curl).toBeCloseTo(53.33,1);
  expect(a.squat).toBe(120);expect(a.bodyweight).toBe(80);
  expect(anchors({...athlete,squat:''}).squat).toBeCloseTo(epley(140,4)*.75,6);
  expect(anchors({...initialJournal().athlete})).toEqual({});
 });
 it('prefers the strength model once real bench sessions exist',()=>{
  const h=[finished(upper,NOW-14*DAY,{[upper.items[0].id]:{weight:105,reps:5,rir:1}}),finished(upper,NOW-7*DAY,{[upper.items[0].id]:{weight:105,reps:5,rir:1}})];
  expect(anchors(athlete,h).bench).toBeCloseTo(126,6);
 });
});

describe('starting loads',()=>{
 const a=anchors(athlete);
 it('keeps default program weights for the reference profile and scales them for a different one',()=>{
  expect(startingLoad(upper.items[0],a)).toEqual({weight:97.5,source:'program'});
  expect(startingLoad(upper.items[0],anchors({...athlete,bench:'110 × 6'}))).toEqual({weight:107.5,source:'scaled'});
  expect(startingLoad({...upper.items[0],weight:95},anchors({...athlete,bench:'110 × 6'}))).toEqual({weight:95,source:'user'});
  expect(startingLoad(item(upper,'pullup'),anchors({...athlete,bench:'130 × 6'}))).toEqual({weight:5,source:'program'});
 });
 it('estimates every “Calibrate” exercise conservatively, with extra margin for the knee',()=>{
  expect(startingLoad(item(upper,'row-supported'),a)).toEqual({weight:47.5,source:'estimate'});
  expect(startingLoad(item(upper,'pushdown'),a)).toEqual({weight:30,source:'estimate'});
  expect(startingLoad(item(lower,'hip-thrust'),a)).toEqual({weight:100,source:'estimate'});
  expect(startingLoad(item(lower,'leg-press'),a)).toEqual({weight:95,source:'estimate'});
  expect(startingLoad(item(legs,'leg-extension'),a).weight).toBe(30);
  for(const d of seedProgram().days)for(const p of d.items){
   const start=startingLoad(p,a,exercises);
   expect(start.weight,p.exerciseId).not.toBeNull();
   if(p.weight===null)expect(start.weight!,p.exerciseId).toBeGreaterThan(0);
  }
 });
 it('falls back to calibration without profile data',()=>{
  expect(startingLoad(item(upper,'row-supported'),{})).toEqual({weight:null,source:'none'});
 });
});

describe('advice and sessions',()=>{
 it('gives one recommendation per exercise and switches to real results once they exist',()=>{
  const advice=dayAdvice(lower,athlete,[],exercises);
  expect(advice).toHaveLength(lower.items.length);
  expect(advice.find(x=>x.item.exerciseId==='leg-press')).toMatchObject({weight:95,source:'estimate',targetReps:12});
  const lp=item(lower,'leg-press').id;
  const h=[finished(lower,NOW-7*DAY,{[lp]:{weight:110,reps:12,rir:3}})];
  expect(dayAdvice(lower,athlete,h,exercises).find(x=>x.item.id===lp)).toMatchObject({weight:115,source:'history',reason:'increase'});
 });
 it('labels estimated sets and recalibrates from the first actual set',()=>{
  const s=startBaselineSession(lower,athlete,[],exercises);
  const lp=s.exercises.findIndex(x=>x.plan.exerciseId==='leg-press');
  for(const ex of s.exercises.slice(0,lp))for(const set of ex.sets)set.status='skipped';
  const first=current(s)!;
  expect(first.set).toMatchObject({recommended:95,reason:'estimate'});
  completeSet(s,{weight:95,reps:12,rir:6,pain:0});
  expect(current(s)!.set).toMatchObject({recommended:105,reason:'recalibrated'});
  const hard=startBaselineSession(lower,athlete,[],exercises);
  for(const ex of hard.exercises.slice(0,lp))for(const set of ex.sets)set.status='skipped';
  completeSet(hard,{weight:95,reps:8,rir:1,pain:0});
  expect(current(hard)!.set).toMatchObject({recommended:85,reason:'recalibrated'});
  const sore=startBaselineSession(lower,athlete,[],exercises);
  for(const ex of sore.exercises.slice(0,lp))for(const set of ex.sets)set.status='skipped';
  completeSet(sore,{weight:95,reps:12,rir:6,pain:2});
  expect(current(sore)!.set).toMatchObject({recommended:null,reason:'discomfort'});
 });
 it('leaves programmed weights alone when there is history for that exercise',()=>{
  const top=upper.items[0].id;
  const h=[finished(upper,NOW-7*DAY,{[top]:{weight:100,reps:6,rir:2}})];
  const s=startBaselineSession(upper,athlete,h,exercises);
  expect(s.exercises[0].sets.find(x=>!x.warmup)?.reason).not.toBe('estimate');
 });
});
