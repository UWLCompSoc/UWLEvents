<script lang="ts">
	// Tracks and partner challenges with their briefs and prizes. The team leader can choose which to enter.
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventPartner, Track } from '$lib/types';

	let {
		tracks,
		partners = [],
		teamId = '',
		chosen = [],
		canChoose = false,
		locked = false,
		onchange
	}: {
		tracks: Track[];
		partners?: EventPartner[];
		teamId?: string;
		chosen?: string[];
		canChoose?: boolean;
		locked?: boolean;
		onchange?: () => void | Promise<void>;
	} = $props();

	const main = $derived(tracks.filter((t) => t.kind === 'main'));
	const challenges = $derived(tracks.filter((t) => t.kind === 'partner'));
	const partnerName = (id: string | null) => partners.find((p) => p.partner_id === id)?.partner.name ?? '';

	let pick = $state<string[] | null>(null);
	const sel = $derived(pick ?? chosen);
	const changed = $derived(pick !== null && (pick.length !== chosen.length || pick.some((x) => !chosen.includes(x))));
	let busy = $state(false);

	function toggle(t: Track) {
		const cur = [...sel];
		if (t.kind === 'main') {
			const others = cur.filter((x) => !main.some((m) => m.id === x));
			pick = cur.includes(t.id) ? others : [...others, t.id];
		} else pick = cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id];
	}

	async function save() {
		busy = true;
		try {
			await api.setTeamTracks(teamId, sel);
			await onchange?.();
			pick = null;
			toast('Tracks saved');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	const interactive = $derived(canChoose && !!teamId && !locked);
</script>

{#snippet card(t: Track)}
	{@const on = sel.includes(t.id)}
	<li class="track" class:on>
		<div class="top">
			<div class="name">
				<b>{t.name}</b>
				{#if t.partner_id && partnerName(t.partner_id)}<span class="note">Set by {partnerName(t.partner_id)}</span>{/if}
			</div>
			{#if interactive}
				<button class="btn xs {on ? 'pri' : ''}" type="button" aria-pressed={on} onclick={() => toggle(t)}>{on ? 'Entered' : t.kind === 'main' ? 'Choose' : 'Enter'}<span class="sr"> {t.name}</span></button>
			{:else if teamId && on}
				<span class="tag ok">Your team entered</span>
			{/if}
		</div>
		{#if t.brief}<p class="brief">{t.brief}</p>{/if}
		{#if t.prize}<p class="prize"><span class="note">Prize</span> {t.prize}</p>{/if}
	</li>
{/snippet}

{#if tracks.length}
	<div class="tracks">
		{#if main.length}
			<h3 class="h4 sub">{main.length === 1 ? 'Main track' : 'Main tracks'}{#if interactive && main.length > 1} <span class="note">Choose one</span>{/if}</h3>
			<ul>{#each main as t (t.id)}{@render card(t)}{/each}</ul>
		{/if}
		{#if challenges.length}
			<h3 class="h4 sub">Partner challenges{#if interactive} <span class="note">Enter as many as you like</span>{/if}</h3>
			<ul>{#each challenges as t (t.id)}{@render card(t)}{/each}</ul>
		{/if}
		{#if canChoose && teamId && locked}<p class="note">Track entries have closed.</p>{/if}
		{#if interactive && changed}
			<div class="save row"><span class="grow small">You have unsaved track choices.</span><button class="btn sm" type="button" onclick={() => (pick = null)}>Undo</button><button class="btn sm pri" type="button" disabled={busy} onclick={save}>{busy ? 'Saving…' : 'Save tracks'}</button></div>
		{/if}
	</div>
{/if}

<style>
	.sub { margin: 18px 0 10px; font-size: 16px; }
	.sub .note { font-weight: 400; margin-left: 6px; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
	.track { border: 1px solid var(--line); border-radius: var(--r); padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; background: var(--card); }
	.track.on { border-color: var(--blue); box-shadow: inset 0 0 0 1px var(--blue); }
	.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
	.name { display: flex; flex-direction: column; gap: 2px; }
	.brief { margin: 0; color: var(--mute); font-size: 14.5px; white-space: pre-line; }
	.prize { margin: auto 0 0; font-weight: 600; font-size: 14.5px; }
	.prize .note { font-weight: 400; margin-right: 4px; }
	.save { position: sticky; bottom: 12px; margin-top: 12px; padding: 10px 14px; border: 1px solid var(--line2); border-radius: var(--r); background: var(--card); box-shadow: var(--pop); gap: 8px; }
</style>
