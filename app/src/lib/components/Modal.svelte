<script lang="ts">
	// Accessible dialog built on <dialog>: focus is trapped, Escape closes, focus returns afterwards.
	import type { Snippet } from 'svelte';

	let { open = $bindable(false), title, wide = false, children }: { open: boolean; title: string; wide?: boolean; children: Snippet } = $props();
	let dlg = $state<HTMLDialogElement | undefined>();

	$effect(() => {
		if (!dlg) return;
		if (open && !dlg.open) dlg.showModal();
		if (!open && dlg.open) dlg.close();
	});
</script>

<dialog
	bind:this={dlg}
	class:wide
	aria-labelledby="modal-title"
	onclose={() => (open = false)}
	onclick={(e) => { if (e.target === dlg) open = false; }}
>
	{#if open}
		<div class="in">
			<div class="hd">
				<h2 id="modal-title">{title}</h2>
				<button class="icon-btn" type="button" aria-label="Close" onclick={() => (open = false)}>✕</button>
			</div>
			{@render children()}
		</div>
	{/if}
</dialog>

<style>
	dialog { border: 0; padding: 0; border-radius: 20px; max-width: min(620px, calc(100% - 32px)); width: 100%; background: var(--card); color: var(--ink); box-shadow: var(--pop); max-height: 92svh; }
	dialog.wide { max-width: min(820px, calc(100% - 32px)); }
	dialog::backdrop { background: #030b16a6; backdrop-filter: blur(3px); }
	.in { padding: 26px; }
	.hd { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
	h2 { font-size: 24px; }
	.hd .icon-btn { width: 36px; height: 36px; flex: none; }
</style>
