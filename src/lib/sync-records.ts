import type {Journal} from './repository'
import type {Exercise} from './catalog'
import type {Program, Day, Prescription, Session, SessionExercise, LoggedSet} from './training'

export const tables=['profiles','exercises','workout_programs','workout_days','exercise_prescriptions','workout_sessions','exercise_sessions','set_logs','body_measurements','personal_records','app_settings'] as const
export type EntityTable=typeof tables[number]
export interface Entity {table:EntityTable;key:string;parent:string|null;pos:number;data:Record<string,unknown>|null}
export type Snapshot={version:number;schema_version:1;rows:Entity[]}
type ObjectBody=Record<string,unknown>
const child=(...parts:string[])=>JSON.stringify(parts)
// UI ordering is explicit, so changing the order never changes row identity.
export function encodeJournal(j:Journal):Entity[] {
  const rows:Entity[]=[]
  function append(table:EntityTable,key:string,data:object,pos=0,parent:string|null=null) {
    rows.push({table,key,parent,pos,data:{...data} as ObjectBody})
  }
  append('profiles','profile',j.athlete)
  append('app_settings','settings',{lang:j.lang,dark:j.dark,firstDay:j.firstDay,chosenDay:j.chosenDay,programId:j.programId,activeId:j.active?.id??null,goals:j.goals,coachDismissed:j.coachDismissed,cloudPhotos:j.cloudPhotos,photos:j.photos})
  j.custom.forEach((e,i)=>append('exercises',e.id,e,i))
  j.measurements.forEach((m,i)=>{
    const data={...m} as ObjectBody
    for(const key of Object.keys(data))if(/photo|image/i.test(key))delete data[key]
    append('body_measurements',String(m.time),data,i)
  })
  j.programs.forEach(({days,...p},i)=>{
    append('workout_programs',p.id,p,i)
    days.forEach(({items,...d},n)=>{
      const dayKey=child(p.id,d.id)
      append('workout_days',dayKey,d,n,p.id)
      items.forEach((item,k)=>append('exercise_prescriptions',child(p.id,d.id,item.id),item,k,dayKey))
    })
  })
  const sessions=j.active?[...j.history,j.active]:j.history
  sessions.forEach(({exercises,...session},i)=>{
    append('workout_sessions',session.id,session,i)
    exercises.forEach(({sets,...metadata},n)=>{
      const key=child(session.id,metadata.plan.id)
      append('exercise_sessions',key,metadata,n,session.id)
      sets.forEach((set,k)=>append('set_logs',child(session.id,metadata.plan.id,set.id),set,k,key))
    })
  })
  return rows
}
function key(r:Entity){return JSON.stringify([r.table,r.key])}
export function changes(previous:Entity[],next:Entity[]):Entity[] {
  const old=new Map(previous.map(r=>[key(r),r])), result:Entity[]=[]
  for(const row of next){
    const was=old.get(key(row));old.delete(key(row))
    if(!was||JSON.stringify(row)!==JSON.stringify(was))result.push(row)
  }
  for(const deleted of old.values())result.push({...deleted,data:null})
  return result
}
export function decodeJournal(rows:Entity[],revision:number):Journal {
  const grouped=new Map<string,Entity[]>()
  for(const row of rows.filter(r=>r.data!==null)){
    const k=JSON.stringify([row.table,row.parent])
    if(!grouped.has(k))grouped.set(k,[])
    grouped.get(k)!.push(row)
  }
  for(const items of grouped.values())items.sort((a,b)=>a.pos-b.pos||a.key.localeCompare(b.key))
  const get=(table:EntityTable,parent:string|null=null)=>grouped.get(JSON.stringify([table,parent]))??[]
  const data=<T>(r:Entity)=>r.data as T
  const settings=data<Pick<Journal,'lang'|'dark'|'firstDay'|'chosenDay'|'programId'|'goals'|'coachDismissed'|'cloudPhotos'|'photos'>&{activeId:string|null}>(get('app_settings')[0])
  const programs=get('workout_programs').map(p=>({...data<Program>(p),days:get('workout_days',p.key).map(d=>({...data<Day>(d),items:get('exercise_prescriptions',d.key).map(x=>data<Prescription>(x))}))}))
  const sessions=get('workout_sessions').map(s=>({...data<Session>(s),exercises:get('exercise_sessions',s.key).map(e=>({...data<SessionExercise>(e),sets:get('set_logs',e.key).map(x=>data<LoggedSet>(x))}))}))
  const {activeId,...prefs}=settings
  return {...prefs,revision,athlete:data<Journal['athlete']>(get('profiles')[0]),custom:get('exercises').map(x=>data<Exercise>(x)),measurements:get('body_measurements').map(x=>data<Journal['measurements'][number]>(x)),programs,active:sessions.find(s=>s.id===activeId)??null,history:sessions.filter(s=>s.id!==activeId)}
}
