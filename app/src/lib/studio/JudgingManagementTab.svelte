<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { Criterion, JudgeAssignment, JudgeFeedback, JudgingResult, Track, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let judges = $state<JudgeAssignment[]>([]);
	let results = $state<JudgingResult[]>([]);
	let feedback = $state<JudgeFeedback[]>([]);
	let criteria = $state<Criterion[]>([]);
	let partnerTracks = $state<Track[]>([]);
	let trackSel = $state('');
	let email = $state('');
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');

	onMount(async () => {
		try { await load(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});
	async function load() {
		const [assigned, scored, notes, rubric, trs] = await Promise.all([
			api.eventJudges(e.id), api.judgingResults(e.id, trackSel || null), api.eventJudgeFeedback(e.id), api.criteria(e.id), api.tracks(e.id)
		]);
		judges = assigned;
		results = scored;
		feedback = notes;
		criteria = rubric;
		partnerTracks = trs.filter((t) => t.kind === 'partner');
	}
	async function pickTrack(id: string) {
		trackSel = id;
		try { results = await api.judgingResults(e.id, id || null); } catch (x) { error = errText(x); }
	}
	const shownCriteria = $derived(criteria.filter((c) => (c.track_id ?? '') === trackSel));

	async function invite(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		message = '';
		try {
			const response = await api.inviteEventJudge(e.id, email.trim().toLowerCase());
			message = response === 'added'
				? 'Judge access added and an invitation email queued. Delivery requires the email Worker to be configured and deployed.'
				: 'Invitation saved and email queued. Delivery requires the email Worker to be configured and deployed. Judge access starts when they sign in with this email.';
			email = '';
			await load();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function remove(judge: JudgeAssignment) {
		if (!confirm(`Remove judging access for ${judge.full_name || judge.email}?`)) return;
		busy = true;
		error = '';
		message = '';
		try {
			await api.removeEventJudge(e.id, judge.kind, judge.id);
			await load();
			message = 'Judge access removed.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	const assignedCount = $derived(judges.filter((judge) => judge.kind === 'member').length);
</script>

<div class="stack">
	<section class="card stack">
		<div><h2 class="h3">Judges</h2><p class="small muted">Invite judges to this event. Their scorecards are private; organisers see the combined results and private comments.</p></div>
		<form class="row" onsubmit={invite}>
			<div class="field grow"><label for="judge-email">Judge email</label><input id="judge-email" type="email" required bind:value={email} placeholder="judge@example.com" /></div>
			<button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Invite judge'}</button>
		</form>
		{#if judges.length}
			<ul class="judge-list">
				{#each judges as judge (`${judge.kind}-${judge.id}`)}
					<li class="row"><div class="grow"><b>{judge.full_name || judge.email}</b>{#if judge.kind === 'invite'}<span class="tag grey">Invitation pending</span>{/if}<p class="note">{judge.email}</p></div><button class="btn xs ghost" type="button" disabled={busy} onclick={() => remove(judge)}>Remove</button></li>
				{/each}
			</ul>
		{:else}<p class="empty">No judges assigned yet.</p>{/if}
	</section>

	<section class="card stack">
		<div><h2 class="h3">Scores</h2><p class="small muted">Judges score each submitted project against the weighted criteria. The normalised score adjusts for judges who tend to score more strictly or generously. Only organisers see this. Decide and publish outcomes in the Results tab.</p></div>
		{#if partnerTracks.length}
			<div class="seg" role="group" aria-label="Choose a ranking">
				<button type="button" aria-pressed={trackSel === ''} onclick={() => pickTrack('')}>Main competition</button>
				{#each partnerTracks as t (t.id)}<button type="button" aria-pressed={trackSel === t.id} onclick={() => pickTrack(t.id)}>{t.name}</button>{/each}
			</div>
		{/if}
		{#if !results.length}<p class="empty">{trackSel ? 'No submitted projects have entered this challenge yet.' : 'No submitted projects to judge yet.'}</p>
		{:else}
			<div class="scroll"><table class="dtable">
				<thead><tr><th>Rank</th><th class="grow">Project</th><th>Team</th><th class="n">Weighted average</th><th class="n">Normalised score</th><th class="n">Scores</th></tr></thead>
				<tbody>
					{#each results as result, index (result.submission_id)}
						<tr><td data-label="Rank">{result.normalized_score === null ? '—' : index + 1}</td><td data-label="Project"><b>{result.title}</b></td><td data-label="Team">{result.team_name}</td>
							<td class="n" data-label="Weighted average">{result.raw_score === null ? '—' : `${Number(result.raw_score).toFixed(2)} / ${e.score_max ?? 10}`}</td>
							<td class="n" data-label="Normalised score">{result.normalized_score === null ? '—' : Number(result.normalized_score).toFixed(2)}</td><td class="n" data-label="Scores">{result.judge_count} {result.judge_count === 1 ? 'judge' : 'judges'}</td></tr>
						<tr><td colspan="6"><details><summary>Judge feedback ({feedback.filter((item) => item.submission_id === result.submission_id).length})</summary>
							<div class="feedback-list">
								{#each feedback.filter((item) => item.submission_id === result.submission_id) as item (`${item.submission_id}-${item.judge_name}`)}
									<div><b>{item.judge_name}</b><div class="tags">{#each shownCriteria as criterion (criterion.id)}<span class="tag grey">{criterion.name}: {item.scores[criterion.id] ?? '—'}/10</span>{/each}</div>{#if item.comment}<p class="small">{item.comment}</p>{/if}</div>
								{/each}
								{#if !feedback.some((item) => item.submission_id === result.submission_id)}<p class="small muted">No scores yet.</p>{/if}
							</div>
						</details></td></tr>
					{/each}
				</tbody>
			</table></div>
		{/if}
		{#if !assignedCount && results.length}<p class="hint">Invite at least one judge to start scoring.</p>{/if}
	</section>
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status">{message}</p>{/if}
	{#if loading}<p class="small muted" role="status">Refreshing judge assignments and results…</p>{/if}
</div>

<style>
	.judge-list { list-style: none; padding: 0; margin: 0; }
	.judge-list li { border-top: 1px solid var(--line); padding: 10px 0; }
	.judge-list .grow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
	.judge-list .note { width: 100%; }
	.feedback-list { display: grid; gap: 10px; padding: 12px 0; }
	.feedback-list > div { display: grid; gap: 6px; }
</style>
