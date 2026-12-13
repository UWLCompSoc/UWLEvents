<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth, displayName } from '$lib/auth.svelte';
	import { REG_STATUS, isCompetition } from '$lib/eventTypes';
	import { ago, fWhen, isPast } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Announcement, MyTeamResult, Registration, Ticket, UwlEvent } from '$lib/types';
	import { outcomeLabel } from '$lib/competition';
	import DateBox from '$lib/components/DateBox.svelte';
	import EventCard from '$lib/components/EventCard.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import TicketPass from '$lib/components/TicketPass.svelte';
	import { savedStyle, type TicketStyle } from '$lib/ticketDesign';
	import { platformName } from '$lib/siteConfig';

	type Row = Registration & { event: UwlEvent };
	let rows = $state<Row[]>([]);
	let anns = $state<Announcement[]>([]);
	let suggest = $state<UwlEvent[]>([]);
	let results = $state<Record<string, MyTeamResult>>({});
	let loading = $state(true);
	let error = $state('');
	let tab = $state<'upcoming' | 'past'>('upcoming');
	let open = $state(false);
	let current: { e: UwlEvent; t: Ticket } | null = $state(null);

	$effect(() => {
		if (!auth.ready) return;
		if (!auth.user) { goto('/signin?next=/my', { replaceState: true }); return; }
		const uid = auth.user.id;
		api.myRegistrations(uid)
			.then(async (r) => {
				rows = r;
				// A short list leaves the page bare, so suggest what's on next.
				if (r.filter((x) => !isPast(x.event)).length < 3) {
					const mineIds = new Set(r.map((x) => x.event_id));
					api.publishedEvents().then((evs) => (suggest = evs.filter((e) => !mineIds.has(e.id) && !isPast(e)).slice(0, 3))).catch(() => {});
				}
				const live = r.filter((x) => !isPast(x.event) && x.status !== 'declined').map((x) => x.event_id);
				anns = await api.myAnnouncements(live).catch(() => []);
				// Published hackathon results, so people see how their team did without hunting for it.
				const done = r.filter((x) => x.status === 'approved' && isCompetition(x.event.type) && x.event.results_published_at);
				const got = await Promise.all(done.map((x) => api.myTeamResult(x.event_id).catch(() => null)));
				results = Object.fromEntries(done.map((x, i) => [x.event_id, got[i]]).filter(([, v]) => v)) as Record<string, MyTeamResult>;
			})
			.catch((e) => (error = errText(e)))
			.finally(() => (loading = false));
	});

	const upcoming = $derived(rows.filter((r) => !isPast(r.event)).sort((a, b) => Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at)));
	const past = $derived(rows.filter((r) => isPast(r.event)));
	const list = $derived(tab === 'upcoming' ? upcoming : past);
	const titleOf = (id: string) => rows.find((r) => r.event_id === id)?.event.title ?? '';

	async function show(r: Row) {
		try {
			const t = await api.myTicket(r.event_id);
			if (!t?.token) { toast('Your ticket appears once your place is confirmed'); return; }
			current = { e: r.event, t };
			open = true;
		} catch (e) { toast(errText(e), true); }
	}

	async function cancel(r: Row) {
		if (!confirm(r.status === 'approved' ? 'Cancel your place? You may lose it to the waitlist.' : 'Leave the waitlist for this event?')) return;
		try {
			await api.cancelRegistration(r.event_id);
			rows = rows.filter((x) => x.id !== r.id);
			toast('Your place is cancelled');
		} catch (e) { toast(errText(e), true); }
	}
	let ticketStyle = $state<TicketStyle>(savedStyle());
</script>

<svelte:head><title>My tickets · {platformName}</title></svelte:head>

