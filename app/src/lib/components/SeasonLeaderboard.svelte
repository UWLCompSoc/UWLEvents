<script lang="ts">
	import { onMount } from 'svelte';
	import BadgeButton from '$lib/components/BadgeButton.svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { SeasonLeader } from '$lib/types';
	import { platformName } from '$lib/siteConfig';
	let rows = $state<SeasonLeader[]>([]);
	let loading = $state(true);
	let error = $state('');
	const latestYear = new Date().getMonth() >= 7 ? new Date().getFullYear() : new Date().getFullYear() - 1;
	let selected = $state(latestYear);
	const years = Array.from({ length: 5 }, (_, i) => latestYear - i);
	const range = (year: number) => ({ start: `${year}-08-01`, end: `${year + 1}-07-31` });
	async function load() {
		loading = true; error = '';
		try { const dates = range(selected); rows = await api.seasonLeaderboard(dates.start, dates.end); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	}
	onMount(() => { void load(); });
</script>

<svelte:head><title>Skills leaderboard · {platformName}</title></svelte:head>

<div class="wrap band">
	<div class="heading"><div><p class="eyebrow">Skills in action</p><h1 class="h1">Season leaderboard</h1><p class="lead">Celebrate the events and skills people have shared this academic year.</p></div>
		<div class="field"><label for="season">Academic year</label><select id="season" bind:value={selected} onchange={load}>{#each years as year}<option value={year}>{year}–{year + 1}</option>{/each}</select></div>
	</div>
	<p class="small muted">Only people who opted in appear. Points count 10 for each checked-in event plus one for each distinct event skill.</p>
	{#if loading}<div class="loading"><span class="spinner"></span> Loading leaderboard</div>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if rows.length}
		<div class="tablecard lb"><table class="dtable"><thead><tr><th scope="col" class="rkc">Rank</th><th scope="col" class="grow">Attendee</th><th scope="col" class="n">Events</th><th scope="col" class="n">Skills</th><th scope="col" class="n">Points</th></tr></thead>
			<tbody>{#each rows as row (`${row.rank}-${row.full_name}`)}<tr><td class="rkc"><b>#{row.rank}</b></td><td class="grow"><span class="nm"><span class="badge">#{row.rank}</span><b>{row.full_name}</b>{#if row.badges?.length}<span class="bdg" role="group" aria-label="Badges">{#each row.badges.slice(0, 3) as k (k)}<BadgeButton key={k} size={24} />{/each}</span>{/if}</span><small>{row.university}</small></td><td class="n" data-label="Events">{row.events_attended}</td><td class="n" data-label="Skills">{row.skills_practised}</td><td class="n" data-label="Points"><b>{row.points}</b></td></tr>{/each}</tbody></table></div>
	{:else}<div class="card empty"><h2 class="h3">No one on the board yet</h2><p class="muted">Opt in from your profile after attending an event.</p><a href="/profile" class="btn sm" style="margin-top:12px">Open your profile</a></div>{/if}
</div>

<style>
	.heading { display:flex; justify-content:space-between; align-items:end; gap:24px; margin-bottom:20px; }
	.eyebrow { color:var(--link); font-weight:600; margin-bottom:8px; }
	.heading .field { min-width:170px; }
	.lb { margin-top: 20px; }
	@media (min-width: 641px) { .lb th, .lb td { padding-top: 14px; padding-bottom: 14px; } }
	.lb .rkc { width: 1%; white-space: nowrap; }
	.nm { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	.bdg { display: inline-flex; gap: 4px; }
	.badge { display: none; }
	/* Phones: rank becomes a badge next to the name, and the three numbers share one row. */
	@media (max-width: 640px) {
		.lb .rkc { display: none; }
		.lb tr { grid-template-columns: repeat(3, minmax(0, 1fr)); }
		.badge { display: inline-grid; place-items: center; min-width: 34px; height: 26px; padding: 0 8px; border-radius: 99px; background: var(--skyl); color: var(--link); font-weight: 600; font-size: 13.5px; font-variant-numeric: tabular-nums; }
	}
	.empty { margin-top:24px; }
	@media(max-width:600px) { .heading { display:grid; } }
</style>
