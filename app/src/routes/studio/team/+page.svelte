<script lang="ts">
	import * as api from '$lib/api';
	import { auth, isAdmin } from '$lib/auth.svelte';
	import { ROLES } from '$lib/eventTypes';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Host, ManagedEvent, MemberRole, TeamRow } from '$lib/types';

	let rows = $state<TeamRow[]>([]);
	let hostList = $state<Host[]>([]);
	let evs = $state<ManagedEvent[]>([]);
	let loading = $state(true);
	let error = $state('');

	let email = $state('');
	let role = $state<MemberRole>('organiser');
	let host = $state('');
	let eventId = $state('');
	let busy = $state(false);

	const needsHost = $derived(role === 'organiser' || role === 'student_organiser');
	const needsEvent = $derived(role === 'checkin' || role === 'judge');
	const hostChoices = $derived(hostList.filter((h) => (role === 'student_organiser' ? h.kind === 'society' : h.kind !== 'society')));

	const load = () =>
		Promise.all([api.teamList(), api.hosts(), api.managedEvents()])
			.then(([t, h, m]) => { rows = t; hostList = h; evs = m.filter((x) => Date.parse(x.ends_at) > Date.now()); })
			.catch((x) => (error = errText(x)))
			.finally(() => (loading = false));
	$effect(() => { if (isAdmin()) load(); else loading = false; });

	async function invite(ev: SubmitEvent) {
		ev.preventDefault();
		if (needsHost && !host) { toast('Choose a school, service or society', true); return; }
		if (needsEvent && !eventId) { toast('Choose an event', true); return; }
		busy = true;
		try {
			const r = await api.inviteMember(email.trim().toLowerCase(), role, needsHost ? host : null, needsEvent ? eventId : null);
			toast(r === 'added' ? 'Role added. They’ll see it next time they sign in.' : 'Invite saved. The role is applied when they first sign in with that email.');
			email = '';
			await load();
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	async function remove(r: TeamRow) {
		if (!confirm(`Remove ${r.full_name || r.email} as ${ROLES[r.role].name.toLowerCase()}?`)) return;
		try {
			await api.removeMember(r.kind, r.id);
			rows = rows.filter((x) => x.id !== r.id);
			toast('Removed');
		} catch (x) { toast(errText(x), true); }
	}
</script>

<div class="page-h">
	<h1 class="h2">Team and roles</h1>
	<p>Who can run events, and where. Roles come from this list, never from email addresses.</p>
</div>

{#if !isAdmin()}
	<p class="notice">Only admins can manage the team.</p>
{:else if loading}
	<div class="loading"><span class="spinner"></span> Loading</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else}
	<div class="dash">
		<form class="card c5 stack" onsubmit={invite}>
			<h2 class="h3">Add someone</h2>
			<div class="field"><label for="em">Email</label><input id="em" type="email" required bind:value={email} placeholder="name@example.com" /></div>
			<div class="field">
				<label for="ro">Role</label>
				<select id="ro" bind:value={role}>{#each Object.entries(ROLES) as [k, v]}<option value={k}>{v.name}</option>{/each}</select>
				<span class="hint">{ROLES[role].blurb}</span>
			</div>
			{#if needsHost}
				<div class="field">
					<label for="ho">{role === 'student_organiser' ? 'Society' : 'School or service'}</label>
					<select id="ho" bind:value={host}><option value="">Choose…</option>{#each hostChoices as h}<option value={h.id}>{h.name}</option>{/each}</select>
				</div>
			{/if}
			{#if needsEvent}
				<div class="field">
					<label for="ev">Event</label>
					<select id="ev" bind:value={eventId}><option value="">Choose…</option>{#each evs as e}<option value={e.id}>{e.title}</option>{/each}</select>
				</div>
			{/if}
			<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button></div>
			<p class="hint">If they haven’t signed in before, the role waits until they sign in with this email and confirm it.</p>
		</form>

		<div class="card c7" style="padding:0">
			<div class="scroll">
				<table class="stack">
					<thead><tr><th>Person</th><th>Role</th><th>Where</th><th><span class="sr">Actions</span></th></tr></thead>
					<tbody>
						{#each rows as r (r.kind + r.id)}
							<tr>
								<td><b>{r.full_name || r.email}</b><br /><span class="note">{r.kind === 'invite' ? `Invited ${ago(r.created_at)}, not signed in yet` : r.email}</span></td>
								<td data-label="Role">{ROLES[r.role].name}</td>
								<td class="small" data-label="Where">{r.host_name ?? r.event_title ?? 'Everything'}</td>
								<td class="n act">{#if r.user_id !== auth.user?.id}<button class="btn xs ghost" type="button" onclick={() => remove(r)}>Remove</button>{/if}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
{/if}
