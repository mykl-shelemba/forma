<script lang="ts">
  import {onMount} from 'svelte'
  import {Cloud,RefreshCw,LogOut} from '@lucide/svelte'
  import {cloudClient,cloudConfigured,googleEnabled,signupEnabled} from './cloud-client'
  import {cloudStatus,syncNow,resolveConflict} from './cloud'
  import {readJournal,lockAccount} from './repository'
  import type {Lang} from './catalog'
  let {lang,photos,onphotos}:{lang:Lang;onaccountchange?:()=>void;photos?:{enabled:boolean;pending:number;used:number|null;error:string};onphotos?:(enabled:boolean)=>void}=$props()
  const mb=(n:number)=>(n/1024/1024).toFixed(1)
  let address=$state(''),password=$state(''),member=$state(''),busy=$state(false),message=$state(''),register=$state(false),resolution=$state<'cloud'|'local'|null>(null)
  const t=(uk:string,en:string)=>lang==='uk'?uk:en
  const states={
    local:['Локально','Local only'],waiting:['Очікує на синхронізацію','Waiting to sync'],working:['Синхронізація','Syncing'],synced:['Синхронізовано','Synced'],offline:['Без мережі','Offline'],expired:['Увійдіть знову для синхронізації','Sign in again to sync'],conflict:['Зміни на двох пристроях','Changes on two devices'],error:['Помилка синхронізації. Заплановано повтор.','Sync failed. A retry is scheduled.']
  } as const
  onMount(()=>{void cloudClient()?.auth.getSession().then(result=>{member=result.data.session?.user.email??''})})
  async function action(run:()=>Promise<void>){
    busy=true;message=''
    try{await run()}catch(error){message=error instanceof Error?error.message:t('Не вдалося виконати дію.','The action could not be completed.')}finally{busy=false}
  }
  async function submit(){
    const api=cloudClient()!.auth
    const {data,error}=register?await api.signUp({email:address,password}):await api.signInWithPassword({email:address,password})
    if(error)throw error
    password=''
    if(data.session){lockAccount();location.reload()}else message=t('Перевірте пошту для підтвердження.','Check your email to confirm the account.')
  }
  async function logout(){
    const {error}=await cloudClient()!.auth.signOut({scope:'local'})
    if(error)throw error
    lockAccount();location.reload()
  }
  async function choose(version:'cloud'|'local'){
    const journal=await readJournal()
    const archive=URL.createObjectURL(new Blob([JSON.stringify({format:'forma-backup',version:1,journal},null,2)],{type:'application/json'}))
    const link=document.createElement('a');link.href=archive;link.download='forma-conflict-local.json';link.click();setTimeout(()=>URL.revokeObjectURL(archive),3000)
    await resolveConflict(version,journal.revision);resolution=null
  }
