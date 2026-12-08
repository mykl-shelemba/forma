import {describe,it,expect} from 'vitest';
import {photoPath,isPhotoPath} from './photos';
import {mergeMeasurement} from './cloud';
import {initialJournal,type Measurement} from './repository';
import {encodeJournal,decodeJournal} from './sync-records';
import {parseJournal} from './validation';

const uid='3f1c2b9a-1d2e-4f5a-8b6c-7d8e9f0a1b2c';
const photo='data:image/jpeg;base64,AAAA';
const base:Measurement={time:1,weight:80,waist:87,neck:39,arm:39.5,fat:18};
describe('cloud progress photos',()=>{
 it('builds owner-scoped paths',()=>{
  expect(photoPath(uid,1700000000000)).toBe(`${uid}/1700000000000.webp`);
  expect(isPhotoPath(photoPath(uid,1,'jpg'))).toBe(true);
  expect(isPhotoPath('../etc/passwd')).toBe(false);
 });
 it('syncs the storage path but never the image bytes',()=>{
  const j={...initialJournal(),cloudPhotos:true,measurements:[{...base,photo,storagePath:photoPath(uid,1)}]};
  const back=parseJournal(decodeJournal(encodeJournal(j),1));
  expect(back.measurements[0].storagePath).toBe(photoPath(uid,1));
  expect(back.measurements[0].photo).toBeUndefined();
  expect(back.cloudPhotos).toBe(true);
  expect(()=>parseJournal({...j,measurements:[{...base,storagePath:'other/../x.webp'}]})).toThrow();
 });
 it('keeps the local photo on merge unless it was deleted on another device',()=>{
  const path=photoPath(uid,1);
  expect(mergeMeasurement({...base,photo,storagePath:path},{...base,storagePath:path}).photo).toBe(photo);
  expect(mergeMeasurement({...base,photo},{...base}).photo).toBe(photo);
  expect(mergeMeasurement({...base,photo,storagePath:path},{...base}).photo).toBeUndefined();
  expect(mergeMeasurement(undefined,{...base,storagePath:path})).toEqual({...base,storagePath:path});
 });
});

describe('progress photo gallery metadata',()=>{
 it('syncs the photo list with workout links and rejects duplicates',()=>{
  const photos=[{time:5,session:'s1'},{time:6,storagePath:photoPath(uid,6)}];
  const back=parseJournal(decodeJournal(encodeJournal({...initialJournal(),photos}),1));
  expect(back.photos).toEqual(photos);
  expect(()=>parseJournal({...initialJournal(),photos:[{time:5},{time:5}]})).toThrow();
 });
});
