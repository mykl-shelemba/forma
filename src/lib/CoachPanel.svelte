<script lang="ts">
 import {Lightbulb,X,TriangleAlert,TrendingUp,Info} from '@lucide/svelte';
 import {evidence} from './evidence';
 import type {CoachMessage} from './coach';
 import type {Lang} from './catalog';
 import type {Snippet} from 'svelte';
 let {messages,lang,ondismiss,limit=6,children}:{messages:CoachMessage[];lang:Lang;ondismiss:(id:string)=>void;limit?:number;children?:Snippet}=$props();
 const t=(uk:string,en:string)=>lang==='uk'?uk:en;
 let all=$state(false);
 const order={warn:0,good:1,info:2};
 let shown=$derived(messages.toSorted((a,b)=>order[a.severity]-order[b.severity]).slice(0,all?undefined:limit));
</script>
<section class="panel coach" aria-label={t('Порада тренера','Coach notes')}>
 <header class="card-title"><span class="miniicon"><Lightbulb/></span><h2>{t('Порада тренера','Coach notes')}</h2></header>
 {#if !messages.length}<p class="muted">{t('Немає нових порад. Тримайтеся плану й записуйте фактичний RIR.','No new advice. Stay on plan and log your actual RIR.')}</p>{/if}
 <ul>{#each shown as m (m.id)}<li data-severity={m.severity}>
  <span class="sev" aria-hidden="true">{#if m.severity==='warn'}<TriangleAlert size={16}/>{:else if m.severity==='good'}<TrendingUp size={16}/>{:else}<Info size={16}/>{/if}</span>
  <div><p><span class="sr">{m.severity==='warn'?t('Увага: ','Warning: '):m.severity==='good'?t('Прогрес: ','Progress: '):''}</span>{m.text[lang]}</p>
   {#if m.evidence.length}<details><summary>{t('Чому?','Why?')}</summary>{#each m.evidence as id}{@const e=evidence[id]}{#if e}<p class="why">{e.finding[lang]} <cite>{e.citation}</cite></p>{/if}{/each}</details>{/if}</div>
  <button class="dismiss" aria-label={t('Приховати пораду','Dismiss advice')} onclick={()=>ondismiss(m.id)}><X size={16}/></button></li>{/each}</ul>
 {#if messages.length>limit}<button class="plain" onclick={()=>all=!all}>{all?t('Згорнути','Show less'):t('Усі поради','All advice')+' ('+messages.length+')'}</button>{/if}
 {@render children?.()}
</section>
<style>
 .coach{padding:clamp(16px,2.5vw,22px)}.coach .card-title{margin-bottom:12px}
 .coach ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
 .coach li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:start;padding:10px;border-radius:10px;background:var(--bg);border-left:3px solid var(--border)}
 .coach li[data-severity='warn']{border-left-color:#dc2626}.coach li[data-severity='good']{border-left-color:#16a34a}
 .coach li p{margin:0;font-size:.9rem;line-height:1.4}.sev{padding-top:2px;color:var(--muted)}
 li[data-severity='warn'] .sev{color:#dc2626}li[data-severity='good'] .sev{color:#16a34a}
 .dismiss{min-width:40px;min-height:40px;display:grid;place-items:center;border:0;background:transparent;color:var(--muted);cursor:pointer;border-radius:8px;margin:-8px -6px 0 0}
 details summary{cursor:pointer;font-size:.82rem;color:var(--muted);margin-top:6px;min-height:28px}
 .why{font-size:.82rem!important;color:var(--muted);margin-top:4px!important}cite{display:block;font-style:normal;opacity:.8;font-size:.76rem}
 .muted{color:var(--muted)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
 .coach>.plain{margin-top:10px}
</style>
