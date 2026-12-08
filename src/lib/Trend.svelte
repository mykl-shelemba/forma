<script lang="ts">
import {Chart,LineController,LineElement,PointElement,CategoryScale,LinearScale,Tooltip,Filler} from 'chart.js';
Chart.register(LineController,LineElement,PointElement,CategoryScale,LinearScale,Tooltip,Filler);
let {points,title,unit,lang}:{points:{time:number;value:number}[];title:string;unit:string;lang:string}=$props();
let canvas=$state<HTMLCanvasElement>();
$effect(()=>{if(!canvas||!points.length)return;
 const chart=new Chart(canvas,{type:'line',data:{labels:points.map(p=>new Date(p.time).toLocaleDateString(lang,{day:'numeric',month:'short'})),datasets:[{label:title+' ('+unit+')',data:points.map(p=>Math.round(p.value*10)/10),borderColor:'#de4636',pointBackgroundColor:'#de4636',backgroundColor:'rgba(222,70,54,.07)',fill:true,tension:.12,borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,animation:false,scales:{x:{grid:{display:false}},y:{ticks:{maxTicksLimit:5}}}}});
 return()=>chart.destroy()});
</script>
{#if points.length}<div class="chart"><canvas bind:this={canvas} aria-label={title+': '+points.map(p=>p.value.toFixed(1)+' '+unit).join(', ')}></canvas></div>{:else}<p class="empty">{lang==='uk'?'Дані з’являться після першого запису за цей період.':'Your first entry in this period will appear here.'}</p>{/if}
<style>.chart{position:relative;height:180px;margin:12px 0}.empty{padding:25px 0;color:var(--muted);font-size:.92rem}</style>
