import {describe,it,expect} from 'vitest';
import {normalizeApproach,normalizeGoal,normalizeBodyGoal,parseLimitations} from './profile-options';
import {coachMessages} from './coach';
import {exercises} from './catalog';
import {initialJournal,type Measurement} from './repository';

describe('profile options',()=>{
 it('maps older free-text values to fixed choices',()=>{
  expect(normalizeApproach('Powerbuilding')).toBe('powerbuilding');
  expect(normalizeApproach('')).toBe('');
  expect(normalizeGoal('Сила та гіпертрофія')).toBe('strength-hypertrophy');
  expect(normalizeGoal('Strength')).toBe('strength');
  expect(normalizeBodyGoal('Рекомпозиція тіла')).toBe('recomposition');
  expect(normalizeBodyGoal('fat-loss')).toBe('fat-loss');
  expect(parseLimitations('Дискомфорт у лівому коліні під важким навантаженням')).toEqual(['knee-left']);
  expect(parseLimitations('knee-left,lower-back')).toEqual(['knee-left','lower-back']);
  expect(parseLimitations('')).toEqual([]);
 });
 it('uses the body-weight goal to judge the rate of weight loss',()=>{
  const now=Date.UTC(2026,11,8,12),day=86400000;
  const m=(d:number,weight:number):Measurement=>({time:now-d*day,weight,waist:86,neck:39,arm:39.5,fat:0});
  // ≈ −0.75%/week: too fast for recomposition, acceptable for moderate fat loss.
  const ms=[...[13,12,11,10,9,8].map(d=>m(d,80.6)),...[6,5,4,3,2,1,0].map(d=>m(d,80))];
  const athlete={...initialJournal().athlete,height:173,weight:80};
  const fast=(secondary:string)=>coachMessages({athlete:{...athlete,secondary},history:[],measurements:ms,catalog:exercises,now}).some(x=>x.id.startsWith('bw-fast'));
  expect(fast('recomposition')).toBe(true);
  expect(fast('fat-loss')).toBe(false);
 });
});
