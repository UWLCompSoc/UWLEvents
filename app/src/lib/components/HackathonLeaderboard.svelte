<script lang="ts">
	// The hackathon ranking: podium (top 5, top 3 are the finalists), your team's breakdown, then every team.
	// Rows come from event_leaderboard: empty until results are published, except a draft for organisers.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { photoUrl } from '$lib/photos';
	import type { LeaderboardRow, UwlEvent } from '$lib/types';
	import Avatar from '$lib/components/Avatar.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { platformName } from '$lib/siteConfig';

	let event = $state<UwlEvent | null>(null);
	let rows = $state<LeaderboardRow[]>([]);
	let loading = $state(true);
	let error = $state('');

	const max = $derived(event?.score_max ?? 5);
	const ranked = $derived(rows.filter((r) => r.rank !== null));
	const unscored = $derived(rows.filter((r) => r.rank === null));
	const podium = $derived(ranked.slice(0, 5));
	const mine = $derived(rows.find((r) => r.is_mine) ?? null);
	const draft = $derived(rows.length > 0 && rows[0].draft);
	const fmt = (n: number | null) => (n === null ? '–' : n.toFixed(2));

	onMount(async () => {
		try {
			event = await api.eventBySlug(HACKATHON.slug);
			if (event) rows = await api.eventLeaderboard(event.id);
		} catch (x) { error = errText(x); }
		finally { loading = false; }
	});
</script>

<svelte:head><title>Leaderboard · {platformName}</title></svelte:head>

<div class="wrap band">
	<p class="eyebrow">{HACKATHON.name} results</p>
	<h1 class="h1">Leaderboard</h1>
	<p class="lead">Every team, ranked by the judges’ weighted scores out of {max}. Ties go to the higher Secure by design score.</p>

	{#if loading}<div class="loading"><span class="spinner"></span> Loading the leaderboard</div>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if !rows.length}
		<div class="card empty"><h2 class="h3">Results aren’t out yet</h2><p class="muted">The ranking appears here once judging is done and the organisers publish results at the closing ceremony.</p></div>
	{:else}
		{#if draft && event}
			<p class="notice warn" role="status"><b>Draft.</b> Only organisers can see this ranking. Teams see it after you publish results. <a href="/studio/events/{event.id}?tab=results">Open results in Studio</a></p>
		{/if}

		{#if mine}
			<section class="card mine" aria-labelledby="mine-h">
				<div class="mh">
					<Avatar name={mine.team_name} size="lg" square src={photoUrl('team-logos', mine.logo_path)} />
					<div class="grow">
						<h2 class="h3" id="mine-h">Your team: {mine.team_name}</h2>
						<p class="muted">{#if mine.rank}Ranked <b>{mine.rank}</b> of {ranked.length} with <b>{fmt(mine.score)}</b> out of {max}{#if mine.rank <= 3}. <span class="tag wine">Finalist, pitching on stage</span>{/if}{:else}Your project wasn’t scored.{/if}</p>
					</div>
				</div>
				{#if mine.breakdown?.length}
					<ul class="bd" aria-label="Score breakdown">
						{#each mine.breakdown as b (b.criterion)}
							<li><span class="bn">{b.criterion} <small>{b.weight}%</small></span><span class="bar" aria-hidden="true"><i style="width:{(b.average / max) * 100}%"></i></span><b>{b.average.toFixed(2)}</b></li>
						{/each}
					</ul>
				{/if}
			</section>
		{/if}

		{#if podium.length}
			<section aria-labelledby="podium-h" class="sec">
				<h2 class="h3" id="podium-h">Top {podium.length}</h2>
				<ol class="podium">
					{#each podium as r (r.team_id)}
						<li class:fin={r.rank! <= 3} class:first={r.rank === 1}>
							<span class="rk" aria-label="Rank {r.rank}">{r.rank}</span>
							<Avatar name={r.team_name} size="lg" square src={photoUrl('team-logos', r.logo_path)} />
							<b class="tn">{r.team_name}</b>
							{#if r.title}<span class="small muted pt">{r.title}</span>{/if}
							<span class="sc"><b>{fmt(r.score)}</b><small> / {max}</small></span>
							{#if r.rank! <= 3}<span class="tag wine">Finalist, pitching on stage</span>{/if}
						</li>
					{/each}
				</ol>
			</section>
		{/if}

		<section aria-labelledby="all-h" class="sec">
			<h2 class="h3" id="all-h">Full ranking</h2>
			<div class="tablecard">
				<table class="dtable lb">
					<thead><tr><th scope="col" class="rkc">Rank</th><th scope="col" class="grow">Team</th><th scope="col" class="n">Secure by design</th><th scope="col" class="n">Score</th></tr></thead>
					<tbody>
						{#each [...ranked, ...unscored] as r (r.team_id)}
							<tr class:me={r.is_mine}>
								<td class="rkc"><b>{r.rank ?? '–'}</b></td>
								<td class="grow"><span class="tm"><Avatar name={r.team_name} size="sm" square src={photoUrl('team-logos', r.logo_path)} /><span><span class="nm"><b>{r.team_name}</b>{#if r.is_mine}<span class="tag">Your team</span>{/if}{#if r.rank && r.rank <= 3}<span class="tag wine">Finalist</span>{/if}</span><small>{r.title}</small></span></span></td>
								<td class="n" data-label="Secure by design">{fmt(r.secure_score)}</td>
								<td class="n" data-label="Score"><b>{fmt(r.score)}</b></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>

<style>
	.eyebrow { color: var(--link); font-weight: 600; margin-bottom: 8px; }
	.lead { margin-bottom: 24px; }
	.empty { margin-top: 8px; }
	.sec { margin-top: 32px; }
	.sec > h2 { margin-bottom: 12px; }
	.mine { display: grid; gap: 16px; }
	.mh { display: flex; gap: 16px; align-items: center; }
	.bd { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.bd li { display: grid; grid-template-columns: minmax(140px, 220px) 1fr 48px; gap: 12px; align-items: center; }
	.bd small { color: var(--mute); }
	.bd b { text-align: right; font-variant-numeric: tabular-nums; }
	.podium { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
	.podium li { position: relative; display: grid; justify-items: start; align-content: start; gap: 8px; padding: 18px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
	.podium li.fin { border-color: color-mix(in srgb, var(--wine) 45%, var(--line)); }
	.podium li.first { background: color-mix(in srgb, var(--wine) 7%, var(--bg)); }
	.rk { position: absolute; top: 14px; right: 16px; font: 600 28px/1 var(--font); font-stretch: 88%; color: var(--mute); font-variant-numeric: tabular-nums; }
	.fin .rk { color: var(--winet); }
	.tn { font-size: 17px; line-height: 1.25; }
	.pt { margin-top: -4px; }
	.sc b { font-size: 22px; font-variant-numeric: tabular-nums; }
	.sc small { color: var(--mute); }
	.lb .rkc { width: 1%; white-space: nowrap; }
	.tm { display: flex; gap: 10px; align-items: center; }
	.tm > span { display: grid; gap: 2px; }
	.nm { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
	.podium .tag { white-space: normal; max-width: 100%; line-height: 1.3; }
	tr.me td { background: color-mix(in srgb, var(--blue) 6%, transparent); }
	@media (max-width: 1000px) { .podium { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
	@media (max-width: 640px) {
		.podium { grid-template-columns: 1fr 1fr; }
		.podium li.first { grid-column: 1 / -1; }
		.bd li { grid-template-columns: 1fr 48px; }
		.bd .bar { grid-column: 1 / -1; grid-row: 2; }
		.lb .rkc { display: none; }
	}
</style>
