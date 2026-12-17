<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { isHackathon } from '$lib/hackathonEvent';
	import { HACKATHON } from '$lib/hackathon';
	import { londonMs } from '$lib/hackathonTime';
	import { PREVIEW_TIP } from '$lib/preview.svelte';
	import JudgeBriefing from './JudgeBriefing.svelte';
	import type { Criterion, JudgePair, JudgeSubmission, JudgingMethod, Track, UwlEvent } from '$lib/types';

	// preview: Studio's "View as Judge". Reads through the organiser's own queries, so it shows every submitted
	// project (as if no assignments were set) with nothing scored, and nothing can be saved.
	let { eventId, title, preview = false }: { eventId: string; title: string; preview?: boolean } = $props();
	let ev = $state<UwlEvent | null>(null);
	let filter = $state<'all' | 'todo' | 'done'>('all');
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
	let method = $state<JudgingMethod>('rubric');
	// Highest score per criterion: 10 by default, 5 for HackUWL.
	let max = $state(10);
	let view = $state<'compare' | 'score'>('score');
	let pair = $state<JudgePair | null>(null);
	let skipped = $state<string[]>([]);
	let picking = $state(false);
	const byId = (id: string | null) => submissions.find((p) => p.submission_id === id) ?? null;
	const pairwise = $derived(method !== 'rubric');

	onMount(async () => {
		try { await load(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function load() {
		const [rubric, projects, trs, ent, m, e] = await Promise.all(preview ? previewData() : [
			api.criteria(eventId), api.judgeEventSubmissions(eventId), api.tracks(eventId).catch(() => []),
			api.judgeSubmissionTracks(eventId).catch(() => ({} as Record<string, string[]>)),
			api.judgeEventMethod(eventId).catch(() => 'rubric' as JudgingMethod),
			api.eventById(eventId).catch(() => null)
		] as const);
		ev = e;
		max = e?.score_max ?? 10;
		if (m !== method) view = m === 'rubric' ? 'score' : 'compare';
		method = m;
		criteria = rubric;
		submissions = projects;
		tracks = trs;
		entered = ent;
		// Nothing is picked until the judge chooses: no default score to wave through.
		scoresBySubmission = Object.fromEntries(projects.map((p) => [p.submission_id,
			Object.fromEntries(criteriaFor(p.submission_id).flatMap((c) => (p.scores?.[c.id] != null ? [[c.id, p.scores[c.id]]] : [])))]));
		comments = Object.fromEntries(projects.map((p) => [p.submission_id, p.comment ?? '']));
		if (method !== 'rubric') pair = preview ? previewPair() : await api.judgeNextPair(eventId, skipped);
	}

	// Preview: the organiser's own reads, shaped like a judge's, with nothing scored yet.
	function previewData() {
		return [
			api.criteria(eventId),
			api.eventSubmissions(eventId).then((rows) => rows.filter((r) => r.status === 'submitted').map((r): JudgeSubmission => ({
				submission_id: r.submission_id, team_id: r.team_id, team_name: r.team_name, title: r.title, tagline: r.tagline, description: r.description,
				repository_url: r.repository_url, demo_url: r.demo_url, technologies: r.technologies ?? [], scores: null, comment: null, judged_at: null
			}))),
			api.tracks(eventId).catch(() => [] as Track[]),
			Promise.all([api.eventSubmissions(eventId), api.eventTeamTracks(eventId)]).then(([subs, tt]) =>
				Object.fromEntries(subs.map((s) => [s.submission_id, tt.filter((x) => x.team_id === s.team_id).map((x) => x.track_id)]))).catch(() => ({} as Record<string, string[]>)),
			api.eventById(eventId).then((e) => (e?.judging_method ?? 'rubric') as JudgingMethod).catch(() => 'rubric' as JudgingMethod),
			api.eventById(eventId).catch(() => null)
		] as const;
	}
	function previewPair(): JudgePair {
		const n = submissions.length;
		return { a: submissions[0]?.submission_id ?? null, b: submissions[1]?.submission_id ?? null, done: 0, possible: (n * (n - 1)) / 2 };
	}

	const scoredCount = $derived(submissions.filter((p) => p.judged_at).length);
	const shown = $derived(submissions.filter((p) => (filter === 'todo' ? !p.judged_at : filter === 'done' ? !!p.judged_at : true)));
	// When teams submit: the event's deadline, or HackUWL's from the config.
	const opensAt = $derived(ev?.submission_deadline ?? (ev && isHackathon(ev) ? new Date(londonMs(HACKATHON.times.hackingEnds)).toISOString() : null));
	const notOpenYet = $derived(!!opensAt && Date.now() < Date.parse(opensAt));
	const opensText = $derived(opensAt ? `${new Date(opensAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'Europe/London' })}, ${new Date(opensAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })}` : '');
	const missing = (project: JudgeSubmission) => criteriaFor(project.submission_id).filter((c) => scoresBySubmission[project.submission_id]?.[c.id] == null);

	async function pick(winner: string, loser: string) {
		if (preview) return;
		picking = true;
		error = '';
		message = '';
		try {
			await api.submitJudgeComparison(winner, loser);
			pair = await api.judgeNextPair(eventId, skipped);
		} catch (x) { error = errText(x); }
		finally { picking = false; }
	}
	async function skip() {
		if (!pair?.a || !pair.b) return;
		if (preview) { submissions = [...submissions.slice(1), submissions[0]]; pair = previewPair(); return; }
		skipped = [...skipped, `${pair.a}:${pair.b}`];
		picking = true;
		try { pair = await api.judgeNextPair(eventId, skipped); } catch (x) { error = errText(x); } finally { picking = false; }
	}

	// Main criteria for everyone, plus each partner challenge the team entered.
	function criteriaFor(submissionId: string) {
		const mine = entered[submissionId] ?? [];
		return criteria.filter((c) => (c.track_id ? mine.includes(c.track_id) : method !== 'pairwise'));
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
		if (preview) return;
		const gaps = missing(project);
		if (gaps.length) { error = `Pick a score for ${gaps.map((c) => c.name).join(', ')}.`; message = ''; return; }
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
		if (preview) return;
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
	<p>{title} · {pairwise ? 'your picks and scores are' : 'scores are'} private to you and the event organisers.</p>
</div>

{#if ev && isHackathon(ev)}<div class="brief"><JudgeBriefing /></div>{/if}

{#if method === 'both'}
	<div class="tabsbar" role="tablist" aria-label="Judging">
		<button role="tab" type="button" aria-selected={view === 'compare'} onclick={() => (view = 'compare')}>Head-to-head</button>
		<button role="tab" type="button" aria-selected={view === 'score'} onclick={() => (view = 'score')}>Scorecards</button>
	</div>
{/if}

{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
{#if message}<p class="notice ok" role="status">{message}</p>{/if}
{#if loading}
	<div class="loading" role="status"><span class="spinner"></span> Loading scorecards</div>
{:else if pairwise && view === 'compare'}
	{@const a = byId(pair?.a ?? null)}
	{@const b = byId(pair?.b ?? null)}
	<section class="stack" aria-labelledby="h2h-h">
		<div class="h2h-top">
			<div><h2 class="h3" id="h2h-h">Which project is stronger overall?</h2>
				<p class="small muted">Think about the whole entry against the judging criteria. If they’re too close to call, skip the pair.</p></div>
			{#if pair}<span class="tag" aria-live="polite">{pair.done} of {pair.possible} pairs compared</span>{/if}
		</div>
		{#if submissions.length < 2}
			<p class="empty">Head-to-head needs at least two submitted projects you can judge.</p>
		{:else if !a || !b}
			<p class="empty">You’ve compared every pair you can. Thank you. {#if skipped.length}<button class="btn sm" type="button" onclick={() => { skipped = []; load(); }}>Show skipped pairs again</button>{/if}</p>
		{:else}
			<div class="pair">
				{#each [[a, b], [b, a]] as [p, other] (p.submission_id)}
					<article class="card stack side">
						<div><p class="note">{p.team_name}</p><h3 class="h3">{p.title}</h3>{#if p.tagline}<p class="small"><b>{p.tagline}</b></p>{/if}</div>
						{#if p.description}<p class="small prose clamp">{p.description}</p>{/if}
						{#if p.technologies.length}<div class="tags">{#each p.technologies as tech (`${p.submission_id}-${tech}`)}<span class="tag grey">{tech}</span>{/each}</div>{/if}
						<div class="row">
							{#if p.demo_url}<a class="btn sm" href={p.demo_url} target="_blank" rel="noopener noreferrer">Open demo</a>{/if}
							{#if p.repository_url}<a class="btn sm" href={p.repository_url} target="_blank" rel="noopener noreferrer">Open repository</a>{/if}
						</div>
						<button class="btn pri choose" type="button" data-write disabled={picking || preview} title={preview ? PREVIEW_TIP : undefined} onclick={() => pick(p.submission_id, other.submission_id)}>{p.title} is stronger</button>
					</article>
				{/each}
			</div>
			<div class="row center"><button class="btn ghost" type="button" disabled={picking} onclick={skip}>Too close to call, skip</button></div>
		{/if}
	</section>
{:else if !criteria.length && !pairwise}
	<p class="notice warn">The organiser has not added judging criteria yet.</p>
{:else if !submissions.length && notOpenYet}
	<div class="empty soon"><b>Projects appear here when teams submit ({opensText}).</b> You can read the criteria now.</div>
{:else if !submissions.length}
	<p class="empty">There are no submissions left to score. You may have scored all entries or declared a conflict.</p>
{:else}
	<section class="card stack progress" aria-labelledby="prog-h">
		<div class="row"><h2 class="h4 grow" id="prog-h"><b>{scoredCount} of {submissions.length}</b> scored</h2>
			<div class="seg" role="group" aria-label="Show">
				<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
				<button type="button" aria-pressed={filter === 'todo'} onclick={() => (filter = 'todo')}>Not scored</button>
				<button type="button" aria-pressed={filter === 'done'} onclick={() => (filter = 'done')}>Scored</button>
			</div>
		</div>
		<div class="bar" role="progressbar" aria-label="Projects scored" aria-valuemin="0" aria-valuemax={submissions.length} aria-valuenow={scoredCount}><i style="width:{submissions.length ? (scoredCount / submissions.length) * 100 : 0}%"></i></div>
	</section>
	{#if !shown.length}<p class="empty">{filter === 'todo' ? 'You’ve scored every project. Thank you.' : 'Nothing scored yet.'}</p>{/if}
	{#if method === 'pairwise'}<p class="small muted">The main competition is judged head-to-head. Here you can score partner challenges and leave written feedback for each team.</p>{/if}
	<div class="stack">
		{#each shown as project (project.submission_id)}
			{@const feedbackOnly = !criteriaFor(project.submission_id).length}
			<article class="card stack">
				<div class="row"><div class="grow"><p class="note">{project.team_name}</p><h2 class="h3">{project.title}</h2></div>
					{#if project.judged_at}<span class="tag ok">{feedbackOnly ? 'Feedback saved' : 'Scored'}</span>{:else}<span class="tag grey">{feedbackOnly ? 'No feedback yet' : 'Not scored'}</span>{/if}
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
							<div class="scale" role="radiogroup" aria-label="{criterion.name} score" style="--n:{Math.min(max, 5)}">
								{#each Array.from({ length: max }, (_, n) => n + 1) as n (n)}
									<label class="pip"><input type="radio" name="s-{project.submission_id}-{criterion.id}" value={n}
										checked={scoresBySubmission[project.submission_id]?.[criterion.id] === n}
										onchange={() => { scoresBySubmission[project.submission_id][criterion.id] = n; }} /><span>{n}</span></label>
								{/each}
							</div>
						</div>
					{/each}
					{/each}
					<div class="field"><label for="comment-{project.submission_id}">Feedback for the team <span class="hint">Optional. Organisers see it with your name. When results are published, the team sees it without your name.</span></label><textarea id="comment-{project.submission_id}" rows="3" maxlength="2000" bind:value={comments[project.submission_id]}></textarea></div>
					<div class="row savebar">
						<button class="btn pri" type="submit" disabled={!!busyId || preview} title={preview ? PREVIEW_TIP : undefined}>{busyId === project.submission_id ? 'Saving…' : feedbackOnly ? 'Save feedback' : project.judged_at ? 'Update score' : 'Submit score'}</button>
						{#if !feedbackOnly && missing(project).length}<span class="note">{missing(project).length} to score</span>{/if}
						<button class="btn ghost" type="button" data-write disabled={!!busyId || preview} title={preview ? PREVIEW_TIP : undefined} onclick={() => conflict(project)}>Declare a conflict</button>
					</div>
				</form>
			</article>
		{/each}
	</div>
{/if}

<style>
	.prose { white-space: pre-line; }
	.h2h-top { display: flex; justify-content: space-between; gap: 12px 20px; align-items: flex-start; flex-wrap: wrap; }
	.h2h-top .h3 { margin: 0 0 4px; }
	.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
	.side { align-content: start; }
	.side .h3 { margin: 2px 0 4px; }
	.clamp { display: -webkit-box; -webkit-line-clamp: 8; line-clamp: 8; -webkit-box-orient: vertical; overflow: hidden; }
	.choose { margin-top: auto; width: 100%; }
	.center { justify-content: center; }
	@media (max-width: 720px) { .pair { grid-template-columns: minmax(0, 1fr); } }
	.rubric { border-top: 1px solid var(--line); padding-top: 14px; }
	.rubric .h4 { font-size: 16px; margin: 6px 0 0; }
	.criterion { display: flex; align-items: center; gap: 20px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.criterion .grow { display: flex; flex-direction: column; gap: 3px; }
	.brief { margin-bottom: 20px; }
	.soon { display: block; }
	.progress { margin-bottom: 16px; gap: 10px; }
	.progress .h4 { font-size: 16px; margin: 0; font-weight: 500; }
	/* Score buttons: native radios drawn as one segmented control; 48px targets for judges on phones. */
	.scale { flex: none; display: grid; grid-template-columns: repeat(var(--n), 48px); border: 1px solid var(--line2); border-radius: 12px; overflow: hidden; }
	.pip { position: relative; display: block; margin: 0; cursor: pointer; }
	.pip + .pip { border-left: 1px solid var(--line2); }
	.pip:nth-child(5n + 6) { border-left: 0; }
	.pip:nth-child(n + 6) { border-top: 1px solid var(--line2); }
	.pip input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
	.pip span { display: flex; align-items: center; justify-content: center; height: 48px; font-weight: 600; font-size: 17px; font-variant-numeric: tabular-nums; color: var(--ink); background: var(--card); }
	.pip:hover span { background: var(--surf); }
	.pip input:checked + span { background: var(--blue); color: #fff; }
	.pip input:focus-visible + span { outline: 3px solid var(--focus, var(--blue)); outline-offset: -3px; }
	/* The save button stays in reach while a judge scrolls a long scorecard on a phone. */
	.savebar { position: sticky; bottom: 0; z-index: 2; background: var(--card); padding: 12px 0; margin-bottom: -12px; border-top: 1px solid var(--line); }
	@media (max-width: 580px) {
		.criterion { align-items: stretch; flex-direction: column; gap: 10px; }
		.scale { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
		.pip span { height: 52px; font-size: 18px; }
		.savebar .btn.pri { flex: 1; }
	}
</style>
