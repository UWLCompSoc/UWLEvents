<script lang="ts">
	import { onMount } from 'svelte';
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

<svelte:head><title>Skills leaderboard · {platformName}</title><meta name="description" content="A term-by-term view of skills and events shared by {platformName} attendees." /></svelte:head>

<div class="wrap band">
	<div class="heading"><div><p class="eyebrow">Skills in action</p><h1 class="h1">Season leaderboard</h1><p class="lead">Celebrate the events and skills people have shared this academic year.</p></div>
		<div class="field"><label for="season">Academic year</label><select id="season" bind:value={selected} onchange={load}>{#each years as year}<option value={year}>{year}–{year + 1}</option>{/each}</select></div>
	</div>
	<p class="small muted">Only people who opted in appear. Points count 10 for each checked-in event plus one for each distinct event skill.</p>
	{#if loading}<div class="loading"><span class="spinner"></span> Loading leaderboard</div>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if rows.length}
		<div class="table-wrap"><table class="stack"><thead><tr><th scope="col">Rank</th><th scope="col">Attendee</th><th scope="col">Events</th><th scope="col">Skills</th><th scope="col">Points</th></tr></thead>
			<tbody>{#each rows as row (`${row.rank}-${row.full_name}`)}<tr><td data-label="Rank"><b>#{row.rank}</b></td><td><b>{row.full_name}</b><small>{row.university}</small></td><td data-label="Events">{row.events_attended}</td><td data-label="Skills">{row.skills_practised}</td><td data-label="Points"><b>{row.points}</b></td></tr>{/each}</tbody></table></div>
	{:else}<div class="card empty"><h2 class="h3">No one on the board yet</h2><p class="muted">Opt in from your profile after attending an event.</p><a href="/profile" class="btn sm" style="margin-top:12px">Open your profile</a></div>{/if}
</div>

<style>
	.heading { display:flex; justify-content:space-between; align-items:end; gap:24px; margin-bottom:20px; }
	.eyebrow { color:var(--link); font-weight:600; margin-bottom:8px; }
	.heading .field { min-width:170px; }
	.table-wrap { overflow-x:auto; margin-top:20px; border:1px solid var(--line); border-radius:var(--r); background:var(--card); }
	table { border-collapse:collapse; width:100%; text-align:left; }
	th,td { padding:14px 16px; border-bottom:1px solid var(--line); white-space:nowrap; }
	th { color:var(--mute); font-weight:500; font-size:.85rem; }
	td:nth-child(2) { white-space:normal; }
	td small { display:block; color:var(--mute); margin-top:3px; }
	@media (max-width: 640px) {
		.table-wrap tr { grid-template-columns: repeat(3, minmax(0, 1fr)); }
		.table-wrap td:nth-child(2) { grid-column: 2 / -1; }
	}
	tbody tr:last-child td { border-bottom:0; }
	.empty { margin-top:24px; }
	@media(max-width:600px) { .heading { display:grid; } }
</style>
