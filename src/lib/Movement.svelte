<script lang="ts">
  import type { Exercise, Lang } from './catalog'
  import { scenes,type Point } from './poses'
  let {exercise,lang='uk',captions=true}:{exercise:Exercise;lang?:Lang;captions?:boolean}=$props()
  const key=$derived(exercise.illustrationId ?? exercise.id)
  const scene=$derived(scenes[key])
  const base='var(--movement-body,#cdd0d3)'
  const edge='var(--movement-outline,#60666b)'
  function color(...groups:string[]) {
    if(groups.some(g=>exercise.primary.includes(g)))return '#DC2626'
    if(groups.some(g=>exercise.secondary.includes(g)))return '#FCA5A5'
    return 'var(--movement-muscle,#a4a9ae)'
  }
  function angle(a:Point,b:Point){return Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI-90}
  function length(a:Point,b:Point){return Math.hypot(b[1]-a[1],b[0]-a[0])}
  const text=(uk:string,en:string)=>lang==='uk'?uk:en
</script>
{#snippet segment(a:Point,b:Point,width:number,front:string,back:string)}
  {@const l=length(a,b)}
  <g transform={'translate('+a+') rotate('+angle(a,b)+')'}>
    <path d={'M0 -2 Q'+width+' -2 '+width+' '+l*.35+' Q'+width*.8+' '+l*.78+' 2 '+l+' Q0 '+(l+2)+' -2 '+l+' Q-'+width*.75+' '+l*.72+' -'+width+' '+l*.38+' Q-'+width+' 0 0 -2Z'} fill={base} stroke={edge} stroke-width=".8"/>
    <path d={'M1 1Q'+(width+1)+' '+l*.28+' 1 '+(l-2)+'Q-1 '+l*.58+' 1 1Z'} fill={front}/>
    <path d={'M-1 1Q-'+(width+1)+' '+l*.29+' -1 '+(l-3)+'Q1 '+l*.42+' -1 1Z'} fill={back}/>
  </g>
{/snippet}
{#snippet dumbbell(p:Point)}
  <g transform={'translate('+p+') rotate(-12)'} fill="#51575b" stroke="#394045" stroke-width=".7">
    <rect x="-7" y="-1.2" width="14" height="2.4" rx="1"/><rect x="-8" y="-4" width="4.3" height="8" rx="1.6"/><rect x="4" y="-4" width="4.3" height="8" rx="1.6"/>
  </g>
{/snippet}
{#snippet plate(p:Point)}
  <g transform={'translate('+p+') rotate(-13)'} stroke="#353a3e" stroke-width=".9">
    <path d="M-12 0H13" stroke-width="2.3"/><ellipse cx="-5" rx="5.3" ry="9.5" fill="#82898d"/><ellipse cx="5" rx="6" ry="10" fill="#555d62"/><ellipse cx="6" rx="4" ry="7.5" fill="none" stroke="#90969c"/><ellipse cx="6" rx="1.4" ry="2.1" fill="#d9dcde"/>
  </g>
{/snippet}
{#if scene}
<svg class="movement" viewBox="0 0 312 153" role="img" aria-label={exercise.name[lang]+' — '+text('початок і завершення','start and finish')}>
  <title>{exercise.name[lang]}</title>
  {#each scene.poses as pose,i}
    {@const [sh,h,k,a,e,w]=pose}
    {@const front=scene.front}
    {@const center=68}
    {@const l=length(sh,h)}
    {@const mirrored=(p:Point):Point=>[2*center-p[0],p[1]]}
    <g transform={'translate('+(i*157+3)+' 0)'}>
      <path d="M9 130H136" stroke="currentColor" opacity=".19" stroke-width=".65"/>
      {#if scene.frame}<path d={scene.frame} fill="none" stroke="#555c62" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>{/if}
      {#if scene.anchor}
        <path d={'M'+scene.anchor+'L'+w} stroke="#747b80" fill="none" stroke-width="1.4"/>
        <circle cx={scene.anchor[0]} cy={scene.anchor[1]} r="2.3" fill="#41474d"/>
        {#if key==='fly'}<path d={'M11 44L'+mirrored(w)} stroke="#747b80" fill="none" stroke-width="1.4"/>{/if}
      {/if}
      {#if scene.kit==='sled'}
        <path d={'M'+(a[0]-4)+' '+(a[1]-8)+'l12 15'} stroke="#444d52" stroke-width="4" stroke-linecap="round"/>
      {/if}
      {#if front}
        {@render segment(mirrored(h),mirrored(k),5.4,color('quadriceps'),color('hamstrings'))}
        {@render segment(mirrored(k),mirrored(a),3.7,base,color('calves'))}
      {:else}
        <path d={'M'+(h[0]-2)+' '+h[1]+'L'+(k[0]-5)+' '+k[1]+'L'+(a[0]-4)+' '+a[1]+'l6 1'} fill="none" stroke="#969da2" stroke-width="5.7" stroke-linecap="round" stroke-linejoin="round"/>
      {/if}
      {@render segment(h,k,5.6,color('quadriceps'),color('hamstrings','adductors'))}
      {@render segment(k,a,3.8,base,color('calves'))}
      <path d={'M'+(a[0]-1.5)+' '+(a[1]-1.3)+'q3 0 6 1.5l4 2q1 2 -1 2h-10z'} fill="#697076" stroke={edge} stroke-width=".7"/>
      {#if front}<path d={'M'+(mirrored(a)[0]+2)+' '+a[1]+'l-7 3h7z'} stroke={edge} fill="#697076"/>{/if}
      <g transform={'translate('+(front?center:sh[0])+' '+sh[1]+') rotate('+(front?0:angle(sh,h))+')'}>
        <path d="M-3 -4L-3 -10L3 -10L4 -3Z" fill={base} stroke={edge} stroke-width=".7"/>
        {#if front}
          <path d="M-5 -16Q-5 -23 0 -23Q6 -23 6 -16L5 -12L2 -8H-2L-5 -12Z" fill={base} stroke={edge} stroke-width=".9"/>
          <path d={'M0 -5L8 -3Q14 -1 11 8L7 '+l*.58+'L7 '+l+'Q0 '+(l+6)+' -7 '+l+'L-7 '+l*.58+'L-11 8Q-14 -1 -8 -3Z'} fill={base} stroke={edge} stroke-width="1"/>
          {#each [-1,1] as flip}
            <g transform={'scale('+flip+' 1)'}>
              <path d="M1 0Q5 -3 10 0L9 6Q6 10 1 8Z" fill={color('chestUpper','chestMiddle','chestLower')}/>
              <path d="M1 10L6 10L5 19L1 24Z" fill={color('abs')}/>
              <path d="M8 9L10 7L7 22L5 24Z" fill={color('obliques','lats')}/>
            </g>
          {/each}
        {:else}
          <g transform={key==='lying-curl'?'scale(-1 1)':undefined}>
            <path d="M-5 -16Q-6 -23 0 -23Q6 -23 6 -17L7.5 -14L6 -13L5 -10L1 -8L-3 -10Z" fill={base} stroke={edge} stroke-width=".8"/>
            <path d="M-5 -16Q-7 -23 0 -24Q5 -24 6 -20L2 -20L-2 -18L-3 -15Z" fill="#7c8287"/>
          </g>
          <path d={'M-4 -5Q-9 -2 -8 6L-5 '+l*.58+'Q-3 '+l*.8+' -7 '+(l-3)+'Q-8 '+(l+5)+' 0 '+(l+5)+'Q7 '+(l+4)+' 6 '+(l-3)+'L5 '+l*.54+'Q6 13 8 9Q11 3 6 -1Z'} fill={base} stroke={edge} stroke-width="1"/>
          <path d="M0 -1Q8 -1 8 5Q8 10 3 10L0 6Z" fill={color('chestUpper','chestMiddle','chestLower')}/>
          <path d={'M4 12L7 10L4 '+l*.75+'L1 '+l*.82+'Z'} fill={color('abs','obliques')}/>
          <path d={'M-6 2Q-8 9 -4 '+l*.57+'L-2 '+l*.68+'L-1 10Z'} fill={color('lats','rhomboids','spinalErectors')}/>
          <path d={'M-5 '+(l-6)+'Q-11 '+(l+3)+' -4 '+(l+5)+'Q3 '+(l+6)+' 3 '+(l+1)+'L1 '+(l-3)+'Z'} fill={color('glutes')}/>
        {/if}
      </g>
      {#each front ? [-1,1] : [1] as flip}
        {@const shoulder=flip===1?sh:mirrored(sh)}
        {@const elbow=flip===1?e:mirrored(e)}
        {@const hand=flip===1?w:mirrored(w)}
        {#if !(scene.kit==='single' && flip===-1)}
          {@render segment(shoulder,elbow,3.7,color('biceps'),color('triceps'))}
          {@render segment(elbow,hand,2.7,color('forearms'),base)}
          <ellipse cx={shoulder[0]} cy={shoulder[1]+1} rx="4.1" ry="4.8" fill={color('deltoidAnterior','deltoidLateral','deltoidPosterior')} stroke={edge} stroke-width=".65"/>
          <circle cx={hand[0]} cy={hand[1]} r="2.4" fill={base} stroke={edge} stroke-width=".7"/>
          {#if scene.kit==='db'}{@render dumbbell(hand)}{/if}
        {:else}
          {@render segment(shoulder,[53,68],3.7,base,base)}{@render segment([53,68],[52,84],2.7,base,base)}
        {/if}
      {/each}
      {#if scene.kit==='bar'}{@render plate(w)}{:else if scene.kit==='barhip'}{@render plate(h)}
      {:else if scene.kit==='wheel'}
        <circle cx={w[0]} cy={w[1]+3} r="8" fill="none" stroke="#50585e" stroke-width="3.3"/>
        <path d={'M'+(w[0]-4)+' '+(w[1]+2)+'h8'} stroke="#454a50" stroke-width="2.2"/>
      {:else if scene.kit==='pad'}
        <circle cx={a[0]} cy={a[1]-2} r="4.1" fill="#555c62" stroke="#353c41" stroke-width="1"/>
      {:else if scene.kit==='belt'}
        <path d={'M'+(h[0]-6)+' '+(h[1]-2)+'l11 1 -4 13z'} stroke="#646b70" fill="none" stroke-width="1.4"/>
        <rect x={h[0]-4} y={h[1]+11} width="9" height="4" rx="1.7" fill="#4a5258"/>
      {/if}
      {#if i===1}
        {@const start=scene.poses[0][scene.track]}
        {@const end=pose[scene.track]}
        {@const dx=end[0]-start[0]}
        {@const dy=end[1]-start[1]}
        {@const size=Math.hypot(dx,dy)||1}
        {@const ox=dy/size*10}
        {@const oy=-dx/size*10}
        <g transform={'translate('+(end[0]+ox)+' '+(end[1]+oy)+') rotate('+(Math.atan2(dy,dx)*180/Math.PI)+')'} fill="none" stroke="#DC2626" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
          <path d={'M-'+Math.min(18,Math.max(9,size))+' 0H0L-4 -3M0 0L-4 3'}/>
        </g>
      {/if}
      {#if captions}<text x="71" y="146" text-anchor="middle" fill="currentColor">{i===0?text('Початок','Start'):text('Завершення','Finish')}</text>{/if}
    </g>
  {/each}
</svg>
{:else}
  <p>{exercise.instructions[lang]}</p>
{/if}
<style>
  .movement{display:block;width:100%;height:auto;max-height:24rem}
  text{font:500 8.5px system-ui;opacity:.72}
</style>
