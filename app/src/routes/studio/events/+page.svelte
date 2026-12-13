<script lang="ts">
	import * as api from '$lib/api';
	import { page } from '$app/state';
	import { canCreateEvents } from '$lib/auth.svelte';
	import { STATUS, typeName } from '$lib/eventTypes';
	import { fDate, fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import type { EventStatus, ManagedEvent } from '$lib/types';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import { scrollFade } from '$lib/actions/scrollFade';

	let evs = $state<ManagedEvent[]>([]);
	let loading = $state(true);
	let error = $state('');
	type Show = 'upcoming' | 'past' | 'all' | EventStatus;
	const SHOWS: [Show, string][] = [['upcoming', 'Upcoming'], ['draft', 'Drafts'], ['pending_review', 'Awaiting approval'], ['past', 'Past'], ['all', 'All']];
	const asked = page.url.searchParams.get('show');
	let show = $state<Show>(SHOWS.some(([k]) => k === asked) ? (asked as Show) : 'upcoming');
	let q = $state('');

	$effect(() => {
		api.managedEvents()
			.then((m) => (evs = m))
			.catch((e) => (error = errText(e)))
			.finally(() => (loading = false));
	});

	const list = $derived.by(() => {
		const now = Date.now();
		const w = q.trim().toLowerCase();
		return evs
			.filter((e) => {
				const past = Date.parse(e.ends_at) < now;
				if (show === 'upcoming' && past) return false;
				if (show === 'past' && !past) return false;
				if (show !== 'upcoming' && show !== 'past' && show !== 'all' && e.status !== show) return false;
				if (w && !`${e.title} ${e.host_name} ${typeName(e.type)}`.toLowerCase().includes(w)) return false;
				return true;
			})
			.sort((a, b) => (show === 'past' ? -1 : 1) * (Date.parse(a.starts_at) - Date.parse(b.starts_at)));
	});
</script>

<!-- "Create an event" lives in the Studio top bar only. -->
<div class="page-h">
	<div><h1 class="h2">Events</h1><p>Events you run or help with.</p></div>
</div>

<div class="bar2">
	<div class="seg" role="group" aria-label="Show" use:scrollFade>
		{#each SHOWS as [k, v]}
			<button type="button" aria-pressed={show === k} onclick={() => (show = k as typeof show)}>{v}</button>
		{/each}
	</div>
	<input type="search" placeholder="Search" aria-label="Search events" bind:value={q} />
</div>

{#if loading}
	<div class="loading"><span class="spinner"></span> Loading</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else if !list.length}
	<div class="empty">Nothing here.{#if canCreateEvents()} <a href="/studio/events/new">Create an event</a>{/if}</div>
{:else}
	<div class="tablecard">
		<table class="dtable">
			<thead>
				<tr><th class="grow">Event</th><th>When</th><th>Status</th><th class="n">Confirmed</th><th class="n">Requests</th><th class="n">Waitlist</th><th class="n">Checked in</th></tr>
			</thead>
			<tbody>
				{#each list as e (e.id)}
					<tr>
						<td>
							<a href="/studio/events/{e.id}" class="ev"><b>{e.title}</b></a>
							<div class="row small"><TypeTag type={e.type} /><span class="muted">{e.host_name}</span></div>
						</td>
						<td class="nowrap" data-label="When">{fDate(e.starts_at)}<br /><span class="note">{fTime(e.starts_at)}</span></td>
						<td data-label="Status"><span class="status {e.status}">{STATUS[e.status]}</span></td>
						<td class="n" data-label="Confirmed">{e.approved} / {e.capacity}</td>
						<td class="n" data-label="Requests">{#if e.pending}<b>{e.pending}</b>{:else}0{/if}</td>
						<td class="n" data-label="Waitlist">{e.waitlist}</td>
						<td class="n" data-label="Checked in">{e.checked_in}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="note total">{list.reduce((s, e) => s + e.checked_in, 0)} checked in across the {list.length === 1 ? 'event' : `${list.length} events`} shown. Studio Overview counts all your events, past and upcoming.</p>
{/if}

<style>
	.bar2 { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
	.bar2 input { max-width: 260px; }
	@media (max-width: 560px) { .bar2 input { max-width: none; } }
	.ev { color: var(--ink); text-decoration: none; }
	.ev:hover { text-decoration: underline; }
	td .row { gap: 8px; margin-top: 4px; }
	.total { margin-top: 10px; }
</style>