</script>
<section class="panel account">
  <h2><Cloud size={21}/>{t('Хмарна синхронізація','Cloud sync')}</h2>
  {#if !cloudConfigured}
    <p>{t('Журнал зберігається на цьому пристрої. Для перенесення даних скористайтеся резервною копією.','Your journal is stored on this device. Use a backup to transfer it to another device.')}</p>
  {:else if member}
    <p>{member}</p><p role="status">{states[$cloudStatus.status][lang==='uk'?0:1]} · {t('У черзі','Pending')} {$cloudStatus.pending}</p>
    {#if $cloudStatus.lastSync}<p>{t('Остання синхронізація','Last synced')} {new Date($cloudStatus.lastSync).toLocaleString(lang)}</p>{/if}
    <div class="actions">
      <button disabled={busy} onclick={()=>action(()=>syncNow())}><RefreshCw size={17}/>{t('Синхронізувати','Sync now')}</button>
      <button disabled={busy} onclick={()=>action(logout)}><LogOut size={17}/>{t('Вийти','Sign out')}</button>
    </div>
    {#if $cloudStatus.pending}<p>{t('Ненадіслані зміни залишаться на цьому пристрої до наступного входу в цей обліковий запис.','Pending changes stay on this device until you sign back in to this account.')}</p>{/if}
    {#if $cloudStatus.status==='conflict'}
      <p>{t('Локальна та хмарна версії змінилися. Оберіть журнал, який потрібно залишити. Локальну копію буде завантажено перед заміною.','The local and cloud versions have both changed. Choose the journal to keep. Your local copy will download before replacement.')}</p>
      {#if resolution}
        <p>{resolution==='local'?t('Замінити хмарний журнал журналом з цього пристрою?','Replace the cloud journal with this device’s journal?'):t('Замінити локальний журнал хмарною версією?','Replace this device’s journal with the cloud version?')}</p>
        <div class="actions"><button disabled={busy} onclick={()=>action(()=>choose(resolution!))}>{t('Підтвердити','Confirm replacement')}</button><button onclick={()=>resolution=null}>{t('Скасувати','Cancel')}</button></div>
      {:else}
        <div class="actions"><button onclick={()=>resolution='local'}>{t('Залишити локальний','Keep device version')}</button><button onclick={()=>resolution='cloud'}>{t('Залишити хмарний','Keep cloud version')}</button></div>
      {/if}
    {/if}
    {#if photos&&onphotos}<div class="photos"><label class="inline"><input type="checkbox" checked={photos.enabled} onchange={e=>onphotos(e.currentTarget.checked)}/>{t('Резервувати фото прогресу в хмарі (приватно)','Back up progress photos to the cloud (private)')}</label>
     <p>{t('Фото стискаються до ≤1 МБ і доступні лише вашому обліковому запису. Безкоштовний план Supabase — 1 ГБ; завантаження зупиняються на 900 МБ.','Photos are compressed to ≤1 MB and visible only to your account. The Supabase free plan has 1 GB; uploads stop at 900 MB.')}</p>
     {#if photos.enabled}<p role="status">{t('Використано','Used')} {photos.used===null?'—':mb(photos.used)} {t('МБ з 1024','MB of 1024')}{photos.pending?' · '+t('Очікують завантаження','Waiting to upload')+': '+photos.pending:''}</p>{/if}
     {#if photos.error}<p role="alert">{photos.error}</p>{/if}</div>{/if}
  {:else}
    <p>{t('Увійдіть, щоб синхронізувати журнал між пристроями. Гостьовий журнал зберігається окремо. Перенести його можна через резервну копію.','Sign in to sync your journal across devices. The guest journal stays separate. You can transfer it with a backup.')}</p>
    <form onsubmit={e=>{e.preventDefault();void action(submit)}}>
      <label>{t('Електронна пошта','Email')}<input bind:value={address} required autocomplete="email" type="email"/></label>
      <label>{t('Пароль','Password')}<input bind:value={password} required minlength={register?6:1} type="password" autocomplete={register?'new-password':'current-password'}/></label>
      <div class="actions"><button class="primary" disabled={busy}>{register?t('Зареєструватися','Register'):t('Увійти','Sign in')}</button>{#if signupEnabled}<button type="button" disabled={busy} onclick={()=>{register=!register;message=''}}>{register?t('Маю обліковий запис','I have an account'):t('Створити обліковий запис','Create account')}</button>{/if}</div>
    </form>
    {#if googleEnabled}<button disabled={busy} onclick={()=>action(async()=>{const {error}=await cloudClient()!.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)throw error})}>{t('Увійти через Google','Continue with Google')}</button>{/if}
  {/if}
  {#if message}<p role="status">{message}</p>{/if}
</section>
<style>
  .account{padding:24px;margin-top:18px}.account h2,.actions,.actions button{display:flex;align-items:center;gap:10px}.actions{flex-wrap:wrap}
  p{color:var(--muted);margin:12px 0}.account form{display:grid;gap:14px;max-width:28rem}.account label{display:grid;gap:6px}
  .account button{min-height:44px;padding:8px 14px;border:1px solid var(--line,#8886);border-radius:8px}.account :is(p,label){overflow-wrap:anywhere}
.photos{border-top:1px solid var(--border);margin-top:14px;padding-top:12px}.photos .inline{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:600}.photos p{font-size:.85rem;color:var(--muted)}</style>
