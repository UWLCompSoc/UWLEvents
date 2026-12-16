<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventTeam, TeamMatchPreview, UwlEvent } from '$lib/types';
	import Avatar from '$lib/components/Avatar.svelte';
	import { clearTeamLogo, photoUrl } from '$lib/photos';

	// readOnly: lecturers see the teams, without matching, channels or picture removal.
	let { e, readOnly = false }: { e: UwlEvent; readOnly?: boolean } = $props();
	let optedIn = $state(0);
	let preview = $state<TeamMatchPreview | null>(null);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');

	async function refreshCount() {
		optedIn = await api.teamMatchOptInCount(e.id);
	}

	let teams = $state<EventTeam[]>([]);
	let channels = $state<Record<string, string>>({});
	async function loadTeams() {
		const [t, c] = await Promise.all([api.eventTeams(e.id), readOnly ? Promise.resolve({} as Record<string, string | null>) : api.eventTeamChannels(e.id)]);
		teams = t;
		channels = Object.fromEntries(t.map((x) => [x.id, c[x.id] ?? '']));
	}
	async function removeLogo(team: EventTeam) {
		if (!confirm(`Remove ${team.name}’s team picture?`)) return;
		try {
			await clearTeamLogo(team.id);
			await loadTeams();
			toast(`Team picture removed for ${team.name}`);
		} catch (x) { toast(errText(x), true); }
	}
	async function saveChannel(team: EventTeam) {
		try {
			await api.setTeamChannel(team.id, channels[team.id] ?? '');
			toast(channels[team.id] ? `Channel saved for ${team.name}` : `Channel removed for ${team.name}`);
		} catch (x) { toast(errText(x), true); }
	}

	onMount(async () => {
		try { await Promise.all([readOnly ? Promise.resolve() : refreshCount(), loadTeams()]); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function generatePreview() {
		busy = true;
		error = '';
		message = '';
		try {
			preview = await api.previewTeamMatches(e.id);
			await refreshCount();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function confirmPreview() {
		if (!preview || !confirm('Create these teams now? Only the attendees shown in this preview will be assigned.')) return;
		busy = true;
		error = '';
		message = '';
		try {
			const count = await api.confirmTeamMatch(preview.preview_id);
			preview = null;
			await refreshCount();
			message = `${count} ${count === 1 ? 'team was' : 'teams were'} created.`;
			await loadTeams();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<div class="stack">
	{#if !readOnly}
	<div class="card stack">
		<div>
			<h2 class="h3">Auto-match teams</h2>
			<p class="muted small">Attendees with a confirmed place can opt in from the event page. The preview spreads rarer skills across teams and keeps team sizes as even as possible. Review it before creating teams.</p>
		</div>
		<div class="row">
			<div class="grow"><b>{loading ? 'Checking sign-ups…' : `${optedIn} ${optedIn === 1 ? 'attendee has' : 'attendees have'} opted in`}</b>
				{#if e.max_team_size}<p class="small muted">Maximum {e.max_team_size} {e.max_team_size === 1 ? 'person' : 'people'} per team</p>{/if}
			</div>
			<button class="btn pri" type="button" disabled={loading || busy || !optedIn} onclick={generatePreview}>{busy ? 'Working…' : 'Generate preview'}</button>
		</div>
	</div>

	{#if preview}
		{#if preview.plan.length}
			<div class="grid g2">
				{#each preview.plan as group, index (index)}
					<section class="card stack" aria-labelledby="match-team-{index + 1}">
						<div class="row"><h3 class="h3 grow" id="match-team-{index + 1}">Suggested team {index + 1}</h3><span class="tag">{group.members.length} {group.members.length === 1 ? 'person' : 'people'}</span></div>
						<ul class="members">
							{#each group.members as person (person.user_id)}
								<li><b>{person.full_name || 'Attendee'}</b><span class="note">{person.skills.length ? person.skills.join(', ') : 'No skills listed'}</span></li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>
			<div class="row">
				<p class="hint grow">Confirming creates the teams and assigns the first person in each group as captain.</p>
				<button class="btn" type="button" disabled={busy} onclick={generatePreview}>Regenerate preview</button>
				<button class="btn pri" type="button" disabled={busy} onclick={confirmPreview}>Confirm teams</button>
			</div>
		{:else}
			<p class="empty">There aren’t enough opted-in attendees to create a team yet. Ask more attendees to opt in, then generate another preview.</p>
		{/if}
	{/if}
	{/if}

	<section class="card stack" aria-labelledby="teams-h">
		<div class="row">
			<div class="grow"><h2 class="h3" id="teams-h">Teams</h2><p class="muted small">Every team at this event.{#if !readOnly} Add a link to each team’s own Discord channel and it appears on their hackathon home.{/if}</p></div>
			<span class="tag">{teams.length} {teams.length === 1 ? 'team' : 'teams'}</span>
		</div>
		{#if !teams.length}<p class="empty">{loading ? 'Loading teams…' : 'No teams yet.'}</p>
		{:else}
			<ul class="team-list">
				{#each teams as t (t.id)}
					<li>
						<div class="tm">
							<Avatar name={t.name} size="sm" square src={photoUrl('team-logos', t.logo_path)} />
							<div class="who"><b>{t.name}</b><span class="note">{t.members.length} {t.members.length === 1 ? 'member' : 'members'}: {t.members.map((m) => m.full_name || 'Attendee').join(', ')}</span>
								{#if t.logo_path && !readOnly}<button class="linkbtn small" type="button" onclick={() => removeLogo(t)}>Remove team picture</button>{/if}</div>
						</div>
						{#if !readOnly}
							<form class="chan" onsubmit={(ev) => { ev.preventDefault(); saveChannel(t); }}>
								<input type="url" aria-label="Channel link for {t.name}" placeholder="https://discord.com/channels/…" bind:value={channels[t.id]} />
								<button class="btn sm" type="submit">Save</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	{#if error}<p class="notice bad" role="alert" aria-live="assertive">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status" aria-live="polite">{message}</p>{/if}
</div>

<style>
	.team-list { list-style: none; margin: 0; padding: 0; }
	.team-list li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 8px 20px; align-items: center; padding: 12px 0; border-top: 1px solid var(--line); }
	.who { display: grid; gap: 2px; justify-items: start; }
	.tm { display: flex; gap: 10px; align-items: flex-start; }
	.chan { display: flex; gap: 8px; }
	.chan input { flex: 1; }
	@media (max-width: 720px) { .team-list li { grid-template-columns: 1fr; } }
	.members { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.members li { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
</style>
