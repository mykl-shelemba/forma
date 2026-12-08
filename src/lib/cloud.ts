import {writable} from 'svelte/store'
import {z} from 'zod'
import type {SupabaseClient,Session as AuthSession} from '@supabase/supabase-js'
import {authorizedClient,cloudClient,offlineOwner} from './cloud-client'
import {emptyCloud,lockAccount,openJournal,readJournal,type LocalStore,type Measurement} from './repository'
import {changes,decodeJournal,encodeJournal,tables,type Snapshot} from './sync-records'
import {parseJournal} from './validation'
type Status='local'|'waiting'|'working'|'synced'|'offline'|'expired'|'conflict'|'error'
export const cloudStatus=writable<{status:Status;pending:number;lastSync:number;email:string}>({status:'local',pending:0,lastSync:0,email:''})
const response=z.object({schema_version:z.literal(1),version:z.number().int().nonnegative(),rows:z.array(z.object({table:z.enum(tables),key:z.string(),parent:z.string().nullable(),pos:z.number().int().nonnegative(),data:z.record(z.string(),z.unknown()).nullable()}))})
let refresh:()=>void=()=>{},retryTimer:ReturnType<typeof setTimeout>|undefined,inFlight:Promise<void>|undefined
let email=''
async function report(db:LocalStore,status:Status){
  const [pending,meta]=await Promise.all([db.outbox.count(),db.sync.get(1)])
  cloudStatus.set({status,pending,lastSync:meta?.lastSync??0,email})
}
async function authFor(db:LocalStore){
  const session=(await cloudClient()?.auth.getSession())?.data.session
  if(!session || db.owner!==session.user.id)throw new Error('session-expired')
  email=session.user.email??''
  return authorizedClient(session.access_token)
}
async function snapshot(client:SupabaseClient){
  const {data,error}=await client.rpc('read_journal_snapshot')
  if(error)throw error
  return response.parse(data)
}
/** Remote fields win; the local-only photo stays unless its cloud copy was deleted on another device. */
export function mergeMeasurement(local:Measurement|undefined,remote:Measurement):Measurement{
  const deletedElsewhere=!!local?.storagePath&&!remote.storagePath
  return {...remote,...(local?.photo&&!deletedElsewhere?{photo:local.photo}:{})}
}
async function apply(db:LocalStore,remote:Snapshot,expectedRevision:number,discardPending=false){
  return db.transaction('rw',db.journals,db.outbox,db.sync,async()=>{
    const old=await db.journals.get(1)
    if(!old||old.revision!==expectedRevision || (!discardPending && await db.outbox.count()))return false
    const state=await db.sync.get(1)??emptyCloud()
    const changed=remote.version!==state.version || discardPending
    if(changed){
      const imported=parseJournal(decodeJournal(remote.rows,old.revision+1))
      // Local-only entries (including photos) stay on this device.
      const merged={...old,...imported,revision:old.revision+1}
      const localMeasurements=new Map(old.measurements.map(m=>[m.time,m]))
      merged.measurements=merged.measurements.map(m=>mergeMeasurement(localMeasurements.get(m.time),m))
      await db.journals.put({...merged,id:1})
    }
    if(discardPending)await db.outbox.clear()
    await db.sync.put({...emptyCloud(),version:remote.version,lastSync:Date.now()})
    return changed
  })
}
async function synchronize(manual:boolean){
  const db=await openJournal()
  if(db.owner==='guest')return
  const meta=await db.sync.get(1)??emptyCloud()
  if(meta.conflict){await report(db,'conflict');return}
  if(!navigator.onLine){await report(db,'offline');return}
  if(!manual && meta.retryAt>Date.now()){schedule(meta.retryAt-Date.now());return}
  try{
    await report(db,'working')
    const client=await authFor(db)
    // Send chronologically. Each receipt acknowledges the entire multi-table diff.
    for(let n=0;n<40;n++){
      const next=await db.outbox.orderBy('seq').first()
      if(!next)break
      const {data,error}=await client.rpc('apply_journal_mutation',{mutation_id:next.id,base_version:next.base,items:next.changes,protocol:1})
      if(error)throw error
      if(data!==next.base+1)throw new Error('invalid-receipt')
      await db.transaction('rw',db.outbox,db.sync,async()=>{
        await db.outbox.delete(next.seq!)
        const latest=await db.sync.get(1)??emptyCloud()
        await db.sync.put({...latest,version:Math.max(latest.version,data),lastSync:Date.now(),retryAt:0,failures:0})
      })
    }
    if(await db.outbox.count()){await report(db,'waiting');schedule(300);return}
    const local=await readJournal()
    const remote=await snapshot(client)
    if(remote.version===0){
      await db.transaction('rw',db.outbox,db.journals,async()=>{
        if(await db.outbox.count())return
        const current=await db.journals.get(1)
        if(current)await db.outbox.add({id:crypto.randomUUID(),base:0,changes:encodeJournal(current)})
      })
      schedule(100)
    }else if(await apply(db,remote,local.revision)){refresh();return}
    await report(db,await db.outbox.count()?'waiting':'synced')
    if(await db.outbox.count())schedule(100)
  }catch(error){
    const failure=error as {message?:string;code?:string;status?:number}
    const conflict=failure.message==='journal_conflict'
    const expired=failure.message==='session-expired'||failure.code==='PGRST301'||failure.code==='PGRST303'||failure.status===401
    const old=await db.sync.get(1)??emptyCloud()
    const failures=old.failures+1
    const delay=Math.min(300000,1000*2**Math.min(9,failures))
    await db.sync.put({...old,conflict,failures,retryAt:Date.now()+delay})
    await report(db,conflict?'conflict':expired?'expired':navigator.onLine?'error':'offline')
    if(!conflict && !expired)schedule(delay)
  }
}
function schedule(delay:number){clearTimeout(retryTimer);retryTimer=setTimeout(()=>{void syncNow(false)},delay)}
export function syncNow(manual=true){
  return inFlight??=synchronize(manual).finally(()=>{inFlight=undefined})
}
export function startCloud(onaccountchange:()=>void){
  const client=cloudClient()
  if(!client)return ()=>{}
  refresh=onaccountchange
  let stopped=false
  const onAuth=(session:AuthSession|null)=>{
    void openJournal().then(db=>{
      if(stopped)return
      if((session?.user.id??(!navigator.onLine?offlineOwner():null)??'guest')!==db.owner){lockAccount();location.reload();return}
      email=session?.user.email??''
      if(session)schedule(20)
    })
  }
  const subscription=client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>onAuth(session),0)}).data.subscription
  const onSaved=()=>{void openJournal().then(db=>{if(db.owner!=='guest')void report(db,navigator.onLine?'waiting':'offline')});schedule(450)}
  const onVisible=()=>{if(!document.hidden)void syncNow()}
  const online=()=>{void syncNow()}
  const offline=()=>{void openJournal().then(db=>{if(db.owner!=='guest')void report(db,'offline')})}
  window.addEventListener('journal-saved',onSaved);window.addEventListener('online',online);window.addEventListener('offline',offline)
  document.addEventListener('visibilitychange',onVisible)
  void syncNow(false)
  return ()=>{stopped=true;subscription.unsubscribe();clearTimeout(retryTimer);window.removeEventListener('journal-saved',onSaved);window.removeEventListener('online',online);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',onVisible)}
}
// The caller chooses a version explicitly and downloads the local journal first.
export async function resolveConflict(prefer:'local'|'cloud',expectedRevision:number){
  await inFlight
  const db=await openJournal()
  const remote=await snapshot(await authFor(db))
  if(!remote.version)throw new Error('cloud-empty')
  if(prefer==='cloud'){
    if(!await apply(db,remote,expectedRevision,true))throw new Error('journal-changed')
    refresh();return
  }
  await db.transaction('rw',db.journals,db.outbox,db.sync,async()=>{
    const local=await db.journals.get(1)
    if(!local||local.revision!==expectedRevision)throw new Error('journal-changed')
    await db.outbox.clear()
    const diff=changes(remote.rows,encodeJournal(local))
    if(diff.length)await db.outbox.add({id:crypto.randomUUID(),base:remote.version,changes:diff})
    await db.sync.put({...emptyCloud(),version:remote.version})
  })
  await syncNow()
}
