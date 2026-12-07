<script lang="ts">
	import { fWhen } from '$lib/format';
	import type { UwlEvent } from '$lib/types';
	import DateBox from './DateBox.svelte';
	import TypeTag from './TypeTag.svelte';

	let { e, going = 0, mine = '' }: { e: UwlEvent; going?: number; mine?: string } = $props();
	const left = $derived(Math.max(0, e.capacity - going));
</script>

<a class="arow" href="/events/{e.slug}">
	<DateBox start={e.starts_at} type={e.type} />
	<span class="ab">
		<TypeTag type={e.type} />
		<b>{e.title}</b>
		<span class="note">{fWhen(e.starts_at, e.ends_at)}, {e.mode === 'online' ? 'online' : e.venue.split(',')[0]}</span>
	</span>
	<span class="as">
		{#if mine}<span class="tag ok">{mine}</span>
		{:else}<b class="small">Free</b><span class="note">{left ? `${left} left` : 'Waitlist'}</span>{/if}
	</span>
</a>

<style>
	.arow { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 16px 4px; border-bottom: 1px solid var(--line); text-decoration: none; color: var(--ink); }
	.arow:hover { background: var(--surf); }
	.ab { display: flex; flex-direction: column; gap: 3px; }
	.ab b { font-size: 17px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.3; }
	.as { display: flex; flex-direction: column; align-items: flex-end; text-align: right; gap: 2px; }
	@media (max-width: 600px) { .arow { grid-template-columns: 52px minmax(0, 1fr); } .as { display: none; } }
</style>
