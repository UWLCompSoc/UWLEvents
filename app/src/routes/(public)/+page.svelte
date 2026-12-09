<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { REG_STATUS, TYPES, TYPE_KEYS, isCompetition, typeColour } from '$lib/eventTypes';
	import { fWhen, isLive, until } from '$lib/format';
	import { errText } from '$lib/supabase';
	import type { UwlEvent } from '$lib/types';
	import TermLine from '$lib/components/TermLine.svelte';
	import EventCard from '$lib/components/EventCard.svelte';
	import Cover from '$lib/components/Cover.svelte';
	import { eventScopeName, platformName, isUniversityMode } from '$lib/siteConfig';

	let events = $state<UwlEvent[]>([]);
	let goingBy = $state<Record<string, number>>({});
	let mine = $state<Record<string, string>>({});
	let loading = $state(true);
	let error = $state('');
	let q = $state('');

	$effect(() => {
		api.publishedEvents()
			.then(async (evs) => {
				events = evs;
				goingBy = await api.going(evs.map((e) => e.id));
			})
			.catch((e) => (error = errText(e)))
			.finally(() => (loading = false));
	});

	$effect(() => {
		const uid = auth.user?.id;
		if (!uid) { mine = {}; return; }
		api.myRegistrations(uid).then((rs) => {
			mine = Object.fromEntries(rs.map((r) => [r.event_id, REG_STATUS[r.status]]));
		}).catch(() => {});
	});

	const live = $derived(events.filter((e) => isLive(e)));
	const upcoming = $derived(events.filter((e) => Date.parse(e.starts_at) > Date.now()));
	const featured = $derived(events.find((e) => isCompetition(e.type) && Date.parse(e.starts_at) > Date.now()));
	const comingUp = $derived(upcoming.filter((e) => e.id !== featured?.id).slice(0, 6));
	const counts = $derived(Object.fromEntries(TYPE_KEYS.map((k) => [k, events.filter((e) => e.type === k).length])));

	function search(e: SubmitEvent) {
		e.preventDefault();
		goto(`/explore${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
	}
</script>

<svelte:head><title>{platformName}</title></svelte:head>

<section class="hero wrap">
	<p class="eyebrow">{eventScopeName}</p>
	<h1>Learn something new.<br />Build something real.</h1>
	<p class="lead">Discover workshops, talks, careers events and hackathons across UWL's schools, services and societies. Every ticket is free, and everything you attend counts towards your skills.</p>
	<form class="search" role="search" onsubmit={search}>
		<label for="q" class="sr">Search events</label>
		<input id="q" type="search" placeholder="Search events, skills or schools" bind:value={q} />
		<button class="btn pri" type="submit">Search</button>
	</form>
</section>

<div class="wrap">
	{#if loading}
		<div class="loading"><span class="spinner"></span> Loading events</div>
	{:else if error}
		<p class="notice bad" role="alert">{error}</p>
	{:else}
		<TermLine {events} />

		{#if live.length}
			<section class="band tight">
				{#each live as e}
					<a class="livebar" href="/events/{e.slug}">
						<span class="live-dot"></span><b>Happening now</b><span>{e.title}</span><span class="muted">{until(e.starts_at, e.ends_at)}</span>
					</a>
				{/each}
			</section>
		{/if}

		<section class="band tight">
			<div class="sec-h">
				<h2>Coming up</h2>
				<a href="/explore">See all events</a>
			</div>
			{#if comingUp.length}
				<div class="grid g3">
					{#each comingUp as e (e.id)}
						<EventCard {e} going={goingBy[e.id] ?? 0} mine={mine[e.id] ?? ''} />
					{/each}
				</div>
			{:else}
				<div class="empty">{featured ? 'The featured event is highlighted below.' : 'No events are published yet. Organisers can add them in Studio.'}</div>
			{/if}
		</section>

		{#if featured}
			<section class="band tight">
				<a class="feat card" href="/events/{featured.slug}" style="--c:{typeColour(featured.type)}">
					<div class="fc"><Cover id={featured.id} title={featured.title} type={featured.type} banner={featured.banner_path} /></div>
					<div class="fb">
						<p class="eyebrow">Featured {TYPES[featured.type].name.toLowerCase()}</p>
						<h2>{featured.title}</h2>
						<p class="muted">{featured.summary}</p>
						<p class="when">{fWhen(featured.starts_at, featured.ends_at)}</p>
						<div class="row">
							<span class="btn pri">View and register</span>
							{#if featured.max_team_size}<span class="note">Teams of up to {featured.max_team_size}</span>{/if}
						</div>
					</div>
				</a>
			</section>
		{/if}

		<section class="band tight">
			<div class="sec-h"><h2>Browse by kind</h2></div>
			<div class="kinds">
				{#each TYPE_KEYS as k}
					<a href="/explore?type={k}" class="kind" style="--c:{TYPES[k].colour}">
						<i></i>
						<b>{TYPES[k].name}</b>
						<span class="muted small">{TYPES[k].blurb}</span>
						<span class="note">{counts[k] ? `${counts[k]} coming up` : 'None right now'}</span>
					</a>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	.hero { padding-top: clamp(48px, 8vw, 104px); }
	.eyebrow { color: var(--link); font-weight: 600; font-size: 14.5px; margin-bottom: 14px; }
	.search { display: flex; gap: 8px; max-width: 560px; margin-top: 28px; }
	.search input { flex: 1; height: 48px; font-size: 16px; }
	.search .btn { height: 48px; }
	.livebar { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-radius: var(--r-lg); background: var(--winel); color: var(--winet); text-decoration: none; margin-bottom: 8px; flex-wrap: wrap; }
	.livebar span:nth-child(3) { color: var(--ink); font-weight: 500; }
	.feat { display: grid; grid-template-columns: 1.1fr 1fr; padding: 0; overflow: hidden; text-decoration: none; color: var(--ink); }
	.fc { min-height: 280px; position: relative; }
	.fc :global(> *) { position: absolute; inset: 0; width: 100%; height: 100%; }
	.fb { padding: clamp(24px, 3vw, 40px); display: flex; flex-direction: column; gap: 12px; justify-content: center; }
	.fb .eyebrow { margin: 0; }
	.when { font-weight: 600; }
	.feat:hover h2 { text-decoration: underline; }
	.kinds { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
	.kind { display: flex; flex-direction: column; gap: 4px; padding: 18px; border: 1px solid var(--line); border-radius: var(--r-lg); text-decoration: none; color: var(--ink); transition: border-color 0.15s; }
	.kind:hover { border-color: var(--c); }
	.kind i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); margin-bottom: 6px; }
	.kind .note { margin-top: auto; padding-top: 8px; }
	@media (max-width: 760px) { .feat { grid-template-columns: 1fr; } .fc { min-height: 180px; } }
</style>
