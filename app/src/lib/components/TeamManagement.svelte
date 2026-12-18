<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { errText } from '$lib/supabase';
	import type { EventTeam, UwlEvent } from '$lib/types';
	import TeamProjectSubmission from '$lib/components/TeamProjectSubmission.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import MemberCards from '$lib/components/MemberCards.svelte';
	import { asMemberCards } from '$lib/profileLinks';
	import type { MemberCard } from '$lib/types';
	import { PHOTO_TYPES, clearTeamLogo, photoProblem, photoUrl, setTeamLogo } from '$lib/photos';

	let { e, onchange }: { e: UwlEvent; onchange?: () => void } = $props();
	let teams = $state<EventTeam[]>([]);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');
	let teamName = $state('');
	let idea = $state('');
	let skills = $state('');
	let code = $state('');
	let nextCaptain = $state('');
	let matchOptIn = $state(false);
	// Your teammates' cards: name, "what you do", photo and links (45). Empty until loaded.
	let cards = $state<MemberCard[]>([]);

	const mine = $derived(teams.find((t) => t.members.some((m) => m.user_id === auth.user?.id)) ?? null);
	const myRequest = $derived(teams.find((t) => t.my_request_status === 'pending') ?? null);

	async function refresh() {
		const [next, optedIn] = await Promise.all([api.eventTeams(e.id), api.teamMatchOptIn(e.id)]);
		teams = next;
		matchOptIn = optedIn;
		onchange?.();
		const own = next.find((t) => t.members.some((m) => m.user_id === auth.user?.id));
		if (own) {
			teamName = own.name;
			idea = own.idea;
			skills = own.looking_for.join(', ');
			nextCaptain = own.members.find((m) => m.user_id !== auth.user?.id)?.user_id ?? '';
			// Before migration 45 these have no photo or "what you do", so the older list below is used instead.
			const raw = (await api.myTeamState(e.id).catch(() => null))?.members;
			cards = raw?.length && 'headline' in raw[0] ? asMemberCards(raw) : [];
		} else cards = [];
	}

	onMount(async () => {
		code = page.url.searchParams.get('team') ?? '';
		try { await refresh(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	function skillList() {
		return skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12);
	}

	async function run(action: () => Promise<unknown>, success: string) {
		busy = true;
		error = '';
		message = '';
		try {
			await action();
			await refresh();
			message = success;
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function pickLogo(ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || !mine) return;
		const problem = photoProblem(file);
		if (problem) { error = problem; message = ''; return; }
		const id = mine.id;
		await run(() => setTeamLogo(id, file), 'Team picture updated.');
	}

	function create(ev: SubmitEvent) {
		ev.preventDefault();
		return run(() => api.createTeam(e.id, teamName, idea, skillList()), 'Team created. Share its invite code with another confirmed attendee.');
	}

	function join(ev: SubmitEvent) {
		ev.preventDefault();
		return run(() => api.joinTeamByCode(code), 'You joined the team.');
	}

	async function copyCode() {
		if (!mine?.invite_code) return;
		try {
			await navigator.clipboard.writeText(mine.invite_code);
			message = 'Invite code copied.';
		} catch { error = 'Could not copy the invite code. Select and copy it instead.'; }
	}

	async function copyInviteLink() {
		if (!mine?.invite_code) return;
		try {
			const link = new URL(`/events/${e.slug}?team=${encodeURIComponent(mine.invite_code)}`, location.origin).toString();
			await navigator.clipboard.writeText(link);
			message = 'Invite link copied.';
		} catch { error = 'Could not copy the invite link.'; }
	}
</script>

{#if loading}
	<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span> Loading teams</div>
{:else if error && !teams.length}
	<p class="notice bad" role="alert">{error}</p>
{:else if mine}
	<div class="stack">
		<div class="card stack">
			<div class="row">
				<div class="teamhead grow">
					<Avatar name={mine.name} size="xl" square src={photoUrl('team-logos', mine.logo_path)} />
					<div>
						<h3 class="h3">{mine.name}</h3><p class="small muted">{mine.members.length} of {e.max_team_size} team members</p>
						{#if mine.captain_id === auth.user?.id}
							<div class="row logoacts">
								<label class="btn xs upload" class:disabled={busy}>{mine.logo_path ? 'Change team picture' : 'Add a team picture or logo'}<input type="file" accept={PHOTO_TYPES} disabled={busy} onchange={pickLogo} /></label>
								{#if mine.logo_path}<button class="btn xs ghost" type="button" disabled={busy} onclick={() => run(() => clearTeamLogo(mine!.id), 'Team picture removed.')}>Remove</button>{/if}
							</div>
						{/if}
					</div>
				</div>
				{#if mine.invite_code}
					<code class="invite-code">{mine.invite_code}</code>
					<button class="btn sm" type="button" disabled={busy} onclick={copyCode}>Copy invite code</button>
					<button class="btn sm" type="button" disabled={busy} onclick={copyInviteLink}>Copy invite link</button>
					{#if mine.captain_id === auth.user?.id}
						<button class="btn sm ghost" type="button" disabled={busy} onclick={() => {
							if (confirm('Create a new invite code? The old code and link will stop working.')) run(() => api.rotateTeamInvite(mine!.id), 'Invite code refreshed. Share the new code or link.');
						}}>Refresh invite code</button>
					{/if}
				{/if}
			</div>
			{#if mine.idea}<p>{mine.idea}</p>{/if}
			{#if mine.looking_for.length}<p class="small muted">Looking for: {mine.looking_for.join(', ')}</p>{/if}
			{#if cards.length === mine.members.length}
				{@const captain = mine.captain_id}
				<MemberCards members={cards}>
					{#snippet extra(m)}{#if m.user_id === auth.user?.id} <span class="tag grey">You</span>{/if}{#if m.user_id === captain} <span class="tag">Captain</span>{/if}{/snippet}
				</MemberCards>
			{:else}
			<ul class="members" aria-label="Team members">
				{#each mine.members as person (person.user_id)}
					<li>
						<Avatar name={person.full_name || 'Attendee'} size="sm" src={photoUrl('avatars', person.avatar_path)} />
						<b>{person.full_name || 'Attendee'}{#if person.user_id === auth.user?.id} <span class="tag grey">You</span>{/if}</b>
						{#if person.is_captain}<span class="tag">Captain</span>{/if}
						{#if person.skills.length}<span class="note">{person.skills.join(', ')}</span>{/if}
					</li>
				{/each}
			</ul>
			{/if}
		</div>

		{#if mine.captain_id === auth.user?.id}
			<form class="card stack" onsubmit={(ev) => { ev.preventDefault(); run(() => api.updateTeam(mine!.id, teamName, idea, skillList()), 'Team details saved.'); }}>
				<h4 class="h4">Team details</h4>
				<div class="field"><label for="team-name">Team name</label><input id="team-name" required minlength="2" maxlength="60" bind:value={teamName} /></div>
				<div class="field"><label for="team-idea">Your idea <span class="hint">Optional</span></label><textarea id="team-idea" rows="3" maxlength="500" bind:value={idea}></textarea></div>
				<div class="field"><label for="team-skills">Skills you’re looking for <span class="hint">Separate with commas</span></label><input id="team-skills" bind:value={skills} maxlength="500" /></div>
				<div class="row">
					<button class="btn pri" type="submit" disabled={busy}>Save team details</button>
					{#if mine.members.length > 1}
						<label class="sr" for="new-captain">Choose a new captain</label>
						<select id="new-captain" bind:value={nextCaptain} aria-label="New team captain">
							{#each mine.members.filter((m) => m.user_id !== auth.user?.id) as person (person.user_id)}
								<option value={person.user_id}>{person.full_name || 'Attendee'}</option>
							{/each}
						</select>
						<button class="btn" type="button" disabled={busy || !nextCaptain} onclick={() => run(() => api.transferTeamCaptain(mine!.id, nextCaptain), 'Captaincy transferred.')}>Transfer captaincy</button>
					{/if}
				</div>
			</form>
			{#if mine.join_requests.length}
				<div class="card stack">
					<h4 class="h4">Requests to join</h4>
					{#each mine.join_requests as request (request.id)}
						<div class="request row">
							<div class="grow"><b>{request.full_name || 'Attendee'}</b>{#if request.message}<p class="small muted">{request.message}</p>{/if}</div>
							<button class="btn xs" type="button" disabled={busy} onclick={() => run(() => api.decideTeamJoinRequest(request.id, false), 'Request declined.')}>Decline</button>
							<button class="btn xs pri" type="button" disabled={busy || mine!.members.length >= (e.max_team_size ?? 0)} onclick={() => run(() => api.decideTeamJoinRequest(request.id, true), 'Attendee joined the team.')}>Accept</button>
						</div>
					{/each}
				</div>
			{/if}
		{/if}

		<div class="row">
			{#if mine.captain_id === auth.user?.id && mine.members.length > 1}
				<p class="hint">Transfer captaincy before leaving this team.</p>
			{:else}
				<button class="btn danger" type="button" disabled={busy} onclick={() => {
					if (confirm(mine!.members.length === 1 && mine!.captain_id === auth.user?.id ? 'Leave and disband this team?' : 'Leave this team?')) run(() => api.leaveTeam(mine!.id), 'You left the team.');
				}}>Leave team</button>
			{/if}
		</div>
		<TeamProjectSubmission {e} {onchange} />
	</div>
{:else}
	<div class="stack">
		<p class="muted intro">You need a team to submit a project. Start one, join one with a code, or let the organiser match you.</p>
		<div class="grid g2 team-start">
			<form class="card stack" onsubmit={create}>
				<h3 class="h3">Create a team</h3>
				<div class="field"><label for="team-name">Team name</label><input id="team-name" required minlength="2" maxlength="60" bind:value={teamName} /></div>
				<div class="field"><label for="team-idea">What are you working on? <span class="hint">Optional</span></label><textarea id="team-idea" rows="3" maxlength="500" bind:value={idea}></textarea></div>
				<div class="field"><label for="team-skills">Skills you’re looking for <span class="hint">Separate with commas</span></label><input id="team-skills" bind:value={skills} maxlength="500" /></div>
				<button class="btn pri" type="submit" disabled={busy}>Create team</button>
			</form>
			<div class="stack">
				<form class="card stack" onsubmit={join}>
					<div><h3 class="h3">Join with an invite code</h3><p class="small muted">Enter a code shared by a team member. You’ll join straight away if there’s a place.</p></div>
					<div class="field"><label for="team-code">Invite code</label>
						<div class="inline"><input id="team-code" required autocomplete="off" autocapitalize="characters" bind:value={code} placeholder="JOIN-…" /><button class="btn" type="submit" disabled={busy}>Join team</button></div>
					</div>
				</form>
				<div class="card stack">
					<div><h3 class="h3">Auto-match</h3><p class="small muted">No team yet? Opt in and the organiser can group you with people whose skills complement yours. Nothing changes until they confirm.</p></div>
					<div class="row">
						<span class="tag {matchOptIn ? 'ok' : 'grey'}">{matchOptIn ? 'Opted in' : 'Not opted in'}</span>
						<button class="btn sm {matchOptIn ? '' : 'pri'}" type="button" disabled={busy} aria-pressed={matchOptIn}
							onclick={() => run(() => api.setTeamMatchOptIn(e.id, !matchOptIn), matchOptIn ? 'You’re no longer opted in to team matching.' : 'You’re opted in to team matching.')}>{matchOptIn ? 'Opt out' : 'Opt in'}</button>
					</div>
				</div>
			</div>
		</div>
		<div class="stack looking">
			<h3 class="h3">Teams looking for members</h3>
			{#if teams.length}
				<div class="grid g2">
					{#each teams as team (team.id)}
						<div class="card stack tcard">
							<div class="row"><Avatar name={team.name} size="sm" square src={photoUrl('team-logos', team.logo_path)} /><h4 class="h4 grow">{team.name}</h4><span class="tag grey">{team.members.length} of {e.max_team_size}</span></div>
							{#if team.idea}<p class="idea">{team.idea}</p>{/if}
							{#if team.looking_for.length}<div class="tags" aria-label="Skills they’re looking for">{#each team.looking_for as s}<span class="tag">{s}</span>{/each}</div>{/if}
							<p class="small muted"><span class="sr">Members: </span>{team.members.map((m) => m.full_name || 'Attendee').join(', ')}</p>
							{#if myRequest?.id === team.id}<span class="tag warn">Join request pending</span>
							{:else if myRequest}<span class="tag grey">You have a request with another team</span>
							{:else if team.members.length < (e.max_team_size ?? 0)}
								<button class="btn sm pri" type="button" disabled={busy} onclick={() => run(() => api.requestTeamJoin(team.id), 'Your request was sent to the captain.')}>Request to join</button>
							{:else}<span class="tag grey">Team full</span>{/if}
						</div>
					{/each}
				</div>
			{:else}
				<div class="empty act">
					<p>No teams yet, so yours could be the first.</p>
					<button class="btn sm pri" type="button" onclick={() => document.getElementById('team-name')?.focus()}>Create a team</button>
				</div>
			{/if}
			{#if myRequest?.my_request_id}<button class="btn sm" type="button" disabled={busy} onclick={() => run(() => api.withdrawTeamJoinRequest(myRequest!.my_request_id!), 'Your request was withdrawn.')}>Withdraw join request</button>{/if}
		</div>
	</div>
{/if}

{#if error}<p class="notice bad" role="alert" aria-live="assertive">{error}</p>{/if}
{#if message}<p class="notice ok" role="status" aria-live="polite">{message}</p>{/if}

<style>
	.invite-code { font-size: 15px; padding: 7px 10px; border: 1px solid var(--line2); border-radius: 8px; }
	.members { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.teamhead { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
	.logoacts { margin-top: 8px; gap: 6px; }
	.members li { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
	.request { padding-top: 10px; border-top: 1px solid var(--line); }
	.intro { max-width: 40em; }
	.team-start { align-items: start; }
	.inline { display: flex; gap: 8px; }
	.inline input { flex: 1; }
	.looking { margin-top: 20px; }
	.tcard .idea { color: var(--ink); }
	.tcard .btn { justify-self: start; margin-top: auto; }
	@media (max-width: 420px) { .inline { flex-direction: column; } }
</style>
