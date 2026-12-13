<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { MODES, REG_STATUS, TYPES, TYPE_KEYS } from '$lib/eventTypes';
	import { plural } from '$lib/format';
	import { calendarFeedBase, errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventMode, EventType, Host, UwlEvent } from '$lib/types';
	import EventCard from '$lib/components/EventCard.svelte';
	import AgendaRow from '$lib/components/AgendaRow.svelte';
	import { platformName } from '$lib/siteConfig';
	import { scrollFade } from '$lib/actions/scrollFade';

	type When = 'upcoming' | 'week' | 'month' | 'past';
	const sp = page.url.searchParams;
	let q = $state(sp.get('q') ?? '');
	let type = $state<EventType | ''>((TYPE_KEYS as string[]).includes(sp.get('type') ?? '') ? (sp.get('type') as EventType) : '');
	let when = $state<When>((['upcoming', 'week', 'month', 'past'] as string[]).includes(sp.get('when') ?? '') ? (sp.get('when') as When) : 'upcoming');
	let mode = $state<EventMode | ''>('');
	let host = $state(sp.get('host') ?? '');
	let following = $state(false);
	let view = $state<'cards' | 'list'>('cards');

	let upcoming = $state<UwlEvent[]>([]);
	let past = $state<UwlEvent[] | null>(null);
	let hostList = $state<Host[]>([]);
	let follows = $state<string[]>([]);
	let goingBy = $state<Record<string, number>>({});
	let mine = $state<Record<string, string>>({});
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		Promise.all([api.publishedEvents(), api.hosts()])
			.then(async ([evs, hs]) => {
				upcoming = evs;
				hostList = hs;
				goingBy = await api.going(evs.map((e) => e.id));
			})
			.catch((e) => (error = errText(e)))
			.finally(() => (loading = false));
	});

	$effect(() => {
		if (when === 'past' && past === null) {
			past = [];
			api.publishedEvents({ past: true }).then((p) => (past = p)).catch((e) => (error = errText(e)));
		}
	});

	$effect(() => {
		const uid = auth.user?.id;
		if (!uid) { follows = []; mine = {}; return; }
		api.myFollows().then((f) => (follows = f)).catch(() => {});
		api.myRegistrations(uid).then((rs) => (mine = Object.fromEntries(rs.map((r) => [r.event_id, REG_STATUS[r.status]])))).catch(() => {});
	});

	// Keep the address bar in step so a filtered view can be shared.
	$effect(() => {
		const u = new URL(page.url);
		const set = (k: string, v: string) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
		set('q', q.trim());
		set('type', type);
		set('when', when === 'upcoming' ? '' : when);
		set('host', host);
		if (u.search !== page.url.search) {
			try { replaceState(u, {}); } catch { /* router not ready on first run */ }
		}
	});

	// Show events a page at a time so long lists stay easy to scan. Changing a filter starts again from the top.
	const PAGE = 18;
	let shown = $state(PAGE);
	$effect(() => { void [q, type, mode, host, following, when]; shown = PAGE; });
	const results = $derived.by(() => {
		const now = Date.now();
		const base = when === 'past' ? (past ?? []) : upcoming;
		const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
		return base.filter((e) => {
			const t = Date.parse(e.starts_at);
			if (when === 'week' && t > now + 7 * 864e5) return false;
			if (when === 'month' && t > now + 31 * 864e5) return false;
			if (type && e.type !== type) return false;
			if (mode && e.mode !== mode) return false;
			if (host && e.host_id !== host && e.cohost_id !== host) return false;
			if (following && !follows.includes(e.host_id) && !(e.cohost_id && follows.includes(e.cohost_id))) return false;
			if (words.length) {
				const hay = [e.title, e.summary, e.about, e.venue, e.host?.name, e.cohost?.name, TYPES[e.type].name, ...(e.skills ?? [])].join(' ').toLowerCase();
				if (!words.every((w) => hay.includes(w))) return false;
			}
			return true;
		});
	});

	const hostName = $derived(hostList.find((h) => h.id === host)?.name ?? '');
	const isFollowing = $derived(!!host && follows.includes(host));
	const validHost = $derived(hostList.some((h) => h.id === host));

	async function toggleFollow() {
		if (!auth.user) { toast('Sign in to follow schools and societies'); return; }
		const on = !isFollowing;
		try {
			await api.setFollow(auth.user.id, host, on);
			follows = on ? [...follows, host] : follows.filter((x) => x !== host);
			toast(on ? `Following ${hostName}` : `Stopped following ${hostName}`);
		} catch (e) { toast(errText(e), true); }
	}

	// Phones: everything except search sits behind a "Filters" button, so events show above the fold.
	let filtersOpen = $state(false);
	const activeFilters = $derived([type, mode, host, when !== 'upcoming' ? when : '', following ? 'f' : ''].filter(Boolean).length);

	function clear() {
		q = ''; type = ''; mode = ''; host = ''; following = false; when = 'upcoming';
	}
</script>

<svelte:head><title>Explore events · {platformName}</title></svelte:head>

