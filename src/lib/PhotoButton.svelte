<script lang="ts">
 import {Camera} from '@lucide/svelte';
 import {addPhoto} from './photos';
 import type {ProgressPhoto} from './repository';
 import type {Lang} from './catalog';
 let {lang,session,label,onadd}:{lang:Lang;session?:string;label?:string;onadd:(p:ProgressPhoto)=>void}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let busy=$state(false),msg=$state('');
 async function pick(file?:File){
  if(!file)return;busy=true;msg='';
  try{onadd(await addPhoto(file,session));msg=t('Фото збережено','Photo saved')}
  catch{msg=t('Не вдалося прочитати фото. Спробуйте інший файл.','Could not read the photo. Try another file.')}
  finally{busy=false}
 }
</script>
<label class="photobtn" aria-busy={busy}><Camera size={17}/>{busy?t('Обробка…','Processing…'):label??t('Додати фото','Add photo')}
 <input type="file" accept="image/*" disabled={busy} onchange={e=>{void pick(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label>
{#if msg}<p class="photomsg" role="status">{msg}</p>{/if}
<style>
 .photobtn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 14px;border:1px solid var(--border);border-radius:10px;background:var(--surface);color:var(--text);font-weight:600;font-size:.9rem;cursor:pointer}
 .photobtn:focus-within{outline:2px solid var(--text);outline-offset:2px}
 .photobtn input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
 .photomsg{margin:6px 0 0;font-size:.85rem;color:var(--muted)}
</style>
