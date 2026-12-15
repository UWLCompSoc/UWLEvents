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
	import SkylineArt from '$lib/components/SkylineArt.svelte';
	import { MediaQuery } from 'svelte/reactivity';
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

	// Short placeholder wherever the field is narrow: phones, and the desktop column below 1200px.
	const narrow = new MediaQuery('(max-width: 760px), (min-width: 1024px) and (max-width: 1199px)');

	function search(e: SubmitEvent) {
		e.preventDefault();
		goto(`/explore${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
	}
</script>

<svelte:head><title>{platformName}</title></svelte:head>

<section class="hero">
	<div class="hero-top">
	<div class="wrap hero-in">
		<div class="hero-txt">
			<p class="kicker">{eventScopeName}</p>
			<h1><span>Learn something new.</span> <span>Build something real.</span></h1>
			<p class="lead">Discover workshops, talks, careers events and hackathons across UWL's schools, services and societies. Every ticket is free, and everything you attend counts towards your skills.</p>
		</div>
		<form class="search" role="search" onsubmit={search}>
			<label for="q" class="sr">Search events</label>
			<div class="sfield">
				<svg class="mag" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" stroke-width="1.8" /><path d="M13 13l4.25 4.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
				<input id="q" type="search" placeholder={narrow.current ? 'Search events' : 'Search events, skills or schools'} bind:value={q} />
				<button class="btn pri" type="submit">Search</button>
			</div>
		</form>
	</div>
	<SkylineArt />
	</div>
	<div class="hero-ground">
		<div class="wrap">
			{#if loading}
				<div class="loading"><span class="spinner"></span> Loading events</div>
			{:else if error}
				<p class="notice bad" role="alert">{error}</p>
			{:else}
				<TermLine {events} tone="hero" />
			{/if}
		</div>
	</div>
</section>

<div class="wrap">
	{#if !loading && !error}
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
	.eyebrow { color: var(--link); font-weight: 600; font-size: 14.5px; margin-bottom: 14px; }
	/* Hero: a day sky in light mode, the navy night sky in dark mode, with the prototype's skyline.
	   Colours are variables so switching theme recolours it instantly; nothing here animates.
	   --hero-ground is shared with SkylineArt's front row so the buildings stand on it with no seam.
	   Text is 5.8:1 or better on the lightest and darkest parts of each sky and on each ground. */
	.hero {
		--hero-ground: #e3edf6;
		--sky-back: #73a8c8; --sky-back-o: 0.35; --sky-mid: #3d6e99; --sky-mid-o: 1; --sky-win: #bfd8ec;
		--hero-sky: linear-gradient(180deg, #f3f6f9 0%, #d6e6f3 100%);
		--hero-ink: #00264d; --hero-lead: #2a3f57;
		--kick-bg: rgb(255 255 255 / 0.7); --kick-line: rgb(0 85 163 / 0.2); --kick-ink: #0055a3;
		--sf-border: 1px solid #c4cdd5; --sf-shadow: 0 1px 2px #00264d26, 0 14px 34px -12px #00264d40; --sf-ring: #0055a3;
		--tl-head: #2a3f57; --tl-key: #3a4f66; --tl-more: #0055a3; --tl-line: #9fb3c6; --tl-today: #0055a3;
		--tl-next-label: #0055a3; --tl-next-title: #00264d; --tl-next-date: #3a4f66; --tl-rule: #b8c7d6; --tl-axis-label: #3a4f66;
		--tl-past: #9fb3c6; --tl-tip-bg: #00264d; --tl-tip-fg: #fff; --tl-dot-mix: 100%; --tl-dot-filter: none;
		--ground-ink: #2a3f57;
		color: var(--hero-ink);
	}
	:global([data-theme='dark']) .hero {
		--hero-ground: #04172b;
		--sky-back: #73a8c8; --sky-back-o: 0.18; --sky-mid: #03203c; --sky-mid-o: 0.85; --sky-win: #cfe4f3;
		--hero-sky: linear-gradient(180deg, #061a30 0%, #0a3a6e 100%);
		--hero-ink: #fff; --hero-lead: #d8e6f4;
		--kick-bg: #ffffff1a; --kick-line: #ffffff33; --kick-ink: #fff;
		--sf-border: 0; --sf-shadow: 0 1px 2px #00264d26, 0 14px 34px -12px #00132a80; --sf-ring: #fff;
		--tl-head: #a9cde2; --tl-key: #c4cdd5; --tl-more: #a9cde2; --tl-line: rgb(255 255 255 / 0.25); --tl-today: #73a8c8;
		--tl-next-label: #73a8c8; --tl-next-title: #fff; --tl-next-date: #c4cdd5; --tl-rule: rgb(255 255 255 / 0.15); --tl-axis-label: #a9cde2;
		--tl-past: rgb(255 255 255 / 0.45); --tl-tip-bg: #fff; --tl-tip-fg: #121b26; --tl-dot-mix: 55%; --tl-dot-filter: brightness(1.6);
		--ground-ink: #d8e6f4;
	}
	.hero-top { position: relative; overflow: hidden; background: var(--hero-sky); }
	.hero-in { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; padding-top: clamp(32px, 4vw, 56px); padding-bottom: calc(clamp(96px, 10vw, 140px) + 12px); }
	.hero-ground { position: relative; background: var(--hero-ground); color: var(--hero-ink); padding: 4px 0 24px; }
	:global([data-theme='dark']) .hero-ground { --link: #a9cde2; }
	.hero-ground .loading { color: var(--ground-ink); padding: 24px 0; }
	:global([data-theme='dark']) .hero-ground .notice { margin: 16px 0 0; background: rgb(255 255 255 / 0.08); border-color: rgb(255 255 255 / 0.2); color: #fff; }
	.hero-ground .notice { margin: 16px 0 0; }
	.kicker { display: inline-flex; align-items: center; gap: 8px; background: var(--kick-bg); border: 1px solid var(--kick-line); border-radius: 99px; padding: 6px 14px; font-size: 14px; font-weight: 500; margin: 0 0 22px; color: var(--kick-ink); }
	.hero h1 { color: var(--hero-ink); }
	.hero h1 span { display: block; }
	.hero .lead { color: var(--hero-lead); font-size: clamp(17px, 1.6vw, 20px); max-width: 34em; margin-top: 20px; }
	.search { width: 100%; max-width: 560px; }
	.sfield { display: flex; align-items: center; gap: 4px; height: 56px; padding: 0 6px 0 16px; background: #fff; color: #121b26; border: var(--sf-border); border-radius: 12px; box-shadow: var(--sf-shadow); }
	.sfield:focus-within { outline: 3px solid var(--sf-ring); outline-offset: 3px; }
	.mag { flex: none; color: #5a6573; }
	.sfield input { flex: 1; min-width: 0; height: 100%; border: 0; background: transparent; color: #121b26; font-size: 16px; padding: 0 8px; box-shadow: none; outline: none; }
	.sfield input::placeholder { color: #5a6573; opacity: 1; }
	.sfield .btn { flex: none; height: 44px; border-radius: 9px; padding-inline: 18px; }
	@media (min-width: 1024px) {
		.hero-in { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: clamp(32px, 4vw, 64px); align-items: end; }
		.hero h1 { font-size: clamp(40px, 4.3vw, 60px); }
		.hero h1 span { white-space: nowrap; }
		.search { max-width: none; }
	}
	@media (max-width: 760px) {
		.hero-in { padding-bottom: 96px; gap: 24px; }
		.search { max-width: none; }
		.sfield { height: 52px; padding-left: 14px; }
		.sfield .btn { height: 40px; padding-inline: 14px; }
	}
	/* Short screens (laptops with the browser chrome showing): keep the timeline's month axis on the first screen. */
	@media (min-width: 761px) and (max-height: 820px) {
		.hero-in { padding-top: clamp(20px, 2.5vw, 32px); }
		.hero .lead { margin-top: 12px; }
		.hero h1 { font-size: min(48px, clamp(40px, 4.3vw, 60px)); }
		.hero-ground { padding-top: 0; }
		.hero-ground :global(.term) { padding-top: 0; }
		/* Beyond the four tweaks above these were needed to reach the targets (axis at or above 640px at 1366×650). */
		.kicker { margin-bottom: 12px; }
		.hero .lead { font-size: 18px; line-height: 1.45; }
		.hero-in { padding-bottom: calc(clamp(72px, 6vw, 80px) + 12px); }
		.hero-top :global(.skyline) { height: clamp(72px, 6vw, 80px); }
		.hero-ground :global(.term-h) { margin-bottom: 10px; }
		.hero-ground :global(.track) { height: 138px; }
		.hero-ground :global(.nextup) { top: 70px; }
	}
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
