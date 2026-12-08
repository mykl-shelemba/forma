<script lang="ts">
import {athleteSchema,type Athlete} from './repository';
import type {Lang} from './catalog';
import {UserRound, Save} from '@lucide/svelte';
let {athlete,lang,onsave}:{athlete:Athlete;lang:Lang;onsave:(a:Athlete)=>void}=$props();
let draft=$derived<Athlete>({...athlete});let msg=$state('');const t=(u:string,e:string)=>lang==='uk'?u:e;
const fields:[keyof Athlete,string,string][]=[['name','Ім’я','Name'],['age','Вік','Age'],['height','Зріст · см','Height · cm'],['weight','Маса · кг','Body weight · kg'],['fat','Оцінка жиру · %','Estimated body fat · %'],['neck','Шия · см','Neck · cm'],['waist','Талія · см','Waist · cm'],['arm','Плече · см','Arm · cm'],['experience','Досвід · років','Training years'],['frequency','Тренувань на тиждень','Sessions per week'],['approach','Підхід','Approach'],['goal','Основна мета','Primary goal'],['secondary','Додаткова мета','Secondary goal'],['target','Цільова маса · кг','Target weight · kg'],['bench','Жим · кг × повтори','Bench · kg × reps'],['deadlift','Тяга · кг × повтори','Deadlift · kg × reps'],['curl','EZ-згинання · кг × повтори','EZ curl · kg × reps'],['squat','Присідання · орієнтовно, кг','Squat · estimated kg'],['limitation','Фізичні обмеження','Physical limitations']];
function save(){const parsed=athleteSchema.safeParse(draft);if(!parsed.success){msg=t('Перевірте значення полів.','Check your field values.');return}onsave(parsed.data);msg=t('Профіль збережено','Profile saved')}
</script>
<h1>{t('Профіль','Profile')}</h1>
<form class="panel profile" onsubmit={e=>{e.preventDefault();save()}}>
<h2><UserRound size={20}/>{t('Профіль атлета','Athlete profile')}</h2>
<div class="fieldgrid">{#each fields as [key,uk,en]}<label>{t(uk,en)}<input required={typeof draft[key]==='number'||key==='name'} type={typeof athlete[key]==='number'?'number':'text'} step="any" value={draft[key]} oninput={e=>{Object.assign(draft,{[key]:typeof athlete[key]==='number'?e.currentTarget.valueAsNumber:e.currentTarget.value});msg=''}}/></label>{/each}</div>
<button class="primary"><Save size={17}/>{t('Зберегти зміни','Save changes')}</button> <span role="status">{msg}</span></form>
<style>.profile{padding:24px}.profile h2{display:flex;align-items:center;gap:12px}.fieldgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:18px;margin:24px 0}.fieldgrid label{display:grid;gap:5px;font-size:.88rem;color:var(--muted)}input{width:100%}</style>
