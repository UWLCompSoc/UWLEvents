<script lang="ts">
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { CareerBooth, CareerMeeting, UwlEvent } from '$lib/types';
	let { e, confirmed = false }: { e: UwlEvent; confirmed?: boolean } = $props();
	let booths = $state<CareerBooth[]>([]);
	let meetings = $state<CareerMeeting[]>([]);
	let loading = $state(true);
	let busy = $state('');
	let note = $state('');
	let error = $state('');
	async function refresh() {
		loading = true; error = '';
		try {
			booths = await api.careerBoothsPublic(e.id);
			meetings = auth.user ? await api.myCareerMeetings(e.id).catch(() => []) : [];
		} catch (x) { error = errText(x); }
		finally { loading = false; }
	}
	$effect(() => { void auth.user?.id; void confirmed; void e.id; void refresh(); });
	async function book(b: CareerBooth, slot: string) {
		busy = b.id + slot;
		try { await api.bookCareerMeeting(b.id, slot, note.trim()); note = ''; await refresh(); toast('Meeting request sent'); }
		catch (x) { toast(errText(x), true); }
		finally { busy = ''; }
	}
	async function cancel(id: string) {
		busy = id;
		try { await api.cancelCareerMeeting(id); await refresh(); toast('Meeting request cancelled'); }
		catch (x) { toast(errText(x), true); }
		finally { busy = ''; }
	}
	const dateText = (value: string) => new Intl.DateTimeFormat('en-GB', { dateStyle:'medium', timeStyle:'short' }).format(new Date(value));
</script>

<section class="sec">
	<h2 class="h3">Meet employers</h2>
	<p class="muted small">Request a short meeting with an exhibitor. Requests are subject to the employer’s confirmation.</p>
	{#if loading}<p class="muted">Loading employers…</p>
	{:else if error}<p class="notice">Employer meeting slots are unavailable right now.</p>
	{:else if booths.length}
		{#if !auth.user}<p class="notice">Sign in and get a confirmed place at this careers fair to request a meeting.</p>
		{:else if !confirmed}<p class="notice">A confirmed place is required to request an employer meeting.</p>{/if}
		<div class="stack">
			{#each booths as b}
				<article class="card stack">
					<div><h3>{b.company_name}</h3>{#if b.contact_name}<p class="muted small">{b.contact_name}</p>{/if}{#if b.description}<p>{b.description}</p>{/if}</div>
					{#if auth.user && confirmed && b.meeting_slots.length}
						<div class="field"><label for="note-{b.id}">Optional note to the employer</label><textarea id="note-{b.id}" rows="2" maxlength="400" bind:value={note} placeholder="What would you like to discuss?"></textarea></div>
					{/if}
					<div class="slots">{#each b.meeting_slots as slot}
						{@const mine = meetings.find((m) => m.booth_id === b.id && m.starts_at === slot && ['pending','accepted'].includes(m.status))}
						<div class="row"><span class="grow">{dateText(slot)}{#if mine}<span class="tag">{mine.status}</span>{/if}</span>
							{#if mine}<button class="btn xs ghost" disabled={busy === mine.id} onclick={() => cancel(mine.id)}>Cancel</button>
							{:else if auth.user && confirmed}<button class="btn xs" disabled={!!busy} onclick={() => book(b, slot)}>{busy === b.id + slot ? 'Requesting…' : 'Request meeting'}</button>
							{:else}<span class="muted small">{b.capacity_per_slot} {b.capacity_per_slot === 1 ? 'place' : 'places'}</span>{/if}
						</div>
					{/each}</div>
				</article>
			{/each}
		</div>
	{:else}<p class="muted">Employers and meeting slots will appear here when they are added.</p>{/if}
</section>

<style>
	h3 { margin:0 0 4px; }
	.slots { display:grid; gap:8px; }
	.slots .row { border-top:1px solid var(--line); padding-top:8px; }
</style>
