<script lang="ts">
	// The hackathon leaderboard, in three phases:
	// - before hacking starts: a countdown;
	// - during the hack: a live, progress-only ranking (checkpoints, project submitted, quests) that refreshes
	//   every 30 seconds. It comes from event_live_leaderboard, which never reads judges' scores;
	// - once results are published: final positions with track and awards. event_leaderboard returns no
	//   scores to the public; organisers and lecturers see scores in Studio.
	import { untrack } from 'svelte';
	import * as api from '$lib/api';
	import { awardText } from '$lib/awards';
	import { errText } from '$lib/supabase';
	import { photoUrl } from '$lib/photos';
	import type { LeaderboardRow, LiveLeaderboardRow, UwlEvent } from '$lib/types';
	import Avatar from '$lib/components/Avatar.svelte';
	import Countdown from '$lib/components/Countdown.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { hackTimes } from '$lib/hackathonTime';
	import { platformName } from '$lib/siteConfig';

	const POLL_MS = 30_000;
	let event = $state<UwlEvent | null>(null);
	let rows = $state<LeaderboardRow[]>([]);
	let live = $state<LiveLeaderboardRow[]>([]);
	let loading = $state(true);
	let error = $state('');
	let updated = $state<number | null>(null);
	let now = $state(Date.now());

	const phase = $derived(event?.results_published_at ? 'final' : now < hackTimes.hackingStarts ? 'before' : 'live');
	const startsText = (() => {
		const d = new Date(hackTimes.hackingStarts);
		const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'Europe/London' });
		const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
		return `${day}, ${time}`;
	})();
	const podium = $derived(rows.filter((r) => r.rank !== null && r.rank <= 3));
	const timeText = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

	async function refresh() {
		try {
			const e = await api.eventBySlug(HACKATHON.slug);
			event = e;
			if (e?.results_published_at) rows = await api.eventLeaderboard(e.id);
			else if (e && Date.now() >= hackTimes.hackingStarts) live = await api.eventLiveLeaderboard(e.id);
			updated = Date.now();
			error = '';
		} catch (x) { error = errText(x); }
		finally { loading = false; }
	}

	// The clock decides when the countdown ends; it ticks every second.
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	// Load on arrival and whenever the phase changes; while live, refresh every 30 seconds (not in a hidden tab).
	$effect(() => {
		const p = phase;
		untrack(() => refresh());
		if (p !== 'live') return;
		const t = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
		return () => clearInterval(t);
	});
</script>

<svelte:head><title>Leaderboard · {platformName}</title></svelte:head>

