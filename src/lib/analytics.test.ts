import {describe,it,expect} from 'vitest';
import {navyFat,volume} from './analytics';
import {initialJournal} from './repository';
import {parseJournal} from './validation';
describe('body composition estimates',()=>{
 it('uses inches internally and the explicitly selected equation',()=>{
 expect(navyFat('male',180,90,40)).toBeCloseTo(18.46,0);
 expect(navyFat('female',170,75,34,99)).toBeGreaterThan(20);
 expect(navyFat(undefined,180,90,40)).toBeNull();expect(navyFat('female',170,75,34)).toBeNull();expect(navyFat('male',180,20,40)).toBeNull()
 });
});
it('accounts for equipment conventions',()=>{expect(volume('assisted',15,8,75)).toBe(480);expect(volume('added',5,4,75)).toBe(320);expect(volume('bodyweight',0,8,75)).toBe(600);expect(volume('per-dumbbell',10,8,70)).toBe(160);expect(volume('none',0,9,65)).toBe(0)});
it('validates a full journal before replacing data',()=>{const j=initialJournal();expect(parseJournal(j)).toEqual(j);expect(()=>parseJournal({...j,programs:[]})).toThrow();expect(()=>parseJournal({...j,history:[{id:'bogus'}]})).toThrow();expect(()=>parseJournal({...j,active:{timer:{end:'tomorrow'}}})).toThrow()});
