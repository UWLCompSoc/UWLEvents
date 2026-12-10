<script lang="ts">
	// The hackathon home: one page a participant can keep open for the whole event.
	// Open to confirmed attendees, the event's organisers, and people with a role on the event (judges, volunteers).
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { auth, canPublishFor, displayName } from '$lib/auth.svelte';
	import { MODES, isCompetition } from '$lib/eventTypes';
	import { ago, fDate, fTime, fWhen, isLive, isPast, plural } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { contactEmail, platformName } from '$lib/siteConfig';
	import { dayCount, savedStyle, type TicketStyle } from '$lib/ticketDesign';
	import type { Announcement, CheckpointStep, Criterion, EventTeam, Registration, TeamSubmission, Ticket, UwlEvent } from '$lib/types';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import TicketPass from '$lib/components/TicketPass.svelte';
	import CheckpointPanel from '$lib/components/CheckpointPanel.svelte';
	import TeamManagement from '$lib/components/TeamManagement.svelte';
	import LiveInteractions from '$lib/components/LiveInteractions.svelte';

	let e = $state<UwlEvent | null>(null);
	let loading = $state(true);
	let error = $state('');
	let reg = $state<Registration | null>(null);
	let ticket = $state<Ticket | null>(null);
	let cps = $state<CheckpointStep[]>([]);
	let crit = $state<Criterion[]>([]);
	let anns = $state<Announcement[]>([]);
	let team = $state<EventTeam | null>(null);
	let project = $state<TeamSubmission | null>(null);
	let ticketOpen = $state(false);
	let ticketStyle = $state<TicketStyle>(savedStyle());
	let role = $state<'attendee' | 'organiser' | 'judge' | 'crew'>('attendee');

	$effect(() => {
		const slug = page.params.slug!;
		if (!auth.ready) return;
		if (!auth.user) { goto(`/signin?next=${encodeURIComponent(page.url.pathname)}`, { replaceState: true }); return; }
		load(slug, auth.user.id);
	});

	async function load(slug: string, uid: string) {
		loading = true;
		error = '';
		try {
			const ev = await api.eventBySlug(slug);
			if (!ev || !isCompetition(ev.type)) { goto(ev ? `/events/${slug}` : '/explore', { replaceState: true }); return; }
			const r = await api.myRegistration(ev.id, uid).catch(() => null);
			const eventRole = auth.roles.find((m) => m.event_id === ev.id);
			const organiser = canPublishFor(ev.host_id) || ev.created_by === uid;
			const attendee = r?.status === 'approved';
			if (!attendee && !organiser && !eventRole) {
				toast('The hackathon home is for people with a confirmed ticket.', true);
				goto(`/events/${slug}`, { replaceState: true });
				return;
			}
			role = attendee ? 'attendee' : organiser ? 'organiser' : eventRole?.role === 'judge' ? 'judge' : 'crew';
			const [c, k, a, t, teams, sub] = await Promise.all([
				api.checkpoints(ev.id).catch(() => []),
				api.criteria(ev.id).catch(() => []),
				api.announcements(ev.id).catch(() => []),
				attendee ? api.myTicket(ev.id).catch(() => null) : Promise.resolve(null),
				attendee ? api.eventTeams(ev.id).catch(() => []) : Promise.resolve([]),
				attendee ? api.myTeamSubmission(ev.id).catch(() => null) : Promise.resolve(null)
			]);
			const steps: CheckpointStep[] = c.map((x) => ({ id: x.id, title: x.title, description: x.description, due_at: x.due_at }));
			if (ev.submission_deadline && !steps.some((s) => s.due_at === ev.submission_deadline)) {
				steps.push({ id: 'final', title: 'Submit your project', description: 'Add your project’s name, pitch and links under “Your project and team”, then submit it before the deadline.', due_at: ev.submission_deadline, final: true });
			}
			steps.sort((x, y) => Date.parse(x.due_at) - Date.parse(y.due_at));
			e = ev;
			reg = r;
			ticket = t;
			cps = steps;
			crit = k;
			anns = a;
			team = teams.find((x) => x.members.some((m) => m.user_id === uid)) ?? null;
			project = sub;
		} catch (x) {
			error = errText(x);
		} finally {
			loading = false;
		}
	}

	async function refreshTeam() {
		const uid = auth.user?.id;
		if (!e || !uid) return;
		const [teams, sub] = await Promise.all([api.eventTeams(e.id).catch(() => []), api.myTeamSubmission(e.id).catch(() => null)]);
		team = teams.find((x) => x.members.some((m) => m.user_id === uid)) ?? null;
		project = sub;
	}

	// ---------- schedule: agenda items and checkpoints, grouped by day ----------
	const londonDay = (ts: string | number) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
	const minutes = (s: string) => { const m = s.match(/(\d{1,2})[:.](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
	type Slot = { time: string; title: string; key: number; checkpoint?: boolean };
	const schedule = $derived.by(() => {
		if (!e) return [];
		const n = Math.min(dayCount(e.starts_at, e.ends_at), 14);
		const first = Date.parse(londonDay(e.starts_at));
		const days = Array.from({ length: n }, (_, k) => ({ n: k + 1, date: fDate(first + k * 864e5 + 12 * 3600e3, { weekday: 'long', day: 'numeric', month: 'long' }), slots: [] as Slot[] }));
		let last = -1;
		for (const a of e.agenda ?? []) {
			const d = days[Math.min(Math.max((a.day ?? 1) - 1, 0), n - 1)];
			const k = minutes(a.time);
			last = k ?? last;
			d.slots.push({ time: a.time, title: a.title, key: k ?? last });
		}
		for (const c of cps) {
			const k = Math.round((Date.parse(londonDay(c.due_at)) - first) / 864e5);
			if (k < 0 || k >= n) continue;
			const t = fTime(c.due_at);
			days[k].slots.push({ time: t, title: c.final ? `Deadline: ${c.title.toLowerCase()}` : `Checkpoint: ${c.title}`, key: minutes(t)! + 0.5, checkpoint: true });
		}
		for (const d of days) d.slots = d.slots.map((s, i) => ({ s, i })).sort((x, y) => x.s.key - y.s.key || x.i - y.i).map((x) => x.s);
		return days.filter((d) => d.slots.length);
	});
	const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const totalWeight = $derived(crit.reduce((s, c) => s + Number(c.weight), 0));
	const current = $derived(cps.find((c) => Date.parse(c.due_at) > Date.now()) ?? null);
	const mapsUrl = $derived(e && e.mode !== 'online' && e.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.venue)}` : '');
	const faqs = $derived((e?.faqs ?? []).filter((f) => f.q && f.a));
	const hasInfo = $derived(!!e && (!!e.max_team_size || !!e.submission_deadline || crit.length > 0 || (e.skills?.length ?? 0) > 0 || (e.speakers?.length ?? 0) > 0));
	const isCaptain = $derived(!!team && team.captain_id === auth.user?.id);

	const sections = $derived([
		anns.length ? { id: 'updates', label: 'Updates' } : null,
		schedule.length ? { id: 'schedule', label: 'Schedule' } : null,
		hasInfo ? { id: 'information', label: 'Information' } : null,
		role === 'attendee' && e?.max_team_size ? { id: 'team', label: 'Your project and team' } : null,
		{ id: 'live', label: 'Live Q&A and polls' },
		faqs.length ? { id: 'faqs', label: 'Questions' } : null,
		{ id: 'contact', label: 'Contact' }
	].filter((s): s is { id: string; label: string } => !!s));
</script>

<svelte:head><title>{e ? `${e.title} home · ${platformName}` : `Hackathon home · ${platformName}`}</title></svelte:head>

{#if loading || !auth.ready}
	<div class="wrap band"><div class="loading"><span class="spinner"></span> Loading your hackathon home</div></div>
{:else if error}
	<div class="wrap band"><p class="notice bad" role="alert">{error}</p></div>
{:else if e}
	<div class="wrap home">
		<header class="hd">
			<a class="back note" href="/events/{e.slug}">← Event page</a>
			<div class="tags">
				<TypeTag type={e.type} />
				{#if isLive(e)}<span class="tag wine"><span class="live-dot"></span> Live now</span>{:else if isPast(e)}<span class="tag grey">Ended</span>{/if}
				{#if role !== 'attendee'}<span class="tag grey">Viewing as {role === 'organiser' ? 'organiser' : role === 'judge' ? 'judge' : 'event crew'}</span>{/if}
			</div>
			<h1>{e.title}</h1>
			<dl class="meta">
				<div><dt>When</dt><dd>{fWhen(e.starts_at, e.ends_at)}</dd></div>
				<div><dt>Format</dt><dd>{MODES[e.mode]}</dd></div>
				{#if e.mode !== 'online'}
					<div><dt>Where</dt><dd>{e.venue}{#if mapsUrl} <a href={mapsUrl} target="_blank" rel="noopener noreferrer">Open in maps<span class="sr"> (opens in a new tab)</span></a>{/if}</dd></div>
				{/if}
			</dl>
		</header>

		<div class="grid">
			{#if cps.length}<div class="cp"><CheckpointPanel steps={cps} /></div>{/if}

			<aside class="side">
				<section class="card mine" aria-labelledby="status-heading">
					<h2 class="h4" id="status-heading">Your status</h2>
					<ul>
						{#if role === 'attendee'}
							<li>
								<span class="k">Ticket</span>
								<span class="v"><span class="tag ok">Confirmed</span>{#if reg?.checked_in_at}<span class="tag ok">Checked in</span>{/if}</span>
							</li>
							{#if e.max_team_size}
								<li>
									<span class="k">Team</span>
									<span class="v">{#if team}<b>{team.name}</b><small>{plural(team.members.length, 'member')} of up to {e.max_team_size}</small>{:else}<span class="tag warn">No team yet</span><a href="#team">Form or join a team</a>{/if}</span>
								</li>
								<li>
									<span class="k">Project</span>
									<span class="v">
										{#if project?.status === 'submitted'}<span class="tag ok">Submitted</span><small>{ago(project.submitted_at!)}{#if current} · you can update it until {fTime(current.due_at)}{/if}</small>
										{:else if project}<span class="tag warn">Draft</span><small>Not submitted yet</small>
										{:else}<span class="tag grey">Not started</span>{#if team}<a href="#team">Start your project</a>{/if}{/if}
									</span>
								</li>
							{/if}
						{:else}
							<li><span class="k">Role</span><span class="v"><b>{role === 'organiser' ? 'Organiser' : role === 'judge' ? 'Judge' : 'Event crew'}</b></span></li>
						{/if}
						{#if current}
							<li><span class="k">Next deadline</span><span class="v"><b>{current.title}</b><small>{fDate(current.due_at)}, {fTime(current.due_at)}</small></span></li>
						{/if}
					</ul>
					<div class="acts">
						{#if ticket?.token}<button class="btn pri block" type="button" onclick={() => (ticketOpen = true)}>Show my ticket</button>{/if}
						{#if role === 'organiser'}<a class="btn block" href="/studio/events/{e.id}">Manage in Studio</a>{/if}
						{#if role === 'judge'}<a class="btn block" href="/studio/judging">Open judging</a>{/if}
					</div>
				</section>
				<nav class="toc" aria-label="On this page">
					<ul>{#each sections as s}<li><a href="#{s.id}">{s.label}</a></li>{/each}</ul>
				</nav>
			</aside>

			<div class="main">
				{#if anns.length}
					<section class="sec" id="updates" aria-labelledby="updates-h">
						<h2 class="h3" id="updates-h">Updates from the organiser</h2>
						<ul class="anns">{#each anns as a (a.id)}<li><p>{a.body}</p><span class="note">{ago(a.created_at)}</span></li>{/each}</ul>
					</section>
				{/if}

				{#if schedule.length}
					<section class="sec" id="schedule" aria-labelledby="schedule-h">
						<h2 class="h3" id="schedule-h">Schedule</h2>
						<p class="note tz">Times are UK time{#if viewerZone && viewerZone !== 'Europe/London'}. Your device is set to {viewerZone.replace(/_/g, ' ')}{/if}.</p>
						{#each schedule as d (d.n)}
							<h3 class="h4 day">{schedule.length > 1 || dayCount(e.starts_at, e.ends_at) > 1 ? `Day ${d.n} · ` : ''}{d.date}</h3>
							<ol class="slots">
								{#each d.slots as s}
									<li class:cpslot={s.checkpoint}><span class="t">{s.time}</span><span>{#if s.checkpoint}<span class="tag warn">Deadline</span> {/if}{s.title}</span></li>
								{/each}
							</ol>
						{/each}
					</section>
				{/if}

				{#if hasInfo}
					<section class="sec" id="information" aria-labelledby="info-h">
						<h2 class="h3" id="info-h">Information</h2>
						{#if e.max_team_size || e.submission_deadline}
							<dl class="facts compact">
								{#if e.max_team_size}<div><dt>Team size</dt><dd>{e.max_team_size === 1 ? 'Solo entries' : `Up to ${e.max_team_size} people`}</dd></div>{/if}
								{#if e.submission_deadline}<div><dt>Projects due</dt><dd>{fDate(e.submission_deadline)}, {fTime(e.submission_deadline)}</dd></div>{/if}
							</dl>
						{/if}
						{#if crit.length}
							<h3 class="h4 sub">How projects are judged</h3>
							<div class="crit">
								{#each crit as c (c.id)}
									<div>
										<div class="row"><b>{c.name}</b><span class="grow"></span><span class="note">{totalWeight ? Math.round((Number(c.weight) / totalWeight) * 100) : 0}%</span></div>
										<div class="bar"><i style="width:{totalWeight ? (Number(c.weight) / totalWeight) * 100 : 0}%"></i></div>
										{#if c.description}<p class="small muted">{c.description}</p>{/if}
									</div>
								{/each}
							</div>
						{/if}
						{#if e.speakers?.length}
							<h3 class="h4 sub">{e.speakers.length === 1 ? 'Speaker' : 'Speakers'}</h3>
							<div class="speakers">{#each e.speakers as s}<div class="sp"><Avatar name={s.name} /><span><b>{s.name}</b><small>{s.role}</small></span></div>{/each}</div>
						{/if}
						{#if e.skills?.length}
							<h3 class="h4 sub">Skills you’ll build</h3>
							<div class="tags">{#each e.skills as s}<span class="tag">{s}</span>{/each}</div>
						{/if}
					</section>
				{/if}

				{#if role === 'attendee' && e.max_team_size}
					<section class="sec" id="team" aria-labelledby="team-h">
						<h2 class="h3" id="team-h">Your project and team</h2>
						{#if team}
							<div class="card summary">
								<div class="row"><b class="grow">{team.name}</b>{#if team.invite_code && isCaptain}<span class="note">Invite code <code>{team.invite_code}</code></span>{/if}</div>
								{#if project?.title}<p><b>{project.title}</b>{#if project.tagline} · {project.tagline}{/if}</p>{/if}
								<ul class="members">
									{#each team.members as m (m.user_id)}
										<li><Avatar name={m.full_name} /><span>{m.full_name}{#if m.user_id === team.captain_id} <span class="tag">Leader</span>{/if}{#if m.user_id === auth.user?.id} <span class="note">(you)</span>{/if}</span></li>
									{/each}
								</ul>
							</div>
						{/if}
						<TeamManagement {e} onchange={refreshTeam} />
					</section>
				{/if}

				<div id="live"><LiveInteractions {e} canParticipate={role === 'attendee'} /></div>

				{#if faqs.length}
					<section class="sec" id="faqs" aria-labelledby="faqs-h">
						<h2 class="h3" id="faqs-h">Questions and answers</h2>
						<div class="faqs">
							{#each faqs as f, n (n)}
								<details><summary>{f.q}</summary><p>{f.a}</p></details>
							{/each}
						</div>
					</section>
				{/if}

				<section class="sec" id="contact" aria-labelledby="contact-h">
					<h2 class="h3" id="contact-h">Your organiser</h2>
					<div class="card contact">
						<Avatar name={e.host?.name ?? 'Organiser'} />
						<div>
							<b>{e.host?.name ?? 'The organisers'}</b>
							<p class="small muted">Ask in the live Q&amp;A above during the event{#if contactEmail}, or email <a href="mailto:{contactEmail}?subject={encodeURIComponent(e.title)}">{contactEmail}</a>{/if}.</p>
						</div>
					</div>
				</section>
			</div>
		</div>
	</div>

	<Modal bind:open={ticketOpen} title="Your ticket" wide xl={ticketStyle === 'wide'}>
		{#if ticket}<TicketPass {e} name={displayName()} {ticket} bind:style={ticketStyle} />{/if}
	</Modal>
{/if}

<style>
	.home { padding-top: 24px; padding-bottom: 48px; }
	.back { display: inline-block; margin-bottom: 14px; text-decoration: none; }
	.back:hover { text-decoration: underline; }
	.hd .tags { margin-bottom: 10px; }
	.hd h1 { font-size: clamp(30px, 5vw, 48px); }
	.meta { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 14px 0 0; }
	.meta div { display: flex; flex-direction: column; }
	.meta dt { font-size: 13px; color: var(--mute); }
	.meta dd { margin: 0; font-weight: 500; }
	.meta a { font-weight: 500; white-space: nowrap; margin-left: 6px; }

	/* Phones: checkpoint, then status, then everything else. Wider screens: status and contents sit beside. */
	.grid { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: 'cp' 'side' 'main'; gap: 20px; margin-top: 24px; }
	.cp { grid-area: cp; }
	.side { grid-area: side; display: flex; flex-direction: column; gap: 16px; }
	.main { grid-area: main; min-width: 0; }
	.toc { display: none; }
	@media (min-width: 960px) {
		.grid { grid-template-columns: minmax(0, 1fr) 320px; grid-template-areas: 'cp side' 'main side'; column-gap: 40px; }
		.side { position: sticky; top: 88px; align-self: start; }
		.toc { display: block; }
	}

	.mine ul { list-style: none; margin: 12px 0 0; padding: 0; }
	.mine li { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); }
	.mine .k { color: var(--mute); font-size: 14px; }
	.mine .v { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
	.mine .v small { flex-basis: 100%; color: var(--mute); font-size: 13px; }
	.mine .v a { font-size: 14px; }
	.acts { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
	.acts:empty { display: none; }
	.toc ul { list-style: none; margin: 0; padding: 0 0 0 14px; border-left: 1px solid var(--line); display: flex; flex-direction: column; gap: 2px; }
	.toc a { display: block; padding: 5px 0; color: var(--mute); text-decoration: none; font-size: 14px; }
	.toc a:hover { color: var(--ink); }

	.sec { margin-top: 8px; padding-top: 28px; scroll-margin-top: 84px; }
	.main > .sec:first-child { padding-top: 4px; }
	.sec h2 { margin-bottom: 14px; }
	.sub { margin: 22px 0 10px; }
	.tz { margin: -6px 0 6px; }
	.day { margin: 18px 0 8px; font-size: 16px; }
	.slots { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
	.slots li { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 14px; padding: 11px 0; border-bottom: 1px solid var(--line); }
	.slots .t { color: var(--mute); font-variant-numeric: tabular-nums; }
	.slots li.cpslot { background: var(--warnl); margin: 0 -12px; padding-left: 12px; padding-right: 12px; border-radius: 8px; border-bottom-color: transparent; }
	.anns { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
	.anns li { padding: 14px 16px; border-radius: var(--r); background: var(--skyl); }
	.anns p { margin: 0 0 4px; white-space: pre-line; }
	.facts.compact { margin: 0; }
	.crit { display: flex; flex-direction: column; gap: 16px; max-width: 560px; }
	.crit .bar { margin: 6px 0; }
	.speakers { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 14px; }
	.sp { display: flex; gap: 12px; align-items: center; }
	.sp span { display: flex; flex-direction: column; line-height: 1.3; }
	.sp small { color: var(--mute); }
	.summary { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
	.summary p { margin: 0; }
	.summary code { font-weight: 600; }
	.members { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px 20px; }
	.members li { display: flex; align-items: center; gap: 8px; }
	.faqs { border-top: 1px solid var(--line); }
	.faqs details { border-bottom: 1px solid var(--line); }
	.faqs summary { cursor: pointer; padding: 14px 0; font-weight: 600; list-style-position: inside; min-height: 24px; }
	.faqs details p { margin: 0 0 16px; color: var(--mute); white-space: pre-line; max-width: 46em; }
	.contact { display: flex; gap: 14px; align-items: flex-start; }
	.contact p { margin: 4px 0 0; }
	@media (max-width: 480px) {
		.mine li { grid-template-columns: 1fr; gap: 4px; }
		.slots li { grid-template-columns: 1fr; gap: 2px; }
		.slots li.cpslot { margin: 0; }
	}
</style>