<div class="wrap band">
	<div class="page-h">
		<div><h1>Explore</h1><p>Every event across UWL. All free.</p></div>
		<div class="row feed-links">
			<a class="btn sm" href="/propose">Propose an event</a>
			{#if calendarFeedBase}
				<a class="btn sm" href="webcal:{calendarFeedBase.replace(/^https?:/, '')}/feed/all.ics">Subscribe to all events</a>
				{#if validHost}<a class="btn sm ghost" href="webcal:{calendarFeedBase.replace(/^https?:/, '')}/feed/host/{host}.ics">Subscribe to {hostName}</a>{/if}
			{/if}
		</div>
	</div>

	<div class="filters">
		<div class="searchrow">
			<input type="search" placeholder="Search by title, skill or school" aria-label="Search events" bind:value={q} />
			<button class="btn fbtn" type="button" aria-expanded={filtersOpen} aria-controls="more-filters" onclick={() => (filtersOpen = !filtersOpen)}>
				Filters{#if activeFilters}<span class="cnt"><span class="sr">, </span>{activeFilters}<span class="sr"> on</span></span>{/if}
			</button>
		</div>
		<div class="fpanel" id="more-filters" class:open={filtersOpen}>
			<select aria-label="School or society" bind:value={host}>
				<option value="">All schools and societies</option>
				{#each ['school', 'service', 'society'] as kind}
					<optgroup label={kind === 'school' ? 'Schools' : kind === 'service' ? 'Services' : 'Societies'}>
						{#each hostList.filter((h) => h.kind === kind) as h}<option value={h.id}>{h.name}</option>{/each}
					</optgroup>
				{/each}
			</select>
			<select aria-label="Format" bind:value={mode}>
				<option value="">Any format</option>
				{#each Object.entries(MODES) as [k, v]}<option value={k}>{v}</option>{/each}
			</select>

			<div class="chips" role="group" aria-label="Kind of event">
				<button class="chip" type="button" aria-pressed={type === ''} onclick={() => (type = '')}>All</button>
				{#each TYPE_KEYS as k}
					<button class="chip" type="button" aria-pressed={type === k} onclick={() => (type = type === k ? '' : k)}>
						<i style="background:{TYPES[k].colour}"></i>{TYPES[k].name}
					</button>
				{/each}
			</div>

			<div class="bar2">
				<div class="seg when" role="group" aria-label="When" use:scrollFade>
					{#each [['upcoming', 'Upcoming'], ['week', 'Next 7 days'], ['month', 'Next 30 days'], ['past', 'Past']] as [k, v]}
						<button type="button" aria-pressed={when === k} onclick={() => (when = k as When)}>{v}</button>
					{/each}
				</div>
				{#if auth.user && follows.length}
					<label class="check"><input type="checkbox" bind:checked={following} /> Only what I follow</label>
				{/if}
				<span class="grow"></span>
				{#if host}
					<button class="btn sm" type="button" onclick={toggleFollow}>{isFollowing ? `Following ${hostName}` : `Follow ${hostName}`}</button>
				{/if}
				<div class="seg" role="group" aria-label="Layout">
					<button type="button" aria-pressed={view === 'cards'} onclick={() => (view = 'cards')}>Cards</button>
					<button type="button" aria-pressed={view === 'list'} onclick={() => (view = 'list')}>List</button>
				</div>
			</div>
			{#if activeFilters}<button class="linkbtn clearf" type="button" onclick={clear}>Clear filters</button>{/if}
		</div>
	</div>

	{#if loading || (when === 'past' && past === null)}
		<div class="loading"><span class="spinner"></span> Loading events</div>
	{:else if error}
		<p class="notice bad" role="alert">{error}</p>
	{:else}
		<p class="muted small count" aria-live="polite">{plural(results.length, 'event')}</p>
		{#if !results.length}
			<div class="empty">
				Nothing matches those filters.
				<button class="btn sm" type="button" onclick={clear} style="margin-left:8px">Clear filters</button>
			</div>
		{:else if view === 'cards'}
			<div class="grid g3">
				{#each results.slice(0, shown) as e (e.id)}<EventCard {e} going={goingBy[e.id] ?? 0} mine={mine[e.id] ?? ''} />{/each}
			</div>
		{:else}
			<div class="rows">
				{#each results.slice(0, shown) as e (e.id)}<AgendaRow {e} going={goingBy[e.id] ?? 0} mine={mine[e.id] ?? ''} />{/each}
			</div>
		{/if}
		{#if results.length > shown}
			<div class="more">
				<p class="note">Showing {shown} of {results.length}</p>
				<button class="btn" type="button" onclick={() => (shown += PAGE)}>Show more events</button>
			</div>
		{/if}
	{/if}
</div>

<style>
	/* Desktop: search and the two dropdowns share a row, then the chips, then the date tabs. */
	.filters { display: grid; grid-template-columns: 2fr 1.2fr 1fr; gap: 14px 10px; margin-bottom: 18px; }
	.searchrow, .fpanel { display: contents; }
	.fbtn, .clearf { display: none; }
	.chips, .bar2 { grid-column: 1 / -1; }
	.chip i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
	.bar2 { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
	.cnt { display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; margin-left: 8px; border-radius: 99px; background: var(--blue); color: #fff; font-size: 12.5px; font-variant-numeric: tabular-nums; }
	@media (max-width: 760px) {
		.filters { display: block; }
		.searchrow { display: flex; gap: 8px; }
		.searchrow input { flex: 1; min-width: 0; }
		.fbtn { display: inline-flex; flex: none; }
		.fpanel { display: none; }
		.fpanel.open { display: grid; gap: 12px; margin-top: 12px; padding: 16px; border: 1px solid var(--line); border-radius: var(--r); background: var(--card); }
		.clearf { display: block; justify-self: start; }
		/* The date tabs become a 2 × 2 grid so all four show without scrolling. */
		.bar2 .seg.when { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
		.seg.when button { border-right: 0; }
		.seg.when button:nth-child(odd) { border-right: 1px solid var(--line2); }
		.seg.when button:nth-child(-n + 2) { border-bottom: 1px solid var(--line2); }
	}
	.count { margin-bottom: 12px; }
	.feed-links { flex-wrap: wrap; justify-content: flex-end; }
	.rows { border-top: 1px solid var(--line); }
	.more { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 32px; }
</style>
