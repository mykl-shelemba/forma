import Dexie, {type Table} from 'dexie';
import {z} from 'zod';
import {encodeJournal,changes,type Entity} from './sync-records';
import {cloudClient,offlineOwner} from './cloud-client';
import {seedProgram,type Program,type Session} from './training';
import type {Exercise,Lang} from './catalog';
import type {Goal} from './coach';

export const athleteSchema = z.object({
  name:z.string().trim().min(1).max(64), age:z.number().int().min(0).max(120),
  height:z.number().nonnegative().max(260),weight:z.number().nonnegative().max(500),
  fat:z.number().min(0).max(80),neck:z.number().nonnegative(),waist:z.number().nonnegative(),arm:z.number().nonnegative(),
  experience:z.string(),frequency:z.number().int().min(1).max(7),approach:z.string(),goal:z.string(),secondary:z.string(),target:z.string(),
  bench:z.string(),deadlift:z.string(),curl:z.string(),squat:z.string(),limitation:z.string()
});
export type Athlete=z.infer<typeof athleteSchema>;
export interface Measurement {time:number;weight:number;waist:number;fat:number;neck:number;arm:number; chest?:number; shoulder?:number; thigh?:number; calf?:number; hip?:number; formula?:'male'|'female'; photo?:string; storagePath?:string}
/** Photo metadata syncs with the journal; the image itself lives in the photoFiles table (and optionally Supabase Storage). */
export interface ProgressPhoto {time:number;session?:string;storagePath?:string}
export interface PhotoFile {time:number;full:Blob;thumb:Blob}
export interface Journal {
  revision:number; lang:Lang; dark:boolean; athlete:Athlete; programs:Program[]; programId:string; custom:Exercise[];
  active:Session|null; history:Session[]; measurements:Measurement[]; firstDay:number; chosenDay:string; lastBackup?:number; goals?:Goal[]; coachDismissed?:string[]; cloudPhotos?:boolean; photos?:ProgressPhoto[];
}
export function initialJournal():Journal {
  const program=seedProgram();
  return {revision:0,lang:'uk',dark:false,programs:[program],programId:program.id,custom:[],active:null,history:[],firstDay:Date.now(),chosenDay:'',
    athlete:{name:'Атлет',age:0,height:0,weight:0,fat:0,neck:0,waist:0,arm:0,experience:'',frequency:4,approach:'Powerbuilding',goal:'',secondary:'',target:'',bench:'',deadlift:'',curl:'',squat:'',limitation:''},
    measurements:[]};
}
export interface PendingMutation {seq?:number;id:string;base:number;changes:Entity[]}
export interface CloudState {id:1;version:number;lastSync:number;conflict:boolean;retryAt:number;failures:number}
export const emptyCloud=():CloudState=>({id:1,version:0,lastSync:0,conflict:false,retryAt:0,failures:0});
export class LocalStore extends Dexie {
  journals!:Table<Journal & {id:number},number>;
  outbox!:Table<PendingMutation,number>;
  sync!:Table<CloudState,number>;
  photoFiles!:Table<PhotoFile,number>;
  constructor(readonly owner:string){
    super(owner==='guest'?'forma-training-log':'forma-training-account-'+owner);
    this.version(1).stores({journals:'id'});
    this.version(2).stores({journals:'id',outbox:'++seq,&id',sync:'id'});
    // Photos are kept out of the journal record so saving a set never rewrites megabytes of images.
    this.version(3).stores({journals:'id',outbox:'++seq,&id',sync:'id',photoFiles:'time'});
  }
}
let opened:Promise<LocalStore>|undefined;
let locked=false;
export const lockAccount=()=>{locked=true};
export function openJournal():Promise<LocalStore>{
  return opened??=(async()=>{
    const client=cloudClient();
    if(client && !navigator.onLine)return new LocalStore(offlineOwner()??'guest');
    const result=client?await client.auth.getSession():null;
    return new LocalStore(result?.data.session?.user.id??(result?.error?offlineOwner():null)??'guest');
  })()
}
export async function readJournal(){
  const db=await openJournal();
  const record=await db.transaction('rw',db.journals,async()=>{
    const old=await db.journals.get(1);
    if(old)return old;
    const seed=initialJournal();await db.journals.put({...seed,id:1});return seed;
  })
  const {parseJournal}=await import('./validation');
  return parseJournal(record);
}
export async function writeJournal(record:Journal){
  const db=await openJournal();
  if(locked)throw new Error('account-changed');
  await db.transaction('rw',db.journals,db.outbox,db.sync,async()=>{
    const old=await db.journals.get(1);
    if((old?.revision??0)!==record.revision-1)throw new Error('conflict');
    if(db.owner!=='guest'){
      const state=await db.sync.get(1)??emptyCloud();
      const last=await db.outbox.orderBy('seq').last();
      const base=last?last.base+1:state.version;
      const diff=changes(base===0||!old?[]:encodeJournal(old),encodeJournal(record));
      if(diff.length)await db.outbox.add({id:crypto.randomUUID(),base,changes:diff});
    }
    await db.journals.put({...record,id:1});
  });
  if(typeof window!=='undefined')window.dispatchEvent(new Event('journal-saved'));
}
