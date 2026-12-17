<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { STATUS, isCompetition } from '$lib/eventTypes';
	import { fWhen, plural } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { ManagedEvent, UwlEvent } from '$lib/types';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import EventForm from '$lib/studio/EventForm.svelte';
	import MediaUpload from '$lib/studio/MediaUpload.svelte';
	import RegistrationsTab from '$lib/studio/RegistrationsTab.svelte';
	import CheckinTab from '$lib/studio/CheckinTab.svelte';
	import AnnouncementsTab from '$lib/studio/AnnouncementsTab.svelte';
	import CompetitionTab from '$lib/studio/CompetitionTab.svelte';
	import SettingsTab from '$lib/studio/SettingsTab.svelte';
	import TeamMatchingTab from '$lib/studio/TeamMatchingTab.svelte';
	import SubmissionsTab from '$lib/studio/SubmissionsTab.svelte';
	import JudgingManagementTab from '$lib/studio/JudgingManagementTab.svelte';
	import LiveManagementTab from '$lib/studio/LiveManagementTab.svelte';
	import CareersTab from '$lib/studio/CareersTab.svelte';
	import RecapTab from '$lib/studio/RecapTab.svelte';
	import OpenBadgesTab from '$lib/studio/OpenBadgesTab.svelte';
	import ResultsTab from '$lib/studio/ResultsTab.svelte';
	import QuestionsTab from '$lib/studio/QuestionsTab.svelte';
	import PartnersTab from '$lib/studio/PartnersTab.svelte';
	import QuestsMentorsTab from '$lib/studio/QuestsMentorsTab.svelte';
	import { auth, isOrganiser } from '$lib/auth.svelte';
	import { preview } from '$lib/preview.svelte';
	import JudgeBriefing from '$lib/studio/JudgeBriefing.svelte';
	import { configAgenda, isHackathon } from '$lib/hackathonEvent';
	import { HACKATHON } from '$lib/hackathon';

	type Tab = 'overview' | 'details' | 'images' | 'partners' | 'registrations' | 'checkin' | 'announcements' | 'questions' | 'live' | 'teams' | 'quests' | 'submissions' | 'judging' | 'results' | 'competition' | 'careers' | 'recap' | 'badges' | 'settings';

	let e = $state<UwlEvent | null>(null);
	let stats = $state<ManagedEvent | null>(null);
	let loading = $state(true);
	let error = $state('');
	let formKey = $state(0);

	async function load(id: string) {
		loading = true;
		error = '';
		try {
			const [ev, all] = await Promise.all([api.eventById(id), api.managedEvents()]);
			e = ev;
			stats = all.find((m) => m.id === id) ?? null;
			if (stats) localStorage.setItem(`uwl-offline-event-${id}`, JSON.stringify({ event: ev, stats }));
		} catch (x) {
			try {
				const cached = JSON.parse(localStorage.getItem(`uwl-offline-event-${id}`) ?? 'null');
				if (cached?.event?.id === id && cached?.stats?.id === id) {
					e = cached.event;
					stats = cached.stats;
				} else error = errText(x);
			} catch { error = errText(x); }
		} finally {
			loading = false;
		}
	}
	async function refreshStats() {
		if (!e) return;
		stats = (await api.managedEvents().catch(() => [])).find((m) => m.id === e!.id) ?? stats;
	}
	// Load only when the event changes. Switching tabs changes the query string, which must not reload the
	// page (that remounted the tab bar and reset its scroll position).
	const id = $derived(page.params.id!);
	$effect(() => { load(id); });

	// "View as" preview: the tabs and read-only rules of the previewed role (lib/preview.svelte.ts).
	const as = $derived(isOrganiser() ? preview.role : null);
	const canManage = $derived(!as && (stats?.can_manage ?? false));
	// Lecturers: a read-only view (enforced in the database too: 42_studio_roles.sql).
	const lecturer = $derived(as === 'lecturer' || (!as && !canManage && !!e && auth.roles.some((r) => r.role === 'lecturer' && r.event_id === e!.id)));
	const tabs = $derived.by(() => {
		if (!e) return [] as { k: Tab; label: string }[];
		if (lecturer) {
			const t: { k: Tab; label: string }[] = [{ k: 'overview', label: 'Overview' }];
			if (isCompetition(e.type)) t.push({ k: 'teams', label: 'Teams' }, { k: 'submissions', label: 'Submissions' }, { k: 'judging', label: 'Judging' },
				{ k: 'results', label: e.results_published_at ? 'Results' : 'Results (draft)' });
			return t;
		}
		if (!canManage) return [{ k: 'checkin' as Tab, label: 'Check-in' }];
		const t: { k: Tab; label: string }[] = [
			{ k: 'overview', label: 'Overview' },
			{ k: 'details', label: 'Details' },
			{ k: 'images', label: 'Images' },
			{ k: 'partners', label: 'Partners' },
			{ k: 'registrations', label: `Registrations${stats?.pending ? ` (${stats.pending})` : ''}` },
			{ k: 'checkin', label: 'Check-in' },
			{ k: 'announcements', label: 'Updates' },
			{ k: 'questions', label: 'Questions' },
			{ k: 'live', label: 'Live' }
		];
		if (isCompetition(e.type)) t.push({ k: 'competition', label: 'Competition setup' });
		if (isCompetition(e.type)) t.push({ k: 'teams', label: 'Teams' });
		if (isCompetition(e.type)) t.push({ k: 'quests', label: 'Quests & mentors' });
		if (isCompetition(e.type)) t.push({ k: 'submissions', label: 'Submissions' });
		if (isCompetition(e.type)) t.push({ k: 'judging', label: 'Judging' });
		if (isCompetition(e.type)) t.push({ k: 'results', label: e.results_published_at ? 'Results' : 'Results (draft)' });
		if (e.type === 'careers') t.push({ k: 'careers', label: 'Employers' });
		t.push({ k: 'recap', label: 'Recap & feedback' });
		t.push({ k: 'badges', label: 'Credentials' });
		t.push({ k: 'settings', label: 'Settings' });
		return t;
	});
	const tab = $derived.by(() => {
		const want = page.url.searchParams.get('tab') as Tab | null;
		return tabs.find((t) => t.k === want)?.k ?? tabs[0]?.k ?? 'overview';
	});

	// Keep the active tab visible in the scrolling tab bar, without moving the page.
	let tabbar = $state<HTMLElement | null>(null);
	$effect(() => {
		void tab;
		const b = tabbar?.querySelector<HTMLElement>('[aria-pressed="true"]');
		if (!tabbar || !b) return;
		const l = b.offsetLeft - tabbar.offsetLeft, r = l + b.offsetWidth;
		if (l < tabbar.scrollLeft) tabbar.scrollTo({ left: l - 16 });
		else if (r > tabbar.scrollLeft + tabbar.clientWidth) tabbar.scrollTo({ left: r - tabbar.clientWidth + 16 });
	});
	const agendaDays = $derived(e && isHackathon(e) ? HACKATHON.agenda.map((d, i) => ({ label: d.label, items: configAgenda().filter((a) => a.day === i + 1) })) : []);

	function go(k: Tab) {
		const u = new URL(page.url);
		u.searchParams.set('tab', k);
		goto(u, { replaceState: true, noScroll: true, keepFocus: true });
	}

	function updated(ev: UwlEvent) {
		e = ev;
		refreshStats();
	}

	async function saveDetails(input: api.EventInput) {
		if (!e) return;
		try {
			updated(await api.updateEvent(e.id, input));
			toast('Changes saved');
		} catch (x) {
			throw new Error(errText(x));
		}
	}

	const fill = $derived(stats && e ? Math.min(100, (stats.approved / e.capacity) * 100) : 0);
	const todo = $derived.by(() => {
		if (!e || !stats) return [];
		const items: { text: string; tab: Tab }[] = [];
		if (e.status === 'draft') items.push({ text: 'Publish the event so people can register', tab: 'settings' });
		if (stats.pending) items.push({ text: `Confirm or decline ${plural(stats.pending, 'request')}`, tab: 'registrations' });
		if (!e.banner_path) items.push({ text: 'Add a banner image', tab: 'details' });
		if (!e.about) items.push({ text: 'Describe the event so people know what to expect', tab: 'details' });
		if (isCompetition(e.type) && !e.max_team_size) items.push({ text: 'Set the team size, checkpoints and judging criteria', tab: 'competition' });
		if (!e.contact_name) items.push({ text: 'Name an organiser contact so people know who to ask', tab: 'details' });
		return items;
	});