<div class="wrap band">
	<div class="page-h"><h1>My tickets</h1><p>Everything you’ve registered for.</p></div>

	{#if loading}
		<div class="loading"><span class="spinner"></span> Loading your tickets</div>
	{:else if error}
		<p class="notice bad" role="alert">{error}</p>
	{:else}
		{#if anns.length}
			<section class="anns">
				<h2 class="h4">Latest updates</h2>
				{#each anns.slice(0, 3) as a (a.id)}
					<div class="ann"><b class="small">{titleOf(a.event_id)}</b><p>{a.body}</p><span class="note">{ago(a.created_at)}</span></div>
				{/each}
			</section>
		{/if}

		<div class="tabsbar" role="tablist">
			<button role="tab" type="button" aria-selected={tab === 'upcoming'} onclick={() => (tab = 'upcoming')}>Upcoming ({upcoming.length})</button>
			<button role="tab" type="button" aria-selected={tab === 'past'} onclick={() => (tab = 'past')}>Past ({past.length})</button>
		</div>

		{#if !list.length}
			<div class="empty act">
				{#if tab === 'upcoming'}
					<p>You haven’t booked anything yet. Every ticket is free.</p>
					<a class="btn sm pri" href="/explore">Find an event</a>
				{:else}
					<p>Events you go to will show up here, with any results and certificates.</p>
					<a class="btn sm" href="/explore">See what’s coming up</a>
				{/if}
			</div>
		{:else}
			<ul class="tix">
				{#each list as r (r.id)}
					<li>
						<DateBox start={r.event.starts_at} type={r.event.type} />
						<div class="b">
							<a href="/events/{r.event.slug}"><b>{r.event.title}</b></a>
							<span class="note">{fWhen(r.event.starts_at, r.event.ends_at)} · {r.event.mode === 'online' ? 'Online' : r.event.venue.split(',')[0]}</span>
						</div>
						<div class="s">
							{#if tab === 'past'}
								<span class="tag {r.checked_in_at ? 'ok' : 'grey'}">{r.checked_in_at ? 'Attended' : 'Didn’t attend'}</span>
								{@const res = results[r.event_id]?.outcomes.find((o) => !o.track_id)}
								{#if res}
									<span class="tag {res.outcome === 'winner' ? 'wine' : res.outcome === 'shortlisted' ? 'ok' : 'grey'}">{outcomeLabel(res.outcome, res.placement)}</span>
									<a class="btn sm" href="/events/{r.event.slug}/home#result">See your result</a>
								{/if}
							{:else}
								<span class="tag {r.status === 'approved' ? 'ok' : r.status === 'declined' ? 'bad' : 'warn'}">{REG_STATUS[r.status]}</span>
								{#if r.status === 'approved'}<button class="btn sm pri" type="button" onclick={() => show(r)}>Ticket</button>{/if}
								{#if r.status === 'approved' && isCompetition(r.event.type)}<a class="btn sm" href="/events/{r.event.slug}/home">Hackathon home</a>{/if}
								{#if r.status !== 'declined'}<button class="linkbtn quiet cancel" type="button" onclick={() => cancel(r)}>{r.status === 'approved' ? 'Cancel my place' : 'Leave'}<span class="sr"> – {r.event.title}</span></button>{/if}
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if tab === 'upcoming' && upcoming.length < 3 && suggest.length}
			<section class="sec">
				<div class="row-h"><h2 class="h3">Coming up next</h2><a href="/explore">See all events</a></div>
				<div class="grid g3">
					{#each suggest as e (e.id)}<EventCard {e} />{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>

<Modal bind:open title="Your ticket" wide xl={ticketStyle === 'wide'}>
	{#if current}
		<TicketPass e={current.e} name={displayName()} ticket={current.t} bind:style={ticketStyle} />
		<p class="small muted" style="text-align:center;margin-top:14px">Show the QR at the door, or save the ticket image for offline access.</p>
	{/if}
</Modal>

<style>
	.anns { margin-bottom: 28px; display: flex; flex-direction: column; gap: 8px; }
	.ann { padding: 12px 16px; border-radius: var(--r); background: var(--skyl); }
	.tix { list-style: none; margin: 0; padding: 0; }
	.tix li { display: flex; align-items: center; gap: 16px; padding: 16px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
	.b { flex: 1; display: flex; flex-direction: column; min-width: 200px; }
	.b a { color: var(--ink); text-decoration: none; }
	.b a:hover { text-decoration: underline; }
	.row-h { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
	.row-h h2 { margin: 0; }
	.s { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
	.s .cancel { margin-left: 4px; }
	.s .cancel:hover { color: var(--bad); }
	/* Phones: the actions get their own line under the event, with the date box's indent. */
	@media (max-width: 640px) {
		.tix li { gap: 12px 14px; }
		.b { min-width: 0; flex: 1 1 calc(100% - 80px); }
		.s { flex: 1 1 100%; padding-left: 70px; }
	}
</style>
