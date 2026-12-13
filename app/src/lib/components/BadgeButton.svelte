<script lang="ts">
	// A badge you can click to replay its unlock card. `own` badges come from the signed-in
	// person's list (date, event, note); other badges show only what is public.
	import { badge, ownView, viewBadge } from '$lib/achievements.svelte';
	import { fDate } from '$lib/format';
	import Badge from './Badge.svelte';

	let { key, size = 24, own = false, locked = false, earnedAt = null }: { key: string; size?: number; own?: boolean; locked?: boolean; earnedAt?: string | null } = $props();
	const def = $derived(badge(key));
	const label = $derived(def ? (locked ? `${def.name}, locked` : earnedAt ? `${def.name}, earned ${fDate(earnedAt, { day: 'numeric', month: 'long', year: 'numeric' })}` : `${def.name}, earned`) : key);

	function open(ev: MouseEvent) {
		const trigger = ev.currentTarget as HTMLElement;
		viewBadge(own ? ownView(key, trigger) : { key, locked, own: false, trigger });
	}
</script>

{#if def}
	<button class="badge-btn" type="button" aria-label={label} title={def.name} onclick={open}>
		<Badge {key} {size} {locked} decorative />
	</button>
{/if}

<style>
	.badge-btn { display: inline-grid; place-items: center; flex: none; padding: 0; margin: 0; border: 0; background: none; border-radius: 50%; cursor: pointer; line-height: 0; transition: transform 0.15s; }
	.badge-btn:hover { transform: scale(1.06); }
	.badge-btn:focus-visible { outline: 2px solid var(--link); outline-offset: 3px; }
	@media (prefers-reduced-motion: reduce) { .badge-btn { transition: none; } .badge-btn:hover { transform: none; } }
</style>
