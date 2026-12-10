<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { Criterion, JudgeSubmission, Track } from '$lib/types';

	let { eventId, title }: { eventId: string; title: string } = $props();
	let criteria = $state<Criterion[]>([]);
	let submissions = $state<JudgeSubmission[]>([]);
	let tracks = $state<Track[]>([]);
	let entered = $state<Record<string, string[]>>({});
	let scoresBySubmission = $state<Record<string, Record<string, number>>>({});
	let comments = $state<Record<string, string>>({});
	let loading = $state(true);
	let busyId = $state('');
	let error = $state('');
	let message = $state('');

	onMount(async () => {
		try { await load(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function load() {
		const [rubric, projects, trs, ent] = await Promise.all([
			api.criteria(eventId), api.judgeEventSubmissions(eventId), api.tracks(eventId).catch(() => []),
			api.judgeSubmissionTracks(eventId).catch(() => ({} as Record<string, string[]>))
		]);
		criteria = rubric;
		submissions = projects;
		tracks = trs;
		entered = ent;
		scoresBySubmission = Object.fromEntries(projects.map((p) => [p.submission_id,
			Object.fromEntries(criteriaFor(p.submission_id).map((c) => [c.id, p.scores?.[c.id] ?? 5]))]));
		comments = Object.fromEntries(projects.map((p) => [p.submission_id, p.comment ?? '']));
	}

	// Main criteria for everyone, plus each partner challenge the team entered.
	function criteriaFor(submissionId: string) {
		const mine = entered[submissionId] ?? [];
		return criteria.filter((c) => !c.track_id || mine.includes(c.track_id));
	}
	function groupsFor(submissionId: string) {
		const list = criteriaFor(submissionId);
		const ids = [...new Set(list.map((c) => c.track_id ?? ''))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
		return ids.map((id) => {
			const items = list.filter((c) => (c.track_id ?? '') === id);
			const total = items.reduce((s, c) => s + Number(c.weight), 0);
			return { id, name: id ? tracks.find((t) => t.id === id)?.name ?? 'Partner challenge' : 'Main competition', items, total };
		});
	}
	const trackNames = (submissionId: string) => (entered[submissionId] ?? []).map((id) => tracks.find((t) => t.id === id)).filter(Boolean) as Track[];

	async function save(project: JudgeSubmission) {
		busyId = project.submission_id;
		error = '';
		message = '';
		try {
			await api.submitJudgeScore(project.submission_id, scoresBySubmission[project.submission_id], comments[project.submission_id] ?? '');
			await load();
			message = `Scores saved for ${project.team_name}.`;
		} catch (x) { error = errText(x); }
		finally { busyId = ''; }
	}

	async function conflict(project: JudgeSubmission) {
		const reason = prompt(`Declare a conflict of interest for ${project.team_name}. Add a short note for the event organiser if useful.`);
		if (reason === null) return;
		if (!confirm('You will be recused from scoring this team. Continue?')) return;
		busyId = project.submission_id;
		error = '';
		message = '';
		try {
			await api.declareJudgeConflict(project.submission_id, reason.trim());
			await load();
			message = `You are recused from ${project.team_name}.`;
		} catch (x) { error = errText(x); }
		finally { busyId = ''; }
	}
</script>

<div class="page-h">
	<h1 class="h2">Judge submissions</h1>
	<p>{title} · scores are private to you and the event organisers.</p>
</div>

{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
{#if message}<p class="notice ok" role="status">{message}</p>{/if}
{#if loading}
	<div class="loading" role="status"><span class="spinner"></span> Loading scorecards</div>
{:else if !criteria.length}
	<p class="notice warn">The organiser has not added judging criteria yet.</p>
{:else if !submissions.length}
	<p class="empty">There are no submissions left to score. You may have scored all entries or declared a conflict.</p>
{:else}
	<div class="stack">
		{#each submissions as project (project.submission_id)}
			<article class="card stack">
				<div class="row"><div class="grow"><p class="note">{project.team_name}</p><h2 class="h3">{project.title}</h2></div>
					{#if project.judged_at}<span class="tag ok">Scored</span>{:else}<span class="tag grey">Not scored</span>{/if}
				</div>
				<p><b>{project.tagline}</b></p>
				{#if trackNames(project.submission_id).length}
					<div class="tags" aria-label="Tracks entered">{#each trackNames(project.submission_id) as t (t.id)}<span class="tag {t.kind === 'partner' ? 'grey' : ''}">{t.name}</span>{/each}</div>
				{/if}
				{#if project.description}<p class="small prose">{project.description}</p>{/if}
				{#if project.technologies.length}<div class="tags">{#each project.technologies as tech (`${project.submission_id}-${tech}`)}<span class="tag grey">{tech}</span>{/each}</div>{/if}
				<div class="row">
					{#if project.demo_url}<a class="btn sm pri" href={project.demo_url} target="_blank" rel="noopener noreferrer">Open demo</a>{/if}
					{#if project.repository_url}<a class="btn sm" href={project.repository_url} target="_blank" rel="noopener noreferrer">Open repository</a>{/if}
				</div>
				<form class="stack rubric" onsubmit={(event) => { event.preventDefault(); save(project); }}>
					{#each groupsFor(project.submission_id) as g (g.id)}
					<h3 class="h4">{g.id ? `${g.name} (partner challenge)` : 'Rubric score'}</h3>
					{#each g.items as criterion (criterion.id)}
						<div class="criterion">
							<div class="grow"><b>{criterion.name}</b><span class="note">{g.total ? Math.round((Number(criterion.weight) / g.total) * 100) : 0}% of {g.id ? 'this challenge' : 'the score'}</span>{#if criterion.description}<p class="small muted">{criterion.description}</p>{/if}</div>
							<label class="score-label"><span class="sr">{criterion.name} score</span><input aria-label="{criterion.name} score" type="number" min="1" max="10" step="1" required value={scoresBySubmission[project.submission_id]?.[criterion.id] ?? 5}
								oninput={(event) => { scoresBySubmission[project.submission_id][criterion.id] = Number((event.currentTarget as HTMLInputElement).value); }} /><span class="note">/ 10</span></label>
						</div>
					{/each}
					{/each}
					<div class="field"><label for="comment-{project.submission_id}">Feedback for the team <span class="hint">Optional. Organisers see it with your name. When results are published, the team sees it without your name.</span></label><textarea id="comment-{project.submission_id}" rows="3" maxlength="2000" bind:value={comments[project.submission_id]}></textarea></div>
					<div class="row">
						<button class="btn pri" type="submit" disabled={!!busyId}>{busyId === project.submission_id ? 'Saving…' : project.judged_at ? 'Update score' : 'Submit score'}</button>
						<button class="btn ghost" type="button" disabled={!!busyId} onclick={() => conflict(project)}>Declare a conflict</button>
					</div>
				</form>
			</article>
		{/each}
	</div>
{/if}

<style>
	.prose { white-space: pre-line; }
	.rubric { border-top: 1px solid var(--line); padding-top: 14px; }
	.rubric .h4 { font-size: 16px; margin: 6px 0 0; }
	.criterion { display: flex; align-items: center; gap: 20px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.criterion .grow { display: flex; flex-direction: column; gap: 3px; }
	.score-label { display: flex; align-items: center; gap: 6px; }
	.score-label input { width: 76px; text-align: center; }
	@media (max-width: 580px) { .criterion { align-items: flex-start; flex-direction: column; gap: 8px; } }
</style>
