import {z} from 'zod';
import {athleteSchema,type Journal} from './repository';
import {byId} from './catalog';
import {explanations} from './training';
const num=z.number().finite().nonnegative(),int=num.int(),id=z.string().min(1).max(180),name=z.string().max(1000),rir=int.max(10);
const unique=<T extends {id:string}>(xs:T[])=>new Set(xs.map(x=>x.id)).size===xs.length;
const range={min:int.min(1).max(1000),max:int.min(1).max(1000)};
const inRange=(x:{min:number;max:number})=>x.min<=x.max;
const prescription=z.looseObject({id,exerciseId:id,role:z.enum(['normal','top','backoff']),sets:int.min(1).max(200),...range,weight:num.nullable(),rir,rirMax:rir,rest:int.max(86400),increment:num,notes:name,auto:z.boolean(),warmups:z.boolean(),warmupSets:z.array(z.object({weight:num,reps:int.positive(),rest:int})).optional(),backoff:num.max(100)}).refine(inRange).refine(x=>x.rir<=x.rirMax);
const day=z.object({id,name,weekday:int.max(6),items:z.array(prescription).max(200).refine(unique)});
const program=z.object({id,name,weeks:int.positive().max(520),days:z.array(day).refine(unique),phases:z.array(z.object({start:int.positive(),end:int.positive(),name,rirMin:rir.nullable(),rirMax:rir.nullable(),deload:z.boolean()})).optional()});
const set=z.looseObject({id,status:z.enum(['pending','done','skipped']),weight:num.nullable(),reps:int.nullable(),rir:rir.nullable(),pain:num.max(10),recommended:num.nullable(),...range,rest:int,warmup:z.boolean(),targetReps:int.min(1).max(1000).optional(),reason:z.enum(Object.keys(explanations) as [keyof typeof explanations,...(keyof typeof explanations)[]])}).refine(inRange).refine(x=>x.status!=='done'||(x.weight!==null&&x.reps!==null&&x.rir!==null));
const session=z.looseObject({id,dayId:id,dayName:name,started:num,finished:num.nullable(),exercises:z.array(z.looseObject({plan:prescription,sets:z.array(set).refine(unique)})),paused:z.boolean(),timer:z.looseObject({end:num.nullable(),remaining:num,duration:num}).nullable(),originalDay:day.optional(),restLog:z.array(z.object({exerciseId:id,setId:id,seconds:num})).optional(),notes:name.optional(),difficulty:num.optional(),pausedAt:num.optional(),pausedMs:num.optional(),week:int.optional(),deload:z.boolean().optional(),readiness:z.object({sleep:num.max(24),soreness:int.min(1).max(5),energy:int.min(1).max(5),knee:int.max(10),joints:z.partialRecord(z.enum(['lower-back','shoulder','elbow','wrist','hip']),int.max(10)).optional(),level:z.enum(['good','reduced','poor']).optional()}).optional()});
const goal=z.object({id,kind:z.enum(['strength','bodyweight','waist']),exerciseId:id.optional(),start:num,target:num,min:num.optional(),max:num.optional(),startDate:num,targetDate:num,source:z.enum(['proposed','user'])});
const storagePath=z.string().regex(/^[0-9a-f-]{36}\/\d+\.(webp|jpg)$/i);
const progressPhoto=z.object({time:num,session:id.optional(),storagePath:storagePath.optional()});
const loc=z.object({uk:z.string(),en:z.string()});
const exercise=z.looseObject({id,name:loc,description:loc,instructions:loc,mistakes:loc,safety:loc,equipment:name,movement:name,group:name,primary:z.array(name),secondary:z.array(name),difficulty:name,reps:z.tuple([int.positive(),int.positive()]),rest:int,increment:num,weightType:z.enum(['barbell','per-dumbbell','added','machine','bodyweight','external','assisted','none']),alternatives:z.array(id),kneeSensitive:z.boolean()});
export const measurementSchema=z.object({time:num,weight:num,waist:num,neck:num,arm:num,fat:num.max(80),chest:num.optional(),shoulder:num.optional(),thigh:num.optional(),calf:num.optional(),hip:num.optional(),formula:z.enum(['male','female']).optional(),storagePath:z.string().regex(/^[0-9a-f-]{36}\/\d+\.(webp|jpg)$/i).optional(),photo:z.string().max(6000000).regex(/^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/).optional()});
export function parseJournal(value:unknown):Journal{
const data=z.looseObject({revision:int,lang:z.enum(['uk','en']),dark:z.boolean(),athlete:athleteSchema,programs:z.array(program).min(1).refine(unique),programId:id,custom:z.array(exercise).refine(unique),active:session.nullable(),history:z.array(session).refine(unique),measurements:z.array(measurementSchema),firstDay:num,chosenDay:z.string(),lastBackup:num.optional(),goals:z.array(goal).max(50).refine(unique).optional(),coachDismissed:z.array(z.string().max(300)).max(2000).optional(),cloudPhotos:z.boolean().optional(),photos:z.array(progressPhoto).max(10000).refine(xs=>new Set(xs.map(x=>x.time)).size===xs.length).optional()}).parse(value);
const ids=new Set([...Object.keys(byId),...data.custom.map(x=>x.id)]);
if(!data.programs.some(p=>p.id===data.programId)||data.custom.some(x=>byId[x.id])||data.programs.some(p=>p.days.some(d=>d.items.some(i=>!ids.has(i.exerciseId))))||data.history.some(s=>!s.finished||s.id===data.active?.id)||data.active?.finished)throw Error('Invalid references');
return data as Journal;
}
