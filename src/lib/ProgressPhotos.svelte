<script lang="ts">
 import {CloudDownload,Cloud,Trash2} from '@lucide/svelte';
 import PhotoButton from './PhotoButton.svelte';
 import EditorDialog from './EditorDialog.svelte';
 import {localPhoto,removeLocalPhoto,downloadPhoto,deletePhoto} from './photos';
 import type {Journal,ProgressPhoto} from './repository';
 import type {Lang} from './catalog';
 let {journal,lang,onchange}:{journal:Journal;lang:Lang;onchange:(j:Partial<Journal>)=>void}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let photos=$derived((journal.photos??[]).toSorted((a,b)=>b.time-a.time));
 let thumbs=$state<Record<number,string|null>>({}),version=$state(0),msg=$state('');
 let viewing=$state<ProgressPhoto|null>(null),full=$state('');
 const day=(p:ProgressPhoto)=>p.session?journal.history.find(s=>s.id===p.session)?.dayName:undefined;
 const date=(p:ProgressPhoto)=>new Date(p.time).toLocaleDateString(lang,{day:'numeric',month:'short',year:'numeric'});
 $effect(()=>{
  const times=photos.map(p=>p.time);void version;let cancelled=false;const made:string[]=[];
  (async()=>{const next:Record<number,string|null>={};
   for(const time of times){const f=await localPhoto(time);if(cancelled)return;if(f){const url=URL.createObjectURL(f.thumb);made.push(url);next[time]=url}else next[time]=null}
   thumbs=next})();
  return()=>{cancelled=true;made.forEach(u=>URL.revokeObjectURL(u))};
 });
 $effect(()=>{
  const p=viewing;if(!p)return;let url='',cancelled=false;
  void localPhoto(p.time).then(f=>{if(f&&!cancelled){url=URL.createObjectURL(f.full);full=url}});
  return()=>{cancelled=true;if(url)URL.revokeObjectURL(url);full=''};
 });
 async function fetchOne(p:ProgressPhoto){msg='';try{await downloadPhoto(p.time,p.storagePath!);version++}catch{msg=t('Не вдалося завантажити фото. Перевірте з’єднання та вхід.','Could not download the photo. Check your connection and sign-in.')}}
 async function remove(p:ProgressPhoto){
  if(!confirm(p.storagePath?t('Видалити фото з цього пристрою та з хмари?','Delete this photo from this device and the cloud?'):t('Видалити фото?','Delete photo?')))return;msg='';
  if(p.storagePath){try{await deletePhoto(p.storagePath)}catch{msg=t('Хмарну копію не видалено: потрібні інтернет і вхід. Спробуйте ще раз.','The cloud copy was not deleted: you need a connection and sign-in. Try again.');return}}
  await removeLocalPhoto(p.time);viewing=null;onchange({photos:(journal.photos??[]).filter(x=>x.time!==p.time)});
 }
</script>
<section class="panel analytics photos" aria-labelledby="photos-title">
 <header><h2 id="photos-title">{t('Фото прогресу','Progress photos')}</h2><PhotoButton {lang} onadd={p=>onchange({photos:[...(journal.photos??[]),p]})}/></header>
 {#if !photos.length}<p class="muted">{t('Ще немає фото. Додайте фото тут або після тренування — однакове світло й поза полегшують порівняння.','No photos yet. Add one here or after a workout — the same light and pose make comparisons easier.')}</p>
 {:else}<ul class="grid">{#each photos as p (p.time)}<li>
  {#if thumbs[p.time]}<button class="tile" onclick={()=>viewing=p} aria-label={t('Відкрити фото від','Open photo from')+' '+date(p)}><img src={thumbs[p.time]} alt="" loading="lazy"/></button>
  {:else if thumbs[p.time]===null&&p.storagePath}<button class="tile empty" onclick={()=>fetchOne(p)}><CloudDownload size={20}/>{t('Завантажити','Download')}</button>
  {:else}<div class="tile empty">{thumbs[p.time]===null?t('Немає на цьому пристрої','Not on this device'):''}</div>{/if}
  <span class="cap">{date(p)}{#if p.storagePath} <Cloud size={12} aria-label={t('у хмарі','in cloud')}/>{/if}{#if day(p)}<small>{day(p)}</small>{/if}</span></li>{/each}</ul>{/if}
 {#if msg}<p role="alert">{msg}</p>{/if}
</section>
{#if viewing}{@const p=viewing}<EditorDialog title={date(p)} closeLabel={t('Закрити','Close')} onclose={()=>viewing=null}>
 <div class="viewer">{#if full}<img src={full} alt={t('Фото прогресу','Progress photo')+' '+date(p)}/>{:else}<p class="muted">…</p>{/if}
  {#if day(p)}<p class="muted">{t('Після тренування','After workout')}: {day(p)}</p>{/if}
  <button class="plain del" onclick={()=>remove(p)}><Trash2 size={16}/>{t('Видалити фото','Delete photo')}</button></div>
</EditorDialog>{/if}
<style>
 .photos header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
 .muted{color:var(--muted);font-size:.9rem}
 .grid{list-style:none;padding:0;margin:12px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
 .grid li{display:grid;gap:4px;min-width:0}
 .tile{aspect-ratio:3/4;width:100%;padding:0;border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--bg);cursor:pointer;color:var(--muted);font:inherit;font-size:.8rem}
 .tile img{width:100%;height:100%;object-fit:cover;display:block}
 .tile.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:6px}
 .cap{font-size:.78rem;color:var(--muted);display:flex;flex-wrap:wrap;align-items:center;gap:4px}.cap small{flex-basis:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .viewer{display:grid;gap:12px}.viewer img{width:100%;max-height:75vh;object-fit:contain;border-radius:10px;background:var(--bg)}
 .del{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;color:#dc2626}
</style>
