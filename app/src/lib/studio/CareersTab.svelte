<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { londonInputToISO, fDate, fTime } from '$lib/format';
	import type { CareerBooth, ManagedCareerMeeting, UwlEvent } from '$lib/types';
	let { e }: { e: UwlEvent } = $props();
	let booths = $state<CareerBooth[]>([]);
	let meetings = $state<ManagedCareerMeeting[]>([]);
	let busy = $state(false);
	let error = $state('');
	let editing = $state<string | null>(null);
	let company = $state('');
	let contact = $state('');
	let description = $state('');
	let capacity = $state(1);
	let slots = $state<string[]>([]);
	let slotInput = $state('');
	async function refresh() {
		try { [booths, meetings] = await Promise.all([api.careerBoothsManage(e.id), api.careerMeetingsManage(e.id)]); }
		catch (x) { error = errText(x); }
	}
	onMount(() => { void refresh(); });
	function reset() { editing = null; company = ''; contact = ''; description = ''; capacity = 1; slots = []; slotInput = ''; }
	function edit(b: CareerBooth) {
		editing = b.id; company = b.company_name; contact = b.contact_name; description = b.description; capacity = b.capacity_per_slot;
		slots = [...b.meeting_slots]; slotInput = '';
	}
	function addSlot() {
		const value = londonInputToISO(slotInput);
		if (!value || slots.includes(value)) return;
		slots = [...slots, value].sort(); slotInput = '';
	}
	async function save(ev: SubmitEvent) {
		ev.preventDefault(); busy = true; error = '';
		try { await api.saveCareerBooth(e.id, editing, company.trim(), contact.trim(), description.trim(), slots, Number(capacity)); reset(); await refresh(); toast('Employer details saved'); }
		catch (x) { error = errText(x); }
		finally { busy = false; }
	}
	async function remove(b: CareerBooth) {
		if (!confirm(`Remove ${b.company_name}?`)) return;
		try { await api.deleteCareerBooth(b.id); await refresh(); toast('Employer removed'); }
		catch (x) { toast(errText(x), true); }
	}
	async function respond(m: ManagedCareerMeeting, status: 'accepted' | 'declined') {
		try { await api.setCareerMeetingStatus(m.id, status); await refresh(); toast(status === 'accepted' ? 'Meeting accepted' : 'Meeting declined'); }
		catch (x) { toast(errText(x), true); }
	}
	const when = (v: string) => `${fDate(v)} · ${fTime(v)}`;
</script>

<div class="stack">
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	<div class="card stack">
		<h2 class="h3">{editing ? 'Edit employer' : 'Add an employer'}</h2>
		<form class="stack" onsubmit={save}>
			<div class="g2 grid">
				<div class="field"><label for="career-company">Company or organisation</label><input id="career-company" bind:value={company} required maxlength="120" /></div>
				<div class="field"><label for="career-contact">Contact name</label><input id="career-contact" bind:value={contact} maxlength="100" /></div>
			</div>
			<div class="field"><label for="career-desc">Description</label><textarea id="career-desc" rows="3" bind:value={description} maxlength="1000"></textarea></div>
			<div class="g2 grid">
				<div class="field"><label for="career-capacity">Requests per slot</label><input id="career-capacity" type="number" min="1" max="20" bind:value={capacity} /></div>
				<div class="field"><label for="career-slot">Meeting slot (London time)</label><div class="row"><input id="career-slot" type="datetime-local" bind:value={slotInput} /><button class="btn sm" type="button" onclick={addSlot}>Add slot</button></div></div>
			</div>
			{#if slots.length}<ul class="list">{#each slots as slot}<li class="row"><span class="grow">{when(slot)}</span><button class="btn xs ghost" type="button" onclick={() => slots = slots.filter((x) => x !== slot)}>Remove</button></li>{/each}</ul>{/if}
			<div class="row"><button class="btn pri" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save employer' : 'Add employer'}</button>{#if editing}<button class="btn ghost" type="button" onclick={reset}>Cancel edit</button>{/if}</div>
		</form>
	</div>

	<section class="stack">
		<h2 class="h3">Employers ({booths.length})</h2>
		{#if booths.length}{#each booths as b}
			<article class="card row wraprow"><div class="grow"><b>{b.company_name}</b><p class="muted small">{b.meeting_slots.length} slots · {b.capacity_per_slot} requests per slot</p></div><button class="btn xs" onclick={() => edit(b)}>Edit</button><button class="btn xs ghost" onclick={() => remove(b)}>Remove</button></article>
		{/each}{:else}<p class="muted">No employers added yet.</p>{/if}
	</section>

	<section class="stack">
		<h2 class="h3">Meeting requests ({meetings.filter((m) => m.status === 'pending').length} pending)</h2>
		{#if meetings.length}{#each meetings as m}
			<article class="card stack">
				<div class="row"><div class="grow"><b>{m.attendee_name}</b><span class="muted"> · {m.attendee_university || 'University not provided'}</span><p class="small">{m.company_name} · {when(m.starts_at)}</p>{#if m.note}<p class="small">“{m.note}”</p>{/if}</div><span class="tag">{m.status}</span></div>
				{#if m.status === 'pending'}<div class="row"><button class="btn xs pri" onclick={() => respond(m, 'accepted')}>Accept</button><button class="btn xs ghost" onclick={() => respond(m, 'declined')}>Decline</button></div>{/if}
			</article>
		{/each}{:else}<p class="muted">Meeting requests will appear here.</p>{/if}
	</section>
</div>

<style>
	.wraprow { flex-wrap:wrap; }
	.wraprow p { margin-top:4px; }
	input[type="datetime-local"] { min-width:0; flex:1; }
</style>