</script>

{#if loading}
	<div class="loading"><span class="spinner"></span> Loading event</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else if !e || !stats}
	<h1 class="h2">Event not found</h1>
	<p class="muted" style="margin-top:8px">It may have been deleted, or you don’t have access to it. <a href="/studio/events">Back to events</a></p>
{:else}
	<div class="hd">
		<a href="/studio/events" class="small back">← Events</a>
		<div class="row tags"><TypeTag type={e.type} /><span class="status {e.status}">{STATUS[e.status]}</span></div>
		<h1 class="h2">{e.title}</h1>
		<p class="muted">{fWhen(e.starts_at, e.ends_at)} · {e.mode === 'online' ? 'Online' : e.venue} · {e.host?.name}</p>
	</div>

	{#if tabs.length > 1}
		<div class="tabsbar" role="group" aria-label="Event sections" bind:this={tabbar}>
			{#each tabs as t}
				<button type="button" aria-pressed={tab === t.k} onclick={() => go(t.k)}>{t.label}</button>
			{/each}
		</div>
	{/if}

	{#key `${e.id}:${tab}`}
	<div>
		{#if tab === 'overview'}
			<div class="grid g4 kpis">
				<div class="card kpi"><span>Confirmed</span><b>{stats.approved}<small> / {e.capacity}</small></b><div class="bar"><i style="width:{fill}%"></i></div></div>
				<div class="card kpi"><span>Requests</span><b>{stats.pending}</b></div>
				<div class="card kpi"><span>Waitlist</span><b>{stats.waitlist}</b></div>
				<div class="card kpi"><span>Checked in</span><b>{stats.checked_in}</b></div>
			</div>
			{#if lecturer}
				<p class="notice">You have read-only access as a lecturer: teams, submissions, judging progress and results. Nothing here can be changed from your account.</p>
				{#if isHackathon(e)}<div class="brief"><JudgeBriefing audience="lecturer" /></div>{/if}
			{/if}
			{#if !lecturer}
			<div class="dash">
				<div class="card c7">
					<h2 class="h3" style="margin-bottom:10px">To do</h2>
					{#if todo.length}
						<ul class="list">{#each todo as t}<li class="row"><span class="grow">{t.text}</span><button class="btn xs" type="button" onclick={() => go(t.tab)}>Go</button></li>{/each}</ul>
					{:else}
						<p class="muted">Everything’s set. Share the link and get ready for the day.</p>
					{/if}
				</div>
				<div class="card c5 stack">
					<h2 class="h3">Quick links</h2>
					{#if e.status !== 'draft'}<a class="btn block" href="/events/{e.slug}" target="_blank" rel="noopener">View public page ↗</a>{/if}
					<button class="btn block" type="button" onclick={() => go('checkin')}>Open check-in</button>
					<button class="btn block" type="button" onclick={() => go('announcements')}>Post an update</button>
					<button class="btn block" type="button" onclick={() => go('live')}>Open live tools</button>
				</div>
			</div>
			{/if}
			{#if agendaDays.length}
				<section class="card stack sched" aria-labelledby="sched-h">
					<h2 class="h3" id="sched-h">Schedule</h2>
					<div class="days">
						{#each agendaDays as d (d.label)}
							<div><h3 class="h4">{d.label}</h3><ul class="list">{#each d.items as a (a.time + a.title)}<li class="row"><span class="t">{a.time}</span><span class="grow">{a.title}</span></li>{/each}</ul></div>
						{/each}
					</div>
				</section>
			{/if}
		{:else if tab === 'details'}
			<div class="stack" style="max-width:820px">
				{#key formKey}
					<EventForm initial={e} mode="edit" onsave={saveDetails} />
				{/key}
			</div>
		{:else if tab === 'images'}
			<div class="stack" style="max-width:820px">
				<MediaUpload {e} onchange={updated} />
				<p class="hint">Images are resized on your device before upload. Banner and logo images are shown on the public event page.</p>
			</div>
		{:else if tab === 'registrations'}
			<RegistrationsTab {e} onchange={refreshStats} />
		{:else if tab === 'checkin'}
			<CheckinTab {e} preview={as === 'checkin'} />
		{:else if tab === 'announcements'}
			<AnnouncementsTab {e} />
		{:else if tab === 'live'}
			<LiveManagementTab {e} />
		{:else if tab === 'teams'}
			<TeamMatchingTab {e} readOnly={lecturer} />
		{:else if tab === 'quests'}
			<QuestsMentorsTab {e} />
		{:else if tab === 'submissions'}
			<SubmissionsTab {e} />
		{:else if tab === 'judging'}
			<JudgingManagementTab {e} readOnly={lecturer} />
		{:else if tab === 'results'}
			<ResultsTab {e} onchange={updated} readOnly={lecturer} />
		{:else if tab === 'questions'}
			<QuestionsTab {e} />
		{:else if tab === 'partners'}
			<PartnersTab {e} />
		{:else if tab === 'competition'}
			<CompetitionTab {e} onchange={updated} />
		{:else if tab === 'careers'}
			<CareersTab {e} />
		{:else if tab === 'recap'}
			<RecapTab {e} />
		{:else if tab === 'badges'}
			<OpenBadgesTab {e} />
		{:else if tab === 'settings'}
			<SettingsTab {e} onchange={(ev) => { updated(ev); formKey++; }} />
		{/if}
	</div>
	{/key}
{/if}

<style>
	.hd { margin-bottom: 20px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
	.back { text-decoration: none; }
	.tags { gap: 8px; }
	.kpis { margin-bottom: 16px; }
	.kpi small { font-size: 16px; color: var(--mute); letter-spacing: 0; }
	.kpi .bar { margin-top: 10px; }
	.sched { margin-top: 16px; }
	.brief { margin-top: 16px; }
	.days { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; }
	.days .t { min-width: 96px; color: var(--mute); font-variant-numeric: tabular-nums; }
</style>
