<script lang="ts">
	// Every submitted team gets an outcome. Publishing tells each team their result and releases judges' comments.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { OUTCOMES, ordinal } from '$lib/competition';
	import { fDate, fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { JudgeComparison, JudgingResult, Outcome, TeamResultRow, Track, UwlEvent } from '$lib/types';
	import { bradleyTerry, zScores } from '$lib/bradleyTerry';
	import { isHackathon } from '$lib/hackathonEvent';

	// readOnly: lecturers see the ranking and outcomes but can't change or publish them.
	let { e, onchange, readOnly = false }: { e: UwlEvent; onchange: (ev: UwlEvent) => void; readOnly?: boolean } = $props();
	const outcomeText = (o: TeamResultRow | undefined) =>
		!o ? 'Not decided' : o.outcome === 'winner' ? (o.placement ? `Winner, ${ordinal(o.placement)}` : 'Winner') : (OUTCOMES.find((x) => x.key === o.outcome)?.label ?? o.outcome);

	type Ranked = JudgingResult & { team_id: string };
	let main = $state<Ranked[]>([]);
	let partnerTracks = $state<Track[]>([]);
	let partnerRanks = $state<Record<string, Ranked[]>>({});
	let outcomes = $state<TeamResultRow[]>([]);
	let picks = $state<JudgeComparison[]>([]);
	const method = $derived(e.judging_method ?? 'rubric');
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');

	async function load() {
		const [m, trs, res, cmp] = await Promise.all([api.judgingResults(e.id), api.tracks(e.id), api.eventTeamResults(e.id),
			(e.judging_method ?? 'rubric') === 'rubric' ? Promise.resolve([]) : api.eventJudgeComparisons(e.id)]);
		main = m;
		picks = cmp;
		outcomes = res;
		partnerTracks = trs.filter((t) => t.kind === 'partner');
		const ranks = await Promise.all(partnerTracks.map((t) => api.judgingResults(e.id, t.id)));
		partnerRanks = Object.fromEntries(partnerTracks.map((t, i) => [t.id, ranks[i]]));
	}
	onMount(async () => {
		try { await load(); } catch (x) { error = errText(x); } finally { loading = false; }
	});

	// The main ranking follows the judging method. "Both" averages the standardised rubric and head-to-head scores.
	const ranked = $derived.by(() => {
		const bt = bradleyTerry(main.map((r) => r.submission_id), picks);
		const h2h = main.map((r) => { const x = bt.get(r.submission_id); return x && x.wins + x.losses ? x.score : null; });
		const rub = main.map((r) => (r.normalized_score === null ? null : Number(r.normalized_score)));
		const [zr, zh] = [zScores(rub), zScores(h2h)];
		return main
			.map((r, i) => {
				const both = [zr[i], zh[i]].filter((v): v is number => v !== null);
				const key = method === 'rubric' ? rub[i] : method === 'pairwise' ? h2h[i] : both.length ? both.reduce((a, b) => a + b, 0) / both.length : null;
				const x = bt.get(r.submission_id);
				return { ...r, key, wins: x?.wins ?? 0, losses: x?.losses ?? 0 };
			})
			.sort((a, b) => (a.key === null ? 1 : 0) - (b.key === null ? 1 : 0) || (b.key ?? 0) - (a.key ?? 0) || a.team_name.localeCompare(b.team_name));
	});
	const rankNote = $derived(method === 'pairwise' ? `Ranked by head-to-head picks (Bradley-Terry), from ${picks.length} comparison${picks.length === 1 ? '' : 's'}.`
		: method === 'both' ? `Ranked by rubric scores and head-to-head picks combined, from ${picks.length} comparison${picks.length === 1 ? '' : 's'}.`
		: 'Ranked by normalised judges’ score.');

	const find = (team: string, track: string | null) => outcomes.find((o) => o.team_id === team && (o.track_id ?? null) === track);
	const published = $derived(!!e.results_published_at);
	const winners = $derived(outcomes.filter((o) => !o.track_id && o.outcome === 'winner').length);
	const decided = $derived(main.filter((r) => find(r.team_id, null)).length);

	async function setOutcome(team: string, track: string | null, value: string, placement: number | null = null) {
		busy = true;
		try {
			const o = (value || null) as Outcome | null;
			await api.setTeamResult(e.id, team, track, o, o === 'winner' ? placement ?? find(team, track)?.placement ?? null : null);
			outcomes = await api.eventTeamResults(e.id);
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}

	async function publish(on: boolean) {
		const undecided = main.length - decided;
		const msg = on
			? `Publish results now?${undecided ? ` ${undecided} team${undecided === 1 ? '' : 's'} without an outcome will be marked “Not placed”.` : ''} Every team member is emailed once, and judges’ comments are shared with each team (without judges’ names). Winners and shortlisted teams appear on the public event page.`
			: 'Hide the results again? Teams can no longer see their outcome or feedback. Emails already sent can’t be recalled.';
		if (!confirm(msg)) return;
		busy = true;
		try {
			const sent = await api.publishResults(e.id, on);
			onchange((await api.eventById(e.id)) ?? e);
			outcomes = await api.eventTeamResults(e.id);
			toast(on ? (sent ? `Results published. ${sent} email${sent === 1 ? '' : 's'} queued.` : 'Results published.') : 'Results hidden');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

<div class="stack">
	<section class="card publish" class:live={published}>
		<div class="grow">
			<h2 class="h3">{published ? 'Results are published' : 'Results are not published yet'}</h2>
			<p class="small muted">
				{#if published}Published {fDate(e.results_published_at!)} at {fTime(e.results_published_at!)}. Teams see their outcome and feedback on their hackathon home.
				{:else}Choose an outcome for each team, then publish. Every submitted team hears back, not just the winners.{/if}
				{#if isHackathon(e)}{#if published}<a href="/leaderboard">Open the leaderboard</a>.{:else}<a href="/leaderboard">See the draft ranking</a> to pick the top 3 finalists for the demos.{/if}{/if}
			</p>
		</div>
		<div class="row">
			<span class="tag">{decided} of {main.length} decided</span>
			{#if winners}<span class="tag wine">{winners} winner{winners === 1 ? '' : 's'}</span>{/if}
			{#if !readOnly}
				{#if published}
					<button class="btn sm" type="button" disabled={busy} onclick={() => publish(false)}>Unpublish</button>
				{:else}
					<button class="btn sm pri" type="button" disabled={busy || !main.length} onclick={() => publish(true)}>Publish results</button>
				{/if}
			{/if}
		</div>
	</section>

	{#if error}<p class="notice bad" role="alert">{error}</p>
	{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading results</p>
	{:else if !main.length}<p class="empty">No submitted projects yet. Results open once teams submit.</p>
	{:else}
		<section class="card stack" aria-labelledby="main-h">
			<div><h2 class="h3" id="main-h">Main competition</h2><p class="small muted">{rankNote} Give winners a place (1st, 2nd, 3rd) if you award places.</p></div>
			<div class="scroll"><table class="dtable">
				<thead><tr><th>Rank</th><th class="grow">Team and project</th><th class="n">Score</th><th>Outcome</th><th>Place</th></tr></thead>
				<tbody>
					{#each ranked as r, i (r.submission_id)}
						{@const o = find(r.team_id, null)}
						<tr>
							<td data-label="Rank">{r.key === null ? '–' : i + 1}</td>
							<td data-label="Team and project"><b>{r.team_name}</b><span class="note">{r.title || 'Untitled project'}</span></td>
							<td class="n" data-label="Score">
								{#if method !== 'pairwise'}<span class="sc">{r.raw_score === null ? 'Not scored' : `${Number(r.raw_score).toFixed(2)} / ${e.score_max ?? 10}`}</span>{/if}
								{#if method !== 'rubric'}<span class="sc">{r.wins + r.losses ? `Won ${r.wins} of ${r.wins + r.losses}` : 'Not compared'}</span>{/if}
							</td>
							<td data-label="Outcome">
								{#if readOnly}{outcomeText(o)}{:else}
								<select aria-label="Outcome for {r.team_name}" value={o?.outcome ?? ''} disabled={busy} onchange={(ev) => setOutcome(r.team_id, null, ev.currentTarget.value)}>
									<option value="">Not decided</option>
									{#each OUTCOMES as x (x.key)}<option value={x.key}>{x.label}</option>{/each}
								</select>{/if}
							</td>
							<td data-label="Place">
								{#if readOnly}<span class="muted">{o?.placement ? ordinal(o.placement) : '–'}</span>
								{:else if o?.outcome === 'winner'}
									<select aria-label="Place for {r.team_name}" value={String(o.placement ?? '')} disabled={busy} onchange={(ev) => setOutcome(r.team_id, null, 'winner', ev.currentTarget.value ? Number(ev.currentTarget.value) : null)}>
										<option value="">No place</option>
										{#each [1, 2, 3, 4, 5] as p}<option value={String(p)}>{ordinal(p)}</option>{/each}
									</select>
								{:else}<span class="muted">–</span>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table></div>
		</section>

		{#each partnerTracks as t (t.id)}
			{@const list = partnerRanks[t.id] ?? []}
			<section class="card stack" aria-labelledby="t-{t.id}">
				<div><h2 class="h3" id="t-{t.id}">{t.name}</h2><p class="small muted">Partner challenge{t.prize ? ` · Prize: ${t.prize}` : ''}. Only teams that entered are listed.</p></div>
				{#if !list.length}<p class="empty">No submitted team entered this challenge.</p>
				{:else}
					<div class="scroll"><table class="dtable">
						<thead><tr><th>Rank</th><th class="grow">Team and project</th><th class="n">Score</th><th>Outcome</th></tr></thead>
						<tbody>
							{#each list as r, i (r.submission_id)}
								{@const o = find(r.team_id, t.id)}
								<tr>
									<td data-label="Rank">{r.normalized_score === null ? '–' : i + 1}</td>
									<td data-label="Team and project"><b>{r.team_name}</b><span class="note">{r.title || 'Untitled project'}</span></td>
									<td class="n" data-label="Score">{r.raw_score === null ? 'Not scored' : `${Number(r.raw_score).toFixed(2)} / ${e.score_max ?? 10}`}</td>
									<td data-label="Outcome">
										{#if readOnly}{o ? outcomeText(o) : 'No award'}{:else}
										<select aria-label="{t.name} outcome for {r.team_name}" value={o?.outcome ?? ''} disabled={busy} onchange={(ev) => setOutcome(r.team_id, t.id, ev.currentTarget.value)}>
											<option value="">No award</option>
											<option value="winner">Winner</option>
											<option value="shortlisted">Shortlisted</option>
										</select>{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table></div>
				{/if}
			</section>
		{/each}
	{/if}
</div>

<style>
	.publish { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
	.publish.live { border-color: var(--wine); }
	.publish .grow { flex: 1 1 18em; }
	.publish .row { gap: 8px; }
	td .note { display: block; }
	.sc { display: block; white-space: nowrap; }
	td select { min-width: 140px; }
</style>
