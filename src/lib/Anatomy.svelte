<script lang="ts">
  import type { Lang } from './catalog'
  let {primary=[],secondary=[],lang='uk',captions=true,loads}: {primary?:string[];secondary?:string[];lang?:Lang;captions?:boolean;loads?:Record<string,number>}=$props()
  type Path = [string,string]
  const outline = 'M0 6 Q7 5 8 13 L7 22 Q6 25 4 26 L5 31 Q11 34 19 35 Q25 35 28 42 L30 54 Q32 60 33 67 Q35 71 36 78 L41 91 Q42 95 45 100 L45 104 L43 102 L46 109 Q46 112 44 110 L40 105 L42 111 Q42 113 40 112 L36 105 Q34 103 34 96 L27 82 Q24 77 24 72 L20 61 L18 55 Q16 67 14 71 Q13 75 16 81 Q20 90 18 105 L15 124 Q14 130 13 134 Q15 144 11 157 L8 173 L10 178 Q12 181 9 182 L2 182 L1 178 L3 170 L3 151 Q1 143 3 133 L2 120 L0 96 Z'
  const front:Path[]=[
    ['','M1 8Q6 8 6.5 13L6 19Q5 23 1 24Z'],['','M1 27L4 25L5 31L10 34L2 32Z'],
    ['chestUpper','M1 36Q10 32 19 38L17 41Q10 38 1 41Z'],
    ['chestMiddle','M1 42Q10 38 18 41L18 45Q10 49 1 48Z'],
    ['chestLower','M1 49Q10 50 18 45Q15 54 7 53Q3 53 1 51Z'],
    ['deltoidAnterior','M17 37Q23 34 26 41L27 47L22 51L19 43Z'],
    ['deltoidLateral','M25 38Q30 42 29 53L27 55L26 48Z'],
    ['biceps','M21 51L27 48Q31 54 29 62L27 67Q23 65 21 59Z'],
    ['triceps','M29 52Q33 62 32 69L29 69L30 61Z'],
    ['forearms','M25 68L29 69L28 74L37 94Q31 86 27 80Q24 75 25 68Z'],
    ['forearms','M30 70L32 69Q35 72 35 79L40 95L38 94L30 75Z'],
    ['abs','M1 55Q4 54 7 55L7 60L1 60Z M1 62L7 61L6 66L1 67Z M1 69L6 68L6 73L1 74Z M1 76L6 75Q6 83 1 87Z'],
    ['obliques','M9 55L17 51L15 58L9 62Z M8 64L15 60L13 69L8 73Z M8 75L13 71L15 80L6 87Z'],
    ['hipFlexors','M14 82L16 86L9 93L4 99L5 89Z'],
    ['adductors','M3 96L10 89L7 107L4 119Z'],
    ['quadriceps','M13 90Q17 85 17 96L16 106L12 122L10 120L12 105Z M11 94L10 111L7 126L5 123Q5 111 11 94Z M17 103L15 121L12 127L11 124Z'],
    ['','M6 128L10 126L13 128L12 134L8 136L5 133Z'],
    ['calves','M12 136Q14 146 10 155L8 168L8 152Z'],
    ['','M5 137L7 138L6 155L6 171L4 169Z M4 174L7 171L8 177L9 179L3 179Z']
  ]
  const back:Path[]=[
    ['','M1 7Q7 7 7 14L6 21L2 23L1 19Z'],
    ['trapezius','M1 24L4 24L5 31L20 36L12 39L2 49Z'],
    ['supraspinatus','M9 39L17 36L20 39L15 41Z'],
    ['rhomboids','M2 50L11 40L15 43L9 53L3 58Z'],
    ['deltoidPosterior','M18 37Q26 34 28 45L25 49L20 47L16 43Z'],
    ['deltoidLateral','M27 42L29 45L29 52L26 51Z'],
    ['triceps','M21 49L25 50L26 60L28 65L27 69Q22 65 21 58Z M27 52L29 53L32 67L30 69L28 61Z'],
    ['forearms','M26 70L30 71L35 86L37 93L28 80Z M31 70Q35 73 35 81L40 94L37 91Z'],
    ['lats','M14 46L20 48Q17 60 14 65L6 72L4 60L10 55Z'],
    ['spinalErectors','M1 48L3 54L3 62L7 74L6 79L2 76Z'],
    ['obliques','M13 67L13 75L9 79L7 75Z'],
    ['glutes','M2 79Q8 79 15 77Q19 82 18 92Q14 99 5 97L1 93Z'],
    ['hamstrings','M3 99Q5 100 9 99L8 113L5 127Q2 117 3 108Z M11 99L17 95Q18 110 13 122L10 128L9 122Z'],
    ['','M6 129L9 127L12 130L11 135L7 135Z'],
    ['calves','M7 136L9 138L8 148L5 158Q2 152 4 141Z M11 137L13 135Q16 148 9 160L7 163L9 148Z'],
    ['','M6 160L8 162L7 172L7 175L4 176Z']
  ]
  const maximum = $derived(Math.max(1,...Object.values(loads ?? {})))
  function fill(id:string) {
    if(loads && id) {
      const ratio = Math.max(0,loads[id] ?? 0)/maximum
      if(ratio>0) return ratio>=.75?'#DC2626':ratio>=.5?'#EC5656':ratio>=.25?'#F78383':'#FCA5A5'
      return 'var(--anatomy-inactive,#b4b8bc)'
    }
    return id && primary.includes(id)?'#DC2626':id && secondary.includes(id)?'#FCA5A5':'var(--anatomy-inactive,#b4b8bc)'}
</script>
<svg class="map" viewBox="0 0 220 204" role="img" aria-label={lang==='uk'?'М’язи спереду і ззаду':'Front and rear muscle map'}>
  {#each [front,back] as muscles,i}
    <g transform={'translate('+(i===0?54:165)+' 2)'}>
      {#each [1,-1] as flip}
        <g transform={'scale('+flip+' 1)'}>
          <path d={outline} fill="var(--anatomy-body,#dadddf)" stroke="var(--anatomy-outline,#585e64)" stroke-width=".8" stroke-linejoin="round"/>
          {#each muscles as [id,d]}
            <path {d} data-muscle={id || undefined} fill={fill(id)} stroke="var(--anatomy-line,#777c80)" stroke-width=".45" stroke-linejoin="round"/>
          {/each}
        </g>
      {/each}
    </g>
    {#if captions}<text x={i===0?54:165} y="199" text-anchor="middle" fill="currentColor">{i===0?(lang==='uk'?'Спереду':'Front'):(lang==='uk'?'Ззаду':'Back')}</text>{/if}
  {/each}
</svg>
<style>
  .map{display:block;width:100%;height:100%;max-height:23rem;overflow:visible}
  text{font:500 9px system-ui;opacity:.72}
</style>
