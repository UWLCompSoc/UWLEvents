<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { TeamMatchPreview, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let optedIn = $state(0);
	let preview = $state<TeamMatchPreview | null>(null);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');

	async function refreshCount() {
		optedIn = await api.teamMatchOptInCount(e.id);
	}

	onMount(async () => {
		try { await refreshCount(); }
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
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<div class="stack">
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

	{#if error}<p class="notice bad" role="alert" aria-live="assertive">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status" aria-live="polite">{message}</p>{/if}
</div>

<style>
	.members { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.members li { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
</style>
