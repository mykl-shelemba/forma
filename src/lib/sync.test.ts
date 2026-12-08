import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest'
import {changes,decodeJournal,encodeJournal} from './sync-records'
import {scenes} from './poses'
import {exercises} from './catalog'
import {startSession} from './training'

const api=vi.hoisted(()=>({owner:null as string|null,rpc:vi.fn()}))
vi.mock('./cloud-client',()=>({
  offlineOwner:()=>api.owner,
  cloudClient:()=>api.owner?{auth:{getSession:async()=>({data:{session:{user:{id:api.owner,email:'fixture@example.invalid'},access_token:'local-test'}}})}}:null,
  authorizedClient:()=>({rpc:api.rpc})
}))
beforeEach(()=>{vi.resetModules();api.owner=null;api.rpc.mockReset();vi.stubGlobal('navigator',{onLine:true})})
afterEach(async()=>{
  const {openJournal}=await import('./repository')
  const store=await openJournal();await store.delete()
  vi.unstubAllGlobals()
})
describe('offline journal',()=>{
  it('upgrades a version 1 database and keeps its records intact',async()=>{
    const {initialJournal,readJournal,openJournal}=await import('./repository')
    const old=new Dexie('forma-training-log')
    old.version(1).stores({journals:'id'})
    const journal={...initialJournal(),revision:17,lang:'en',id:1}
    await old.table('journals').put(journal);old.close()
    expect(await readJournal()).toMatchObject(journal)
    expect((await openJournal()).verno).toBe(3)
  })
  it('writes journal and outbox atomically and rejects stale writes',async()=>{
    api.owner=crypto.randomUUID()
    const {readJournal,writeJournal,openJournal}=await import('./repository')
    const original=await readJournal()
    const update={...original,revision:1,dark:true}
    await writeJournal(update)
    await expect(writeJournal(update)).rejects.toThrow('conflict')
    const db=await openJournal()
    expect((await db.outbox.toArray()).map(x=>x.base)).toEqual([0])
    expect((await db.journals.get(1))?.dark).toBe(true)
  })
  it('preserves active sets and ordering in cloud projections; photos stay local',async()=>{
    const {initialJournal}=await import('./repository')
    const journal=initialJournal()
    journal.active=startSession(journal.programs[0].days[0])
    journal.measurements=[{time:100,weight:0,waist:0,neck:0,fat:0,arm:0,photo:'data:image/png;base64,AAAA'}]
    const rows=encodeJournal(journal)
    expect(JSON.stringify(rows)).not.toContain('base64')
    const restored=decodeJournal(rows,0)
    expect(restored.active).toEqual(journal.active)
    expect(restored.programs).toEqual(journal.programs)
    const next=encodeJournal({...journal,measurements:[]})
    expect(changes(rows,next)).toEqual([expect.objectContaining({table:'body_measurements',data:null})])
  })
  it('retains offline writes and replays the same mutation after a lost response',async()=>{
    api.owner=crypto.randomUUID()
    const {readJournal,writeJournal,openJournal}=await import('./repository')
    const {syncNow}=await import('./cloud')
    const original=await readJournal()
    await writeJournal({...original,revision:1,dark:true})
    const db=await openJournal(),queued=await db.outbox.toArray()
    let attempts=0
    api.rpc.mockImplementation(async(name,args)=>{
      if(name==='apply_journal_mutation'){
        expect(args.mutation_id).toBe(queued[0].id);attempts++
        return attempts===1?{error:{message:'lost response'}}:{data:1}
      }
      return {data:{version:1,schema_version:1,rows:queued[0].changes}}
    })
    await syncNow()
    expect(await db.outbox.count()).toBe(1)
    await syncNow()
    expect(attempts).toBe(2)
    expect(await db.outbox.count()).toBe(0)
    expect((await db.sync.get(1))?.version).toBe(1)
  })
  it('keeps unsynced session data on a revision conflict',async()=>{
    api.owner=crypto.randomUUID()
    const {readJournal,writeJournal,openJournal}=await import('./repository')
    const {syncNow}=await import('./cloud')
    const original=await readJournal(),active=startSession(original.programs[0].days[0])
    await writeJournal({...original,revision:1,active})
    api.rpc.mockResolvedValue({error:{message:'journal_conflict'}})
    await syncNow()
    const db=await openJournal()
    expect((await db.sync.get(1))?.conflict).toBe(true)
    expect(await db.outbox.count()).toBe(1)
    expect((await readJournal()).active?.id).toBe(active.id)
  })
  it('recovers a synced journal into an empty account store',async()=>{
    api.owner=crypto.randomUUID()
    const {readJournal,initialJournal}=await import('./repository')
    const {syncNow}=await import('./cloud')
    const remote=initialJournal();remote.dark=true;remote.active=startSession(remote.programs[0].days[0])
    await readJournal()
    api.rpc.mockResolvedValue({data:{version:27,schema_version:1,rows:encodeJournal(remote)}})
    await syncNow()
    expect((await readJournal()).active?.id).toBe(remote.active.id)
    expect((await readJournal()).dark).toBe(true)
  })
  it('provides paired poses and valid alternatives for every catalog entry',()=>{
    for(const exercise of exercises){
      expect(scenes[exercise.id].poses).toHaveLength(2)
      expect(scenes[exercise.id].poses[0]).not.toEqual(scenes[exercise.id].poses[1])
      for(const id of exercise.alternatives)expect(exercises.some(e=>e.id===id)).toBe(true)
    }
  })
})
