<script lang="ts">
	import * as api from '$lib/api';
	import { auth, displayName, isAdmin } from '$lib/auth.svelte';
	import { STATUS } from '$lib/eventTypes';
	import { fWhen, plural } from '$lib/format';
	import { errText } from '$lib/supabase';
	import type { ManagedEvent } from '$lib/types';
	import DateBox from '$lib/components/DateBox.svelte';

	let evs = $state<ManagedEvent[]>([]);
	let toReview = $state(0);
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		void auth.user?.id;
		Promise.all([api.managedEvents(), isAdmin() ? api.pendingReview() : Promise.resolve([])])
			.then(([m, r]) => { evs = m; toReview = r.length; })
			.catch((e) => (error = errText(e)))
			.finally(() => (loading = false));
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
		<div class="card kpi"><span>Upcoming events</span><b>{totals.upcoming}</b></div>
		<div class="card kpi"><span>Confirmed places</span><b>{totals.confirmed}</b></div>
		<div class="card kpi"><span>Requests to confirm</span><b>{totals.pending}</b></div>
		<div class="card kpi"><span>Check-ins, all time</span><b>{totals.attended}</b></div>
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
				<div class="empty">No upcoming events. <a href="/studio/events/new">Create one</a></div>
			{/if}
		</section>
		<section class="card c5">
			<div class="card-h"><h2 class="h3">Needs your attention</h2></div>
			{#if attention.length}
				<ul class="list">
					{#each attention as a}
						<li><a href={a.href}><b>{a.e.title}</b></a><small>{a.text}</small></li>
					{/each}
				</ul>
			{:else}
				<p class="muted">All clear. Nothing needs you right now.</p>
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
	.list li { display: flex; flex-direction: column; }
</style>
