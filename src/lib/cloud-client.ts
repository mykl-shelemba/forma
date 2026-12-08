import {createClient,type SupabaseClient} from '@supabase/supabase-js'
const env=import.meta.env
const url=env.PUBLIC_SUPABASE_URL
const key=env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.PUBLIC_SUPABASE_ANON_KEY
export const cloudConfigured=Boolean(url && key)
export const googleEnabled=env.PUBLIC_SUPABASE_GOOGLE_ENABLED==='true'
// UI only. Enforce by disabling sign-ups in Supabase Auth settings.
export const signupEnabled=env.PUBLIC_SUPABASE_ALLOW_SIGNUP!=='false'
const storageKey='forma-session-'+(url?new URL(url).hostname:'local')
export function offlineOwner(){
  if(!cloudConfigured || typeof localStorage==='undefined')return null
  try{
    const id=JSON.parse(localStorage.getItem(storageKey)??'null')?.user?.id
    return typeof id==='string' && /^[a-f0-9-]{36}$/i.test(id)?id:null
  }catch{return null}
}
let client:SupabaseClient|undefined
export function cloudClient(){
  if(!url||!key||typeof window==='undefined')return null
  return client??=createClient(url,key,{auth:{storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'}})
}
// Freeze the authorization for each sync pass. An account switch in another
// tab cannot relabel a pending request with the incoming account's token.
export function authorizedClient(token:string){
  if(!url||!key)throw new Error('cloud-unconfigured')
  return createClient(url,key,{accessToken:async()=>token})
}
