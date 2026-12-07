<script lang="ts">
	import { MODES } from '$lib/eventTypes';
	import { fWhen, isPast } from '$lib/format';
	import { mediaUrl } from '$lib/supabase';
	import type { UwlEvent } from '$lib/types';
	import Cover from './Cover.svelte';
	import TypeTag from './TypeTag.svelte';

	let { e, going = 0, mine = '' }: { e: UwlEvent; going?: number; mine?: string } = $props();
	const left = $derived(Math.max(0, e.capacity - going));
	const logo = $derived(mediaUrl(e.logo_path));
</script>

<a class="ecard" href="/events/{e.slug}">
	<div class="cv">
		<Cover id={e.id} title={e.title} type={e.type} banner={e.banner_path} />
		{#if logo}<img class="logo" src={logo} alt="" />{/if}
		{#if mine}<span class="mine tag ok">{mine}</span>{/if}
	</div>
	<div class="bd">
		<TypeTag type={e.type} />
		<h3>{e.title}</h3>
		<div class="when">{fWhen(e.starts_at, e.ends_at)}</div>
		<p class="muted small">{e.summary}</p>
		<div class="ft">
			<span class="small">{e.mode === 'online' ? 'Online' : e.venue.split(',')[0] || MODES[e.mode]}</span>
			<span class="note">{isPast(e) ? 'Ended' : left ? `${left} places left` : 'Waitlist open'}</span>
		</div>
	</div>
</a>

<style>
	.ecard { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--line); border-radius: var(--r-lg); overflow: hidden; text-decoration: none; color: var(--ink); }
	.ecard:hover { border-color: var(--line2); }
	.ecard:hover h3 { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
	.cv { aspect-ratio: 16/7; position: relative; line-height: 0; overflow: hidden; }
	.logo { position: absolute; left: 14px; bottom: 14px; width: 48px; height: 48px; padding: 6px; background: #fff; border-radius: 10px; object-fit: contain; }
	.mine { position: absolute; top: 12px; right: 12px; line-height: 1.5; }
	.bd { padding: 16px 18px 18px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
	h3 { font-size: 18px; line-height: 1.25; margin-top: 4px; }
	.when { font-size: 14px; color: var(--link); font-weight: 600; }
	.ft { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--line); display: flex; justify-content: space-between; gap: 10px; color: var(--mute); }
</style>
