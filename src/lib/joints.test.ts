import {describe,it,expect} from 'vitest';
import {byId,exercises} from './catalog';
import {stressedAreas,exerciseDiscomfort} from './joints';
import {applyCoaching} from './coach';
import {seedProgram,startSession,newPrescription,type Day} from './training';
import {parseJournal} from './validation';
import {initialJournal} from './repository';

describe('physical limitations',()=>{
 it('maps every catalog exercise to the areas it loads',()=>{
  expect(stressedAreas(byId['ez-curl'])).toEqual(expect.arrayContaining(['elbow','wrist']));
  expect(stressedAreas(byId.deadlift)).toEqual(expect.arrayContaining(['lower-back','hip']));
  expect(stressedAreas(byId['leg-press'])).toContain('knee');
  expect(stressedAreas({id:'custom-x',movement:'horizontalPush',group:'chest',kneeSensitive:false})).toEqual(['shoulder','wrist']);
  for(const e of exercises)expect(Array.isArray(stressedAreas(e))).toBe(true);
  expect(exerciseDiscomfort(byId['ez-curl'],{knee:0,joints:{wrist:4}})).toBe(4);
  expect(exerciseDiscomfort(byId['leg-extension'],{knee:0,joints:{wrist:4}})).toBe(0);
 });
 it('lightens exercises that load a sore wrist and leaves the rest alone',()=>{
  const day:Day={id:'arms',name:'Arms',weekday:1,items:[{...newPrescription('ez-curl'),id:'c',weight:35,rir:1,rirMax:2,increment:2.5},{...newPrescription('leg-extension'),id:'l',weight:40,increment:2.5}]};
  const s=applyCoaching(startSession(day,[]),[],exercises,{sleep:8,soreness:2,energy:4,knee:0,joints:{wrist:4}});
  const curl=s.exercises[0].sets.find(x=>!x.warmup)!,ext=s.exercises[1].sets.find(x=>!x.warmup)!;
  expect(curl).toMatchObject({recommended:30,reason:'jointCaution'});expect(s.exercises[0].plan.rir).toBe(3);
  expect(ext.recommended).toBe(40);expect(ext.reason).not.toBe('jointCaution');
 });
 it('validates and keeps joint answers in the check-in',()=>{
  const j=initialJournal();
  const active=applyCoaching(startSession(seedProgram().days[0],[]),[],exercises,{sleep:7,soreness:2,energy:3,knee:0,joints:{'lower-back':2,wrist:5}});
  j.active=active;
  expect(parseJournal(j).active?.readiness?.joints).toEqual({'lower-back':2,wrist:5});
  expect(()=>parseJournal({...j,active:{...active,readiness:{...active.readiness,joints:{neck:3}}}})).toThrow();
 });
});

describe('warm-ups follow what is already warm',()=>{
 const withWarmups=(ids:string[]):Day=>({id:'w',name:'W',weekday:1,items:ids.map((id,i)=>({...newPrescription(id),id:'w'+i,weight:id==='incline-db'?28:id==='bench'?97.5:id==='rdl'?80:30,warmups:true}))});
 const counts=(day:Day,deload=false)=>startSession(day,[],{deload}).exercises.map(e=>e.sets.filter(s=>s.warmup).length);
 it('gives a full ramp to fresh muscles, two sets to warmed ones and none to a repeated lift',()=>{
  const [bench,incline,rdl,again]=counts(withWarmups(['bench','incline-db','rdl','bench']));
  expect(bench).toBe(5);expect(incline).toBe(2);expect(rdl).toBeGreaterThanOrEqual(3);expect(again).toBe(0);
  const deload=counts(withWarmups(['bench','incline-db','rdl','bench']),true);
  expect(deload[0]).toBeGreaterThan(2);expect(deload[1]).toBeLessThanOrEqual(2);expect(deload[3]).toBe(0);
 });
 it('keeps back-off sets free of a second warm-up in the default program',()=>{
  const day=seedProgram().days[0];day.items[1].warmups=true;
  expect(counts(day)[1]).toBe(0);
 });
});
