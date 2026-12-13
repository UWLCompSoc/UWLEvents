<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { REG_STATUS, TYPES, TYPE_KEYS, isCompetition, typeColour } from '$lib/eventTypes';
	import { fDate, fTime, fWhen, isLive } from '$lib/format';
	import TypeTag from '$lib/components/TypeTag.svelte';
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

	const live = $derived(events.filter((e) => isLive(e)).sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at)));
	const LIVE_SHOWN = 3;
	const endsLabel = (end: string) => {
		const sameDay = new Date(end).toDateString() === new Date().toDateString();
		return sameDay ? `Until ${fTime(end)}` : `Until ${fDate(end)}`;
	};
	const upcoming = $derived(events.filter((e) => Date.parse(e.starts_at) > Date.now()));
	const featured = $derived(events.find((e) => isCompetition(e.type) && Date.parse(e.starts_at) > Date.now()));
	const comingUp = $derived(upcoming.filter((e) => e.id !== featured?.id).slice(0, 6));
	// Kinds count upcoming events only. Kinds with nothing planned collapse into one quiet line.
	const counts = $derived(Object.fromEntries(TYPE_KEYS.map((k) => [k, upcoming.filter((e) => e.type === k).length])));
	const activeKinds = $derived(TYPE_KEYS.filter((k) => counts[k]));
	const quietKinds = $derived(TYPE_KEYS.filter((k) => !counts[k]));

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
			<section class="band tight" aria-labelledby="live-h">
				<div class="livebox">
					<div class="live-head">
						<h2 id="live-h"><span class="live-dot" aria-hidden="true"></span> Happening now</h2>
						<span class="note">{live.length === 1 ? 'One event is on right now' : `${live.length} events are on right now`}</span>
					</div>
					<ul>
						{#each live.slice(0, LIVE_SHOWN) as e (e.id)}
							<li>
								<a href="/events/{e.slug}">
									<span class="lt"><b>{e.title}</b><span class="meta"><TypeTag type={e.type} /><span>{e.mode === 'online' ? 'Online' : e.venue}</span></span></span>
									<span class="le">{endsLabel(e.ends_at)}</span>
									<span class="chev" aria-hidden="true">→</span>
								</a>
							</li>
						{/each}
					</ul>
					{#if live.length > LIVE_SHOWN}<a class="more" href="/explore?when=week">See {live.length - LIVE_SHOWN} more on now</a>{/if}
				</div>
			</section>
		{/if}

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

		{#if comingUp.length || !featured}
		<section class="band tight">
			<div class="sec-h">
				<h2>Coming up</h2>
				<a href="/explore">See all events</a>
			</div>
			{#if comingUp.length}
				<div class="grid g3 rail">
					{#each comingUp as e (e.id)}
						<EventCard {e} going={goingBy[e.id] ?? 0} mine={mine[e.id] ?? ''} />
					{/each}
				</div>
			{:else}
				<div class="empty">Nothing is planned yet. <a href="/propose">Suggest an event</a> you’d like to see.</div>
			{/if}
		</section>
		{/if}


		{#if activeKinds.length}
		<section class="band tight">
			<div class="sec-h"><h2>Browse by kind</h2></div>
			<div class="kinds">
				{#each activeKinds as k}
					<a href="/explore?type={k}" class="kind" style="--c:{TYPES[k].colour}">
						<i></i>
						<b>{TYPES[k].name}</b>
						<span class="muted small">{TYPES[k].blurb}</span>
						<span class="note">{counts[k]} coming up</span>
					</a>
				{/each}
			</div>
			{#if quietKinds.length}
				<p class="quiet note">Nothing planned right now for {quietKinds.map((k) => TYPES[k].name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1')}. <a href="/propose">Suggest one</a></p>
			{/if}
		</section>
		{/if}
	{/if}
</div>

<style>
	.hero { padding-top: clamp(48px, 8vw, 104px); }
	.eyebrow { color: var(--link); font-weight: 600; font-size: 14.5px; margin-bottom: 14px; }
	.search { display: flex; gap: 8px; max-width: 560px; margin-top: 28px; }
	.search input { flex: 1; height: 48px; font-size: 16px; }
	.search .btn { height: 48px; }
	.livebox { border: 1px solid var(--line); border-radius: var(--r-lg); overflow: hidden; background: var(--card); }
	.live-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap; padding: 16px 20px; background: var(--winel); }
	.live-head h2 { font-size: 18px; color: var(--winet); display: inline-flex; align-items: center; gap: 10px; }
	.live-head .note { color: var(--winet); opacity: 0.85; }
	.livebox ul { list-style: none; margin: 0; padding: 0; }
	.livebox li + li { border-top: 1px solid var(--line); }
	.livebox li a { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 16px; padding: 14px 20px; color: var(--ink); text-decoration: none; transition: background 0.15s; }
	.livebox li a:hover { background: var(--surf); }
	.lt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
	.lt b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.lt .meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; color: var(--mute); font-size: 13.5px; }
	.le { color: var(--mute); font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.chev { color: var(--mute); }
	.livebox li a:hover .chev { color: var(--link); }
	.more { display: block; padding: 12px 20px; border-top: 1px solid var(--line); font-weight: 600; font-size: 14px; text-decoration: none; }
	@media (max-width: 560px) {
		.livebox li a { grid-template-columns: minmax(0, 1fr) auto; padding: 14px 16px; }
		.le { grid-column: 1; grid-row: 2; }
		.chev { grid-row: 1 / span 2; grid-column: 2; }
		.live-head { padding: 14px 16px; }
	}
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
	.quiet { margin-top: 14px; }
	@media (max-width: 760px) { .feat { grid-template-columns: 1fr; } .fc { min-height: 180px; } }
	/* On phones "Coming up" becomes a row you swipe through, and the kinds sit two to a row, so the page stays short. */
	@media (max-width: 640px) {
		.rail { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 84%; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: max(5vw, 16px); margin-inline: calc(-1 * max(5vw, 16px)); padding: 2px max(5vw, 16px) 10px; scrollbar-width: none; }
		.rail::-webkit-scrollbar { display: none; }
		.rail > :global(*) { scroll-snap-align: start; }
		.kinds { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
		.kind { padding: 14px; }
		.kind .small { display: none; }
	}
</style>
