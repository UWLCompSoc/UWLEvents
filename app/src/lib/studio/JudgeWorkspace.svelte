<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { isHackathon } from '$lib/hackathonEvent';
	import { HACKATHON } from '$lib/hackathon';
	import { londonMs } from '$lib/hackathonTime';
	import { PREVIEW_TIP } from '$lib/preview.svelte';
	import { photoUrl } from '$lib/photos';
	import { youtubeEmbed, youtubeId } from '$lib/projectLinks';
	import Avatar from '$lib/components/Avatar.svelte';
	import MemberCards from '$lib/components/MemberCards.svelte';
	import { asMemberCards } from '$lib/profileLinks';
	import { plural } from '$lib/format';
	import JudgeBriefing from './JudgeBriefing.svelte';
	import type { Criterion, JudgePair, JudgeSubmission, JudgingMethod, Track, UwlEvent } from '$lib/types';

	// preview: Studio's "View as Judge". Reads through the organiser's own queries, so it shows every submitted
	// project (as if no assignments were set) with nothing scored, and nothing can be saved.
	// Projects are cards; one opens in a sheet (full screen on phones, a side panel on wider screens) at
	// ?team=<team id>, so the link can be shared and the back button closes it.
	let { eventId, title, preview = false }: { eventId: string; title: string; preview?: boolean } = $props();
	let ev = $state<UwlEvent | null>(null);
	let filter = $state<'all' | 'todo' | 'done'>('all');
	let trackFilter = $state('');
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
	// The briefing starts open until the judge has scored something.
	let briefOpen = $state(true);
	let dlg = $state<HTMLDialogElement | null>(null);
	// Opened from a card (so Back closes it), and the cards Previous/Next walk through.
	let pushed = false;
	let navIds = $state<string[]>([]);
	const byId = (id: string | null) => submissions.find((p) => p.submission_id === id) ?? null;
	const pairwise = $derived(method !== 'rubric');

	onMount(async () => {
		try { await load(); briefOpen = !submissions.some((p) => p.judged_at); }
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
		submissions = projects.map((p) => ({ ...p, members: asMemberCards(p.members), technologies: p.technologies ?? [] }));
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
				submission_id: r.submission_id, team_id: r.team_id, team_name: r.team_name, logo_path: r.logo_path ?? null, members: asMemberCards(r.members),
				track_id: r.track_id ?? null, title: r.title, tagline: r.tagline, description: r.description,
				repository_url: r.repository_url, demo_url: r.demo_url, live_url: r.live_url ?? '', repo_unreachable: !!r.repo_unreachable,
				technologies: r.technologies ?? [], conflict: false, scores: null, comment: null, judged_at: null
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

	// ---- filters ----
	const mainTracks = $derived(tracks.filter((t) => t.kind === 'main'));
	const scorable = $derived(submissions.filter((p) => !p.conflict));
	const scoredCount = $derived(scorable.filter((p) => p.judged_at).length);
	const statusOk = (p: JudgeSubmission) => (filter === 'todo' ? !p.judged_at && !p.conflict : filter === 'done' ? !!p.judged_at : true);
	const byStatus = $derived(submissions.filter(statusOk));
	const shown = $derived(byStatus.filter((p) => !trackFilter || p.track_id === trackFilter));
	const trackCount = (id: string) => byStatus.filter((p) => p.track_id === id).length;
	const trackName = (id: string | null) => tracks.find((t) => t.id === id)?.name ?? '';

	// When teams submit: the event's deadline, or HackUWL's from the config.
	const opensAt = $derived(ev?.submission_deadline ?? (ev && isHackathon(ev) ? new Date(londonMs(HACKATHON.times.hackingEnds)).toISOString() : null));
	const notOpenYet = $derived(!!opensAt && Date.now() < Date.parse(opensAt));
	const opensText = $derived(opensAt ? `${new Date(opensAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'Europe/London' })}, ${new Date(opensAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })}` : '');
	const missing = (project: JudgeSubmission) => criteriaFor(project.submission_id).filter((c) => scoresBySubmission[project.submission_id]?.[c.id] == null);

	// The judge's own saved score: the weighted average of their main-criteria scores.
	function ownScore(p: JudgeSubmission): string | null {
		if (!p.scores) return null;
		const main = criteria.filter((c) => !c.track_id && p.scores?.[c.id] != null);
		const w = main.reduce((s, c) => s + Number(c.weight), 0);
		if (!w) return null;
		return (main.reduce((s, c) => s + Number(p.scores![c.id]) * Number(c.weight), 0) / w).toFixed(1);
	}
	function status(p: JudgeSubmission): { text: string; cls: string } {
		if (p.conflict) return { text: 'Conflict', cls: 'warn' };
		const feedbackOnly = !criteriaFor(p.submission_id).length;
		if (!p.judged_at) return { text: feedbackOnly ? 'No feedback yet' : 'Not scored', cls: 'grey' };
		const s = ownScore(p);
		return { text: feedbackOnly || !s ? (feedbackOnly ? 'Feedback saved' : 'Scored') : `Scored ${s}`, cls: 'ok' };
	}

	// ---- the detail sheet ----
	const selectedTeam = $derived(page.url.searchParams.get('team'));
	const selected = $derived(selectedTeam ? submissions.find((p) => p.team_id === selectedTeam) ?? null : null);
	const nav = $derived(navIds.length ? navIds : shown.map((p) => p.team_id));
	const navAt = $derived(selected ? nav.indexOf(selected.team_id) : -1);
	const embed = $derived(selected ? youtubeId(selected.demo_url) : null);

	const urlFor = (team: string | null) => {
		const u = new URL(page.url);
		if (team) u.searchParams.set('team', team);
		else u.searchParams.delete('team');
		return u;
	};
	function openCard(p: JudgeSubmission, event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
		pushed = true;
		navIds = shown.map((x) => x.team_id);
		message = '';
		error = '';
	}
	function closeSheet() {
		if (pushed) { pushed = false; history.back(); }
		else goto(urlFor(null), { replaceState: true, noScroll: true, keepFocus: true });
	}
	function step(by: number) {
		const next = nav[navAt + by];
		if (!next) return;
		message = '';
		error = '';
		goto(urlFor(next), { replaceState: true, noScroll: true, keepFocus: true });
		dlg?.scrollTo({ top: 0 });
	}
	let lastTeam = '';
	$effect(() => {
		if (!dlg) return;
		if (selected && !dlg.open) { lastTeam = selected.team_id; dlg.showModal(); dlg.scrollTo({ top: 0 }); }
		else if (!selected && dlg.open) dlg.close();
		if (selected) lastTeam = selected.team_id;
	});
	function onClosed() {
		navIds = [];
		document.getElementById(`card-${lastTeam}`)?.focus();
		// Closed some other way (Escape is handled below): keep the address in step.
		if (selectedTeam) closeSheet();
	}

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
	const partnerTracks = (submissionId: string) => (entered[submissionId] ?? []).map((id) => tracks.find((t) => t.id === id)).filter((t) => t && t.kind === 'partner') as Track[];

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
			message = `Score saved for ${project.team_name}.`;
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

{#if ev && isHackathon(ev)}<div class="brief">{#key loading}<JudgeBriefing collapsible open={briefOpen} />{/key}</div>{/if}

{#if method === 'both'}
	<div class="tabsbar" role="tablist" aria-label="Judging">
		<button role="tab" type="button" aria-selected={view === 'compare'} onclick={() => (view = 'compare')}>Head-to-head</button>
		<button role="tab" type="button" aria-selected={view === 'score'} onclick={() => (view = 'score')}>Scorecards</button>
	</div>
{/if}

{#if !selected}
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status">{message}</p>{/if}
{/if}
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
							{#if p.live_url}<a class="btn sm" href={p.live_url} target="_blank" rel="noopener noreferrer">Open live site</a>{/if}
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
	<p class="empty">There are no submissions to score yet.</p>
{:else}
	<section class="card stack progress" aria-labelledby="prog-h">
		<div class="row"><h2 class="h4 grow" id="prog-h"><b>{scoredCount} of {scorable.length}</b> scored</h2>
			<div class="seg" role="group" aria-label="Show">
				<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>All</button>
				<button type="button" aria-pressed={filter === 'todo'} onclick={() => (filter = 'todo')}>Not scored</button>
				<button type="button" aria-pressed={filter === 'done'} onclick={() => (filter = 'done')}>Scored</button>
			</div>
		</div>
		<div class="bar" role="progressbar" aria-label="Projects scored" aria-valuemin="0" aria-valuemax={scorable.length} aria-valuenow={scoredCount}><i style="width:{scorable.length ? (scoredCount / scorable.length) * 100 : 0}%"></i></div>
		{#if mainTracks.length}
			<div class="seg tracks" role="group" aria-label="Track">
				<button type="button" aria-pressed={!trackFilter} onclick={() => (trackFilter = '')}>All <span class="n">{byStatus.length}</span></button>
				{#each mainTracks as t (t.id)}
					<button type="button" aria-pressed={trackFilter === t.id} onclick={() => (trackFilter = t.id)}>{t.name} <span class="n">{trackCount(t.id)}</span></button>
				{/each}
			</div>
		{/if}
	</section>
	{#if method === 'pairwise'}<p class="small muted">The main competition is judged head-to-head. Here you can score partner challenges and leave written feedback for each team.</p>{/if}
	{#if !shown.length}
		<p class="empty">{filter === 'todo' ? 'Nothing left to score here. Thank you.' : filter === 'done' ? 'Nothing scored here yet.' : 'No projects in this track.'}</p>
	{:else}
		<ul class="cards" aria-label="Projects">
			{#each shown as p (p.submission_id)}
				{@const st = status(p)}
				<li>
					<a class="pcard" id="card-{p.team_id}" href="?team={p.team_id}" data-sveltekit-noscroll data-sveltekit-keepfocus onclick={(event) => openCard(p, event)}>
						<span class="ph"><Avatar name={p.team_name} size="sm" square src={photoUrl('team-logos', p.logo_path)} /><span class="tn">{p.team_name}</span></span>
						<b class="pt">{p.title}</b>
						{#if p.tagline}<span class="pp">{p.tagline}</span>{/if}
						<span class="pf">
							{#if trackName(p.track_id)}<span class="tag">{trackName(p.track_id)}</span>{/if}
							{#if p.members.length}<span class="tag grey">{plural(p.members.length, 'member')}</span>{/if}
							<span class="tag {st.cls}">{st.text}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<dialog class="sheet" bind:this={dlg} aria-labelledby="sheet-title" oncancel={(event) => { event.preventDefault(); closeSheet(); }} onclose={onClosed}
	onclick={(event) => { if (event.target === dlg) closeSheet(); }}>
	{#if selected}
		{@const p = selected}
		{@const st = status(p)}
		{@const feedbackOnly = !criteriaFor(p.submission_id).length}
		<div class="sh-top">
			<button class="btn sm ghost" type="button" onclick={closeSheet}>Close</button>
			<span class="small muted prog"><b>{scoredCount} of {scorable.length}</b> scored</span>
			<span class="navbtns">
				<button class="btn sm" type="button" disabled={navAt <= 0} onclick={() => step(-1)}>Previous</button>
				<button class="btn sm" type="button" disabled={navAt < 0 || navAt >= nav.length - 1} onclick={() => step(1)}>Next</button>
			</span>
		</div>
		<div class="sh-body stack">
			<div class="who"><Avatar name={p.team_name} size="sm" square src={photoUrl('team-logos', p.logo_path)} /><span>{p.team_name}</span></div>
			<div>
				<h2 class="h2 st" id="sheet-title">{p.title}</h2>
				{#if p.tagline}<p class="pitch">{p.tagline}</p>{/if}
			</div>
			<div class="tags">
				{#if trackName(p.track_id)}<span class="tag">{trackName(p.track_id)}</span>{/if}
				{#each partnerTracks(p.submission_id) as t (t.id)}<span class="tag grey">{t.name}</span>{/each}
				<span class="tag {st.cls}">{st.text}</span>
			</div>

			{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
			{#if message}<p class="notice ok" role="status">{message}</p>{/if}

			<div class="links">
				{#if p.live_url}<a class="btn pri big" href={p.live_url} target="_blank" rel="noopener noreferrer">Live site</a>{/if}
				{#if p.repository_url}<a class="btn big" href={p.repository_url} target="_blank" rel="noopener noreferrer">Repository</a>{/if}
				{#if p.demo_url}<a class="btn big" href={p.demo_url} target="_blank" rel="noopener noreferrer">Demo video</a>{/if}
			</div>
			{#if p.repo_unreachable}<p class="notice warn small">When the team submitted, we couldn’t open this repository without signing in. It may be private.</p>{/if}
			{#if embed}
				<div class="video"><iframe src={youtubeEmbed(embed)} title="Demo video: {p.title}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
					allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
			{/if}

			{#if p.description}<section><h3 class="h4">About the project</h3><p class="prose">{p.description}</p></section>{/if}
			{#if p.technologies.length}<section><h3 class="h4">Technologies</h3><div class="tags">{#each p.technologies as tech (`${p.submission_id}-${tech}`)}<span class="tag grey">{tech}</span>{/each}</div></section>{/if}
			{#if p.members.length}
				<!-- Shown even with a conflict: seeing who is in the team is how a judge spots one. No emails. -->
				<section><h3 class="h4">Team <span class="muted small">({plural(p.members.length, 'member')})</span></h3><MemberCards members={p.members} label="Members of {p.team_name}" /></section>
			{/if}

			{#if p.conflict}
				<p class="notice">You declared a conflict of interest for this team, so you won’t score it.</p>
			{:else}
				<form class="stack rubric" onsubmit={(event) => { event.preventDefault(); save(p); }}>
					<h3 class="h3">Your score</h3>
					{#each groupsFor(p.submission_id) as g (g.id)}
						{#if g.id}<h4 class="h4">{g.name} (partner challenge)</h4>{/if}
						{#each g.items as criterion (criterion.id)}
							<div class="criterion">
								<div class="grow"><b>{criterion.name}</b><span class="note">{g.total ? Math.round((Number(criterion.weight) / g.total) * 100) : 0}% of {g.id ? 'this challenge' : 'the score'}</span>{#if criterion.description}<p class="small muted">{criterion.description}</p>{/if}</div>
								<div class="scale" role="radiogroup" aria-label="{criterion.name} score" style="--n:{Math.min(max, 5)}">
									{#each Array.from({ length: max }, (_, n) => n + 1) as n (n)}
										<label class="pip"><input type="radio" name="s-{p.submission_id}-{criterion.id}" value={n}
											checked={scoresBySubmission[p.submission_id]?.[criterion.id] === n}
											onchange={() => { scoresBySubmission[p.submission_id][criterion.id] = n; }} /><span>{n}</span></label>
									{/each}
								</div>
							</div>
						{/each}
					{/each}
					<div class="field"><label for="comment-{p.submission_id}">Feedback for the team <span class="hint">Optional. Organisers see it with your name. When results are published, the team sees it without your name.</span></label><textarea id="comment-{p.submission_id}" rows="3" maxlength="2000" bind:value={comments[p.submission_id]}></textarea></div>
					<div class="row savebar">
						<button class="btn pri" type="submit" disabled={!!busyId || preview} title={preview ? PREVIEW_TIP : undefined}>{busyId === p.submission_id ? 'Saving…' : feedbackOnly ? 'Save feedback' : p.judged_at ? 'Update score' : 'Submit score'}</button>
						{#if !feedbackOnly && missing(p).length}<span class="note">{missing(p).length} to score</span>{/if}
						<button class="btn ghost" type="button" data-write disabled={!!busyId || preview} title={preview ? PREVIEW_TIP : undefined} onclick={() => conflict(p)}>Declare a conflict</button>
					</div>
				</form>
			{/if}
		</div>
	{/if}
</dialog>

<style>
	.prose { white-space: pre-line; margin: 0; }
	.h2h-top { display: flex; justify-content: space-between; gap: 12px 20px; align-items: flex-start; flex-wrap: wrap; }
	.h2h-top .h3 { margin: 0 0 4px; }
	.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
	.side { align-content: start; }
	.side .h3 { margin: 2px 0 4px; }
	.clamp { display: -webkit-box; -webkit-line-clamp: 8; line-clamp: 8; -webkit-box-orient: vertical; overflow: hidden; }
	.choose { margin-top: auto; width: 100%; }
	.center { justify-content: center; }
	@media (max-width: 720px) { .pair { grid-template-columns: minmax(0, 1fr); } }
	.brief { margin-bottom: 20px; }
	.soon { display: block; }
	.progress { margin-bottom: 16px; gap: 12px; }
	.progress .h4 { font-size: 16px; margin: 0; font-weight: 500; }
	.tracks .n { margin-left: 4px; font-weight: 500; color: var(--mute); font-variant-numeric: tabular-nums; }
	.tracks button[aria-pressed='true'] .n { color: inherit; }

	/* Cards: one column on phones, two or three on wider screens. */
	.cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 14px; }
	.cards li { display: flex; }
	.pcard { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); text-decoration: none; min-width: 0; }
	.pcard:hover { border-color: var(--line2); background: var(--surf); }
	.pcard:focus-visible { outline: 3px solid var(--focus, var(--blue)); outline-offset: 2px; }
	.ph { display: flex; align-items: center; gap: 10px; min-width: 0; }
	.tn { font-size: 14px; color: var(--mute); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.pt { font-size: 18px; line-height: 1.25; font-stretch: 88%; letter-spacing: -0.01em; overflow-wrap: anywhere; }
	.pp { font-size: 14px; color: var(--ink); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
	.pf { margin-top: auto; padding-top: 4px; display: flex; flex-wrap: wrap; gap: 6px; }
	.pf .tag { white-space: normal; }

	/* The sheet: a side panel on wide screens, full screen on phones. It scrolls; its top bar and save row stay put. */
	.sheet { position: fixed; inset: 0 0 0 auto; margin: 0; width: min(760px, 100vw); max-width: 100vw; height: 100dvh; max-height: 100dvh; padding: 0; border: 0; border-left: 1px solid var(--line); background: var(--card); color: var(--ink); overflow-y: auto; overscroll-behavior: contain; }
	.sheet::backdrop { background: rgb(9 20 33 / 0.45); }
	:global(html:has(dialog.sheet[open])) { overflow: hidden; }
	.sh-top { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; gap: 10px; padding: 10px 20px; background: var(--card); border-bottom: 1px solid var(--line); }
	.sh-top .prog { flex: 1; text-align: center; }
	.navbtns { display: flex; gap: 6px; }
	.sh-body { padding: 20px 24px 0; }
	.who { display: flex; align-items: center; gap: 10px; color: var(--mute); font-weight: 600; }
	.st { margin: 0; overflow-wrap: anywhere; }
	.pitch { margin: 6px 0 0; font-size: 17px; }
	.links { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
	.big { min-height: 52px; justify-content: center; font-size: 16px; }
	.video { position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: #000; }
	.video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
	.sh-body section .h4 { font-size: 15px; margin: 0 0 6px; }
	.rubric { border-top: 1px solid var(--line); padding-top: 16px; }
	.rubric > .h3 { margin: 0; }
	.rubric .h4 { font-size: 16px; margin: 6px 0 0; }
	.criterion { display: flex; align-items: center; gap: 20px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.criterion .grow { display: flex; flex-direction: column; gap: 3px; }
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
	.savebar { position: sticky; bottom: 0; z-index: 2; background: var(--card); padding: 12px 0 16px; border-top: 1px solid var(--line); }
	@media (max-width: 760px) {
		.sheet { border-left: 0; }
	}
	@media (max-width: 580px) {
		.sh-top { padding: 8px 12px; }
		.sh-top .prog { font-size: 13px; }
		.sh-body { padding: 16px 16px 0; }
		.criterion { align-items: stretch; flex-direction: column; gap: 10px; }
		.scale { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
		.pip span { height: 52px; font-size: 18px; }
		.savebar { flex-wrap: wrap; row-gap: 8px; }
		.savebar .btn.pri { flex: 1 1 100%; min-height: 48px; }
		.savebar .btn.ghost { margin-left: auto; }
	}
	@media (max-width: 400px) {
		.sh-top { flex-wrap: wrap; row-gap: 6px; }
		.sh-top .navbtns { margin-left: auto; }
		.sh-top .prog { order: 3; flex-basis: 100%; text-align: left; }
	}
</style>
