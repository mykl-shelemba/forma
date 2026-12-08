<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { X } from '@lucide/svelte';
  let {
    title,
    closeLabel,
    onclose,
    children,
  }: { title: string; closeLabel: string; onclose: () => void; children: Snippet } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
  });
</script>

<dialog
  bind:this={dialog}
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
  onclick={(e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onclose();
    }
  }}
  aria-label={title}
>
  <header>
    <h2>{title}</h2>
    <button class="ed-icon" type="button" aria-label={closeLabel} onclick={onclose}><X size={20} /></button>
  </header>
  {@render children()}
</dialog>

<style>
  dialog {
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 24px;
    width: min(650px, calc(100vw - 24px));
    max-height: 88dvh;
    overflow: auto;
    box-shadow: 0 12px 64px #0003;
    margin: auto;
  }
  dialog::backdrop {
    background: #12131788;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
  }
  h2 {
    color: var(--text);
    font-size: 1.35rem;
    line-height: 1.2;
    font-weight: 700;
    margin: 0;
  }
  @media (max-width: 540px) {
    dialog {
      padding: 18px;
    }
  }
</style>
