<script lang="ts">
	// Organisers invite judges and lecturers to one event by email. The email has a one-click link.
	import * as api from '$lib/api';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { StudioPerson } from '$lib/types';

	let { eventId, eventTitle }: { eventId: string; eventTitle: string } = $props();
	let people = $state<StudioPerson[]>([]);
	let loading = $state(true);
	let error = $state('');
	let email = $state('');
	let role = $state<'judge' | 'lecturer'>('judge');
	let busy = $state(false);

	async function load() {
		try { people = await api.eventStudioPeople(eventId); error = ''; }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	}
	$effect(() => { void eventId; load(); });

	async function invite(ev: SubmitEvent) {
		ev.preventDefault();
		busy = true;
		try {
			const r = await api.inviteEventMember(eventId, email.trim().toLowerCase(), role);
			toast(r === 'added'
				? `${role === 'judge' ? 'Judge' : 'Lecturer'} access added. An email with a link is on its way.`
				: 'Invitation sent. The link in the email works once, for 14 days.');
			email = '';
			await load();
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}

	// The public "Meet the judges" list (45): judges choose to be shown; organisers can hide anyone.
	function siteStatus(p: StudioPerson): string {
		if (p.kind !== 'member' || p.hidden_from_site === undefined) return '';
		if (p.hidden_from_site) return 'Hidden from the site';
		if (p.role !== 'judge') return '';
		if (!p.opted_in) return 'Chose not to be shown';
		if (!p.profile_done) return 'Not shown until they add a title and organisation';
		return 'Shown on the site';
	}
	async function toggleSite(p: StudioPerson) {
		try {
			await api.setMemberOnSite(eventId, p.id, p.hidden_from_site);
			people = people.map((x) => (x.id === p.id ? { ...x, hidden_from_site: !p.hidden_from_site } : x));
			toast(p.hidden_from_site ? 'They can be shown on the site again' : 'Hidden from the site');
		} catch (x) { toast(errText(x), true); }
	}

	async function remove(p: StudioPerson) {
		const who = p.full_name || p.email;
		if (!confirm(p.kind === 'invite' ? `Cancel the invitation to ${who}?` : `Remove ${who}’s ${p.role} access? It ends straight away.`)) return;
		try {
			await api.removeEventMember(eventId, p.kind, p.id);
			people = people.filter((x) => x.id !== p.id);
			toast(p.kind === 'invite' ? 'Invitation cancelled' : 'Access removed');
		} catch (x) { toast(errText(x), true); }
	}
</script>

<section class="card stack" aria-labelledby="sp-h">
	<div>
		<h2 class="h3" id="sp-h">Judges and lecturers</h2>
		<p class="small muted">For {eventTitle}. Judges see only Studio → Judging, and only the teams you assign them (all teams until you do). Lecturers get a read-only view: teams, submissions, judging progress and results, never attendee lists or emails. Judges who agree appear under “Meet the judges” on the home page; use “Hide from site” to take anyone off.</p>
	</div>
	<form class="inv" onsubmit={invite}>
		<div class="field grow"><label for="sp-email">Email</label><input id="sp-email" type="email" required bind:value={email} placeholder="name@uwl.ac.uk" autocomplete="off" /></div>
		<fieldset class="field roles">
			<legend>Role</legend>
			<label><input type="radio" name="sp-role" value="judge" bind:group={role} /> Judge</label>
			<label><input type="radio" name="sp-role" value="lecturer" bind:group={role} /> Lecturer (read-only)</label>
		</fieldset>
		<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send invitation'}</button></div>
	</form>
	<p class="hint">They get an email with a one-click link. It works once, for 14 days. Signing in with the invited address also gives them access.</p>

	{#if loading}<div class="loading"><span class="spinner"></span> Loading</div>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if !people.length}<p class="empty">No judges or lecturers yet.</p>
	{:else}
		<ul class="people">
			{#each people as p (p.kind + p.id)}
				<li>
					<div class="grow"><b>{p.full_name || p.email}</b> <span class="tag {p.role === 'judge' ? '' : 'grey'}">{p.role === 'judge' ? 'Judge' : 'Lecturer'}</span>
						<span class="note">{p.kind === 'invite' ? `Invited ${ago(p.created_at)}, not accepted yet` : p.full_name ? p.email : ''}</span>
						{#if siteStatus(p)}<span class="note site">{siteStatus(p)}</span>{/if}</div>
					{#if p.kind === 'member' && p.hidden_from_site !== undefined && (p.role === 'judge' || p.hidden_from_site)}
						<button class="linkbtn quiet" type="button" data-write onclick={() => toggleSite(p)}>{p.hidden_from_site ? 'Show on site' : 'Hide from site'}<span class="sr"> {p.full_name || p.email}</span></button>
					{/if}
					<button class="linkbtn quiet danger" type="button" onclick={() => remove(p)}>{p.kind === 'invite' ? 'Cancel' : 'Remove'}<span class="sr"> {p.full_name || p.email}</span></button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.inv { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; }
	.inv .grow { flex: 1 1 240px; }
	.roles { border: 0; padding: 0; margin: 0; display: flex; gap: 14px; flex-wrap: wrap; align-items: center; min-height: 44px; }
	.roles legend { margin-bottom: 6px; padding: 0; font-weight: 600; }
	.roles label { display: flex; gap: 6px; align-items: center; font-weight: 500; }
	.people { list-style: none; margin: 0; padding: 0; }
	.people li { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 10px 0; border-top: 1px solid var(--line); }
	.people .grow { flex: 1; min-width: 0; }
	.people .note { display: block; overflow-wrap: anywhere; }
</style>
