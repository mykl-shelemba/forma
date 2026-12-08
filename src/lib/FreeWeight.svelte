<script lang="ts">
  import type { Point } from './poses';
  let { at, kind, tilt = -12 }: { at: Point; kind: 'straight' | 'ez' | 'dumbbell'; tilt?: number } = $props();
</script>

{#snippet disc(x: number, radius: number)}
  <g transform={'translate(' + x + ',0)'}>
    <ellipse cx="-1.7" rx={radius * .46} ry={radius} fill="#22292e"/>
    <ellipse rx={radius * .46} ry={radius} fill="#505b63" stroke="#283138" stroke-width=".8"/>
    <ellipse rx={radius * .31} ry={radius * .76} fill="none" stroke="#98a1a7" stroke-width=".75"/>
    <ellipse rx="1.5" ry="2.1" fill="#cdd4d8"/>
  </g>
{/snippet}

<g transform={'translate(' + at + ') rotate(' + tilt + ')'} aria-hidden="true">
  {#if kind === 'dumbbell'}
    <path d="M-8 0H8" stroke="#55616a" stroke-width="2.5"/>
    {#each [-9, 9] as x}
      <path transform={'translate('+x+',0)'} d="M-3 -4.5L1 -5.5L4 -3V3L1 5.5L-3 4.5L-4 2V-2Z" fill="#424c54" stroke="#262e33" stroke-width=".8"/>
    {/each}
  {:else}
    {@const span = kind === 'ez' ? 19 : 26}
    {@const shaft = kind === 'ez' ? 'M-25 0H-13L-8 -3L-2 0H2L8 -3L13 0H25' : 'M-33 0H33'}
    <path d={shaft} fill="none" stroke="#39464f" stroke-width="2.8" stroke-linejoin="round"/>
    <path d={shaft} fill="none" stroke="#bac4ca" stroke-width=".9"/>
    {@render disc(-span, kind === 'ez' ? 7 : 10)}
    {@render disc(span, kind === 'ez' ? 7 : 10)}
    <path d={'M'+span+' 0h6'} stroke="#a2afb7" stroke-width="2.6" stroke-linecap="round"/>
  {/if}
</g>