<div class="wrap band">
	<p class="eyebrow">{HACKATHON.name}</p>
	<div class="titlerow">
		<h1 class="h1">Leaderboard</h1>
		{#if !loading && phase === 'live'}<span class="livetag"><span class="live-dot" aria-hidden="true"></span> Live</span>{/if}
	</div>

	{#if loading}<div class="loading" role="status"><span class="spinner"></span> Loading the leaderboard</div>
	{:else if error && !event}<p class="notice bad" role="alert">{error}</p>
	{:else if phase === 'before'}
		<p class="lead">The leaderboard goes live when hacking starts ({startsText}).</p>
		<div class="cdwrap"><Countdown to={hackTimes.hackingStarts} label="Until hacking starts" /></div>
	{:else if phase === 'live'}
		<p class="lead">Teams ranked by progress: checkpoints submitted, then a submitted project, then quests completed. Judges’ scores stay private until results are announced.</p>
		{#if error}<p class="notice warn" role="status">Couldn’t refresh just now. We’ll try again shortly.</p>{/if}
		{#if !live.length}
			<div class="card empty"><h2 class="h3">No teams yet</h2><p class="muted">Teams appear here as soon as they form.</p></div>
		{:else}
			<p class="small muted updated">Updates every 30 seconds{#if updated}{` · last updated ${timeText(updated)}`}{/if}</p>
			<ol class="board" aria-label="Live ranking">
				{#each live as r (r.team_id)}
					<li class="entry" class:me={r.is_mine}>
						<span class="rk" aria-label="Position {r.rank}">{r.rank}</span>
						<Avatar name={r.team_name} square src={photoUrl('team-logos', r.logo_path)} />
						<div class="who">
							<p class="nm"><b>{r.team_name}</b>{#if r.is_mine}<span class="tag">Your team</span>{/if}</p>
							{#if r.track_name}<span class="track">{r.track_name}</span>{/if}
							<ul class="chips" aria-label="Progress">
								{#each r.checkpoints as c, i (`${c}-${i}`)}<li class="tag ok">{c} ✓</li>{/each}
								{#if r.project_submitted}<li class="tag ok">Project submitted</li>{/if}
								{#if r.quests}<li class="tag">{r.quests} {r.quests === 1 ? 'quest' : 'quests'}</li>{/if}
								{#if !r.checkpoints.length && !r.project_submitted && !r.quests}<li class="none">No progress yet</li>{/if}
							</ul>
						</div>
					</li>
				{/each}
			</ol>
		{/if}
	{:else}
		<p class="lead">Final positions, announced at the closing ceremony.</p>
		{#if !rows.length}
			<div class="card empty"><h2 class="h3">No ranked projects</h2><p class="muted">No team submitted a project.</p></div>
		{:else}
			{#if podium.length}
				<section aria-labelledby="podium-h" class="sec">
					<h2 class="h3" id="podium-h">Top {podium.length}</h2>
					<ol class="podium">
						{#each podium as r (r.team_id)}
							<li class:first={r.rank === 1}>
								<span class="prk" aria-label="Position {r.rank}">{r.rank}</span>
								<Avatar name={r.team_name} size="lg" square src={photoUrl('team-logos', r.logo_path)} />
								<b class="tn">{r.team_name}</b>
							</li>
						{/each}
					</ol>
				</section>
			{/if}
			<section aria-labelledby="all-h" class="sec">
				<h2 class="h3" id="all-h">Every team</h2>
				<ol class="board" aria-labelledby="all-h">
					{#each rows as r (r.team_id)}
						<li class="entry" class:me={r.is_mine}>
							{#if r.rank}<span class="rk" aria-label="Position {r.rank}">{r.rank}</span>{:else}<span class="rk none" aria-label="Not ranked">–</span>{/if}
							<Avatar name={r.team_name} square src={photoUrl('team-logos', r.logo_path)} />
							<div class="who">
								<p class="nm"><b>{r.team_name}</b>{#if r.is_mine}<span class="tag">Your team</span>{/if}</p>
								{#if r.title}<span class="small muted">{r.title}</span>{/if}
								{#if r.track_name || r.awards.length}
									<ul class="chips" aria-label="Track and awards">
										{#if r.track_name}<li class="track">{r.track_name}</li>{/if}
										{#each r.awards as a (`${a.track}-${a.placement}`)}<li class="tag wine">{awardText(a)}</li>{/each}
									</ul>
								{/if}
							</div>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	{/if}
</div>

<style>
	.eyebrow { color: var(--link); font-weight: 600; margin-bottom: 8px; }
	.titlerow { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; }
	.livetag { display: inline-flex; align-items: center; gap: 8px; padding: 4px 12px; border-radius: 99px; font-weight: 600; color: var(--winet); border: 1px solid color-mix(in srgb, var(--wine) 40%, var(--line)); }
	.lead { margin: 8px 0 24px; max-width: 62ch; }
	.updated { margin: -12px 0 12px; }
	.empty { margin-top: 8px; }
	.sec { margin-top: 28px; }
	.sec > h2 { margin-bottom: 12px; }
	.cdwrap {
		max-width: 720px;
		--cd-tile: var(--card); --cd-line: var(--line2); --hero-ink: var(--ink); --ground-ink: var(--mute);
		--cd-flap: var(--skyl); --cd-hinge: var(--card);
	}

	/* One list for both phases: the position is always the first column, at every width. */
	.board { list-style: none; margin: 0; padding: 0; border: 1px solid var(--line); border-radius: 14px; background: var(--card); overflow: hidden; }
	.entry { display: grid; grid-template-columns: 2.2em auto minmax(0, 1fr); gap: 12px; align-items: start; padding: 14px 16px; }
	.entry + .entry { border-top: 1px solid var(--line); }
	.entry.me { background: color-mix(in srgb, var(--blue) 6%, transparent); }
	.rk { align-self: center; font: 600 22px/1 var(--font); font-stretch: 88%; font-variant-numeric: tabular-nums; text-align: center; color: var(--ink); }
	.rk.none { color: var(--mute); }
	.who { display: grid; gap: 4px; min-width: 0; align-self: center; }
	.nm { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; overflow-wrap: anywhere; }
	.chips { list-style: none; margin: 2px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.chips .tag { white-space: normal; }
	.track { font-size: 13px; color: var(--mute); }
	.chips .track { align-self: center; margin-right: 2px; }
	.none { font-size: 13px; color: var(--mute); }

	.podium { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
	.podium li { display: grid; justify-items: start; align-content: start; gap: 10px; padding: 16px; border: 1px solid color-mix(in srgb, var(--wine) 35%, var(--line)); border-radius: 14px; background: var(--card); min-width: 0; }
	.podium li.first { background: color-mix(in srgb, var(--wine) 7%, var(--bg)); }
	.prk { font: 600 28px/1 var(--font); font-stretch: 88%; font-variant-numeric: tabular-nums; color: var(--winet); }
	.tn { font-size: 17px; line-height: 1.25; overflow-wrap: anywhere; }
	@media (max-width: 520px) {
		.podium { grid-template-columns: 1fr 1fr; }
		.podium li.first { grid-column: 1 / -1; }
		.entry { gap: 10px; padding: 12px; }
	}
</style>
