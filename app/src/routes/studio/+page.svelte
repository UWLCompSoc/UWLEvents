<script lang="ts">
	import * as api from '$lib/api';
	import { auth, canCreateEvents, displayName, isAdmin } from '$lib/auth.svelte';
	import { STATUS } from '$lib/eventTypes';
	import { fWhen, plural } from '$lib/format';
	import { errText } from '$lib/supabase';
	import type { ManagedEvent } from '$lib/types';
	import DateBox from '$lib/components/DateBox.svelte';
	import { goto } from '$app/navigation';
	import { multiEvent } from '$lib/siteConfig';
	import { HACKATHON } from '$lib/hackathon';

	let evs = $state<ManagedEvent[]>([]);
	let toReview = $state(0);
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		void auth.user?.id;
		Promise.all([api.managedEvents(), isAdmin() ? api.pendingReview() : Promise.resolve([])])
			.then(([m, r]) => {
				// Single-event mode: Studio opens straight into the hackathon for anyone with a role there
				// (organisers, lecturers, check-in volunteers; judges go to Judging from the layout).
				const hack = !multiEvent && m.find((e) => e.slug === HACKATHON.slug);
				if (hack) { goto(`/studio/events/${hack.id}`, { replaceState: true }); return; }
				evs = m; toReview = r.length;
				loading = false;
			})
			.catch((e) => { error = errText(e); loading = false; });
	});

	const now = Date.now();
	const upcoming = $derived(evs.filter((e) => Date.parse(e.ends_at) > now).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)));
	const totals = $derived({
		upcoming: upcoming.filter((e) => e.status === 'published').length,
		confirmed: upcoming.reduce((s, e) => s + e.approved, 0),
		pending: upcoming.reduce((s, e) => s + e.pending, 0),
		attended: evs.reduce((s, e) => s + e.checked_in, 0)
	});
	const attention = $derived([
		...upcoming.filter((e) => e.can_manage && e.pending > 0).map((e) => ({ e, text: `${plural(e.pending, 'request')} to confirm`, href: `/studio/events/${e.id}?tab=registrations` })),
		...upcoming.filter((e) => e.can_manage && e.status === 'draft').map((e) => ({ e, text: 'Still a draft. Publish it so students can register', href: `/studio/events/${e.id}?tab=settings` })),
		...upcoming.filter((e) => e.status === 'pending_review').map((e) => ({ e, text: 'Waiting for the events team to approve it', href: `/studio/events/${e.id}` }))
	]);
	const hour = new Date().getHours();
</script>

<div class="page-h">
	<h1 class="h2">{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {displayName().split(' ')[0]}</h1>
	<p>Here’s what’s happening with your events.</p>
</div>

{#if loading}
	<div class="loading"><span class="spinner"></span> Loading</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else}
	<div class="grid g4 kpis">
		<div class="card kpi"><span>Upcoming events</span><b>{totals.upcoming}</b><small>Published</small></div>
		<div class="card kpi"><span>Confirmed places</span><b>{totals.confirmed}</b><small>Upcoming events</small></div>
		<div class="card kpi"><span>Requests to confirm</span><b>{totals.pending}</b><small>Upcoming events</small></div>
		<a class="card kpi link" href="/studio/events?show=all"><span>Checked in</span><b>{totals.attended}</b><small>All {plural(evs.length, 'event')}, past and upcoming</small></a>
	</div>

	{#if toReview}
		<a class="notice warn" href="/studio/review" style="text-decoration:none;color:inherit">
			<b>{plural(toReview, 'event')} from student organisers {toReview === 1 ? 'is' : 'are'} waiting for your approval.</b>
			<span class="grow"></span><span>Review</span>
		</a>
	{/if}

	<div class="dash">
		<section class="card c7">
			<div class="card-h"><h2 class="h3">Coming up</h2><a href="/studio/events">All events</a></div>
			{#if upcoming.length}
				<ul class="evs">
					{#each upcoming.slice(0, 6) as e (e.id)}
						<li>
							<DateBox start={e.starts_at} type={e.type} />
							<a href="/studio/events/{e.id}" class="grow"><b>{e.title}</b><span class="note">{fWhen(e.starts_at, e.ends_at)}</span></a>
							<span class="nums">
								<span class="status {e.status}">{STATUS[e.status]}</span>
								<span class="note">{e.approved} / {e.capacity}</span>
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="empty">No upcoming events.{#if canCreateEvents()} Use “Create an event” at the top to add one.{/if}</div>
			{/if}
		</section>
		<section class="card c5 side">
			<div class="card-h"><h2 class="h3">Needs your attention</h2>{#if attention.length}<span class="tag warn">{attention.length}</span>{/if}</div>
			{#if attention.length}
				<ul class="todo">
					{#each attention.slice(0, 6) as a}
						<li><a href={a.href}><span class="grow"><b>{a.e.title}</b><small>{a.text}</small></span><span class="chev" aria-hidden="true">→</span></a></li>
					{/each}
				</ul>
				{#if attention.length > 6}<p class="note more">and {attention.length - 6} more in <a href="/studio/events">Events</a></p>{/if}
			{:else}
				<div class="clear"><span class="tick" aria-hidden="true">✓</span><span><b>All clear</b><small>Nothing needs you right now.</small></span></div>
			{/if}
		</section>
	</div>
{/if}

<style>
	.kpis { margin-bottom: 16px; }
	.evs { list-style: none; margin: 0; padding: 0; }
	.evs li { display: flex; gap: 14px; align-items: center; padding: 12px 0; border-top: 1px solid var(--line); }
	.evs a { display: flex; flex-direction: column; text-decoration: none; color: var(--ink); }
	.evs a:hover b { text-decoration: underline; }
	.nums { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
	.dash { align-items: start; }
	.side { align-self: start; }
	.side .card-h { margin-bottom: 8px; }
	.todo { list-style: none; margin: 0; padding: 0; }
	.todo li + li { border-top: 1px solid var(--line); }
	.todo a { display: flex; align-items: center; gap: 12px; padding: 12px 0; text-decoration: none; color: var(--ink); }
	.todo a .grow { display: flex; flex-direction: column; gap: 2px; }
	.todo small, .clear small { color: var(--mute); font-size: 13.5px; }
	.todo a:hover b { color: var(--link); }
	.chev { color: var(--mute); }
	.more { margin-top: 8px; }
	.clear { display: flex; gap: 12px; align-items: center; padding: 8px 0 4px; }
	.clear span:last-child { display: flex; flex-direction: column; }
	.tick { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--okl); color: var(--ok); font-weight: 700; flex: none; }
</style>
