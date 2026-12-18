<script lang="ts">
	// The hackathon home: one page a participant can keep open for the whole event.
	// Open to confirmed attendees, the event's organisers, and people with a role on the event (judges, volunteers).
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { auth, canPublishFor, displayName } from '$lib/auth.svelte';
	import { MODES, isCompetition } from '$lib/eventTypes';
	import { ago, fDate, fTime, fWhen, isLive, isPast, londonInputToISO, plural } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { platformName } from '$lib/siteConfig';
	import { outcomeLabel, safeUrl } from '$lib/competition';
	import { dayCount } from '$lib/ticketDesign';
	import JudgeCards from '$lib/components/JudgeCards.svelte';
	import type { PublicJudge, Announcement, CheckpointStep, Criterion, EventPartner, EventTeam, MyTeamResult, Registration, TeamState, TeamSubmission, Ticket, Track, UwlEvent } from '$lib/types';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import TicketPass from '$lib/components/TicketPass.svelte';
	import CheckpointPanel from '$lib/components/CheckpointPanel.svelte';
	import TeamManagement from '$lib/components/TeamManagement.svelte';
	import LiveInteractions from '$lib/components/LiveInteractions.svelte';
	import TrackList from '$lib/components/TrackList.svelte';
	import PartnerTiers from '$lib/components/PartnerTiers.svelte';
	import OrganiserContact from '$lib/components/OrganiserContact.svelte';
	import { configTracks, isHackathon, organiserContacts, tracksChoosable, withConfig } from '$lib/hackathonEvent';
	import QuestsAndMentors from '$lib/components/QuestsAndMentors.svelte';
	import { photoUrl } from '$lib/photos';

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
	let teamState = $state<TeamState | null>(null);
	let tracks = $state<Track[]>([]);
	let partners = $state<EventPartner[]>([]);
	let judges = $state<PublicJudge[]>([]);
	let result = $state<MyTeamResult | null>(null);
	let ticketOpen = $state(false);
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
			const ev = withConfig(await api.eventBySlug(slug));
			if (!ev || !isCompetition(ev.type)) { goto(ev ? `/events/${slug}` : '/', { replaceState: true }); return; }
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
			const [c, k, a, t, teams, sub, st, trs, ps, res] = await Promise.all([
				api.checkpoints(ev.id).catch(() => []),
				api.criteria(ev.id).catch(() => []),
				api.announcements(ev.id).catch(() => []),
				attendee ? api.myTicket(ev.id).catch(() => null) : Promise.resolve(null),
				attendee ? api.eventTeams(ev.id).catch(() => []) : Promise.resolve([]),
				attendee ? api.myTeamSubmission(ev.id).catch(() => null) : Promise.resolve(null),
				attendee ? api.myTeamState(ev.id).catch(() => null) : Promise.resolve(null),
				api.tracks(ev.id).catch(() => []),
				api.eventPartners(ev.id).catch(() => []),
				attendee && ev.results_published_at ? api.myTeamResult(ev.id).catch(() => null) : Promise.resolve(null)
			]);
			const steps: CheckpointStep[] = c.map((x) => ({ id: x.id, title: x.title, description: x.description, due_at: x.due_at, requirements: x.requirements ?? [], allow_late: !!x.allow_late }));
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
			teamState = st;
			tracks = isHackathon(ev) ? configTracks(trs, ev.id) : trs;
			partners = ps;
			api.publicEventJudges(ev.id).then((j) => (judges = j)).catch(() => {});
			result = res;
		} catch (x) {
			error = errText(x);
		} finally {
			loading = false;
		}
	}

	async function refreshTeam() {
		const uid = auth.user?.id;
		if (!e || !uid) return;
		const [teams, sub, st] = await Promise.all([api.eventTeams(e.id).catch(() => []), api.myTeamSubmission(e.id).catch(() => null), api.myTeamState(e.id).catch(() => null)]);
		team = teams.find((x) => x.members.some((m) => m.user_id === uid)) ?? null;
		project = sub;
		teamState = st;
	}

	let confirming = $state(false);
	async function confirmMe(on: boolean) {
		if (!e) return;
		confirming = true;
		try { await api.confirmTeamMembership(e.id, on); await refreshTeam(); toast(on ? 'Thanks, you’re confirmed in this team' : 'Confirmation removed'); }
		catch (x) { toast(errText(x), true); }
		finally { confirming = false; }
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
		const hack = isHackathon(e);
		for (const a of e.agenda ?? []) {
			const d = days[Math.min(Math.max((a.day ?? 1) - 1, 0), n - 1)];
			const k = minutes(a.time);
			last = k ?? last;
			d.slots.push({ time: a.time, title: a.title, key: k ?? last, checkpoint: hack && 'kind' in a && a.kind === 'checkpoint' });
		}
		// HackUWL's agenda (from lib/hackathon.ts) already lists its checkpoints, so they aren't added twice.
		for (const c of hack ? [] : cps) {
			const k = Math.round((Date.parse(londonDay(c.due_at)) - first) / 864e5);
			if (k < 0 || k >= n) continue;
			const t = fTime(c.due_at);
			days[k].slots.push({ time: t, title: c.final ? `Deadline: ${c.title.toLowerCase()}` : `Checkpoint: ${c.title}`, key: minutes(t)! + 0.5, checkpoint: true });
		}
		for (const d of days) d.slots = d.slots.map((s, i) => ({ s, i })).sort((x, y) => x.s.key - y.s.key || x.i - y.i).map((x) => x.s);
		return days.filter((d) => d.slots.length);
	});
	// Sessions: agenda items with a speaker, partner or replay, split into coming up and finished.
	const sessions = $derived.by(() => {
		if (!e) return { upcoming: [], finished: [] };
		const first = londonDay(e.starts_at);
		const base = Date.parse(first);
		const list = (e.agenda ?? []).filter((a) => a.speaker || a.partner_id || a.replay_url).map((a) => {
			const day = new Date(base + ((a.day ?? 1) - 1) * 864e5).toISOString().slice(0, 10);
			const m = a.time.match(/(\d{1,2})[:.](\d{2})/);
			const at = m ? londonInputToISO(`${day}T${m[1].padStart(2, '0')}:${m[2]}`) : null;
			return { ...a, at, partner: partners.find((p) => p.partner_id === a.partner_id)?.partner.name ?? '' };
		});
		const nowMs = Date.now();
		const done = (s: { at: string | null; replay_url?: string }) => !!s.replay_url || (s.at ? Date.parse(s.at) + 60 * 6e4 < nowMs : isPast(e!));
		return { upcoming: list.filter((s) => !done(s)), finished: list.filter(done) };
	});
	const perks = $derived((e?.perks ?? []).filter((p) => p.title));
	const discord = $derived(safeUrl(e?.discord_invite));
	const channel = $derived(safeUrl(teamState?.channel_url));
	const meConfirmed = $derived(!!teamState?.members.find((m) => m.user_id === auth.user?.id)?.confirmed);
	const tracksLocked = $derived(!!e && Date.now() > Date.parse(e.submission_deadline ?? e.ends_at));
	const mainResult = $derived(result?.outcomes.find((o) => !o.track_id) ?? null);
	const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const totalWeight = $derived(crit.reduce((s, c) => s + Number(c.weight), 0));
	const current = $derived(cps.find((c) => Date.parse(c.due_at) > Date.now()) ?? null);
	const mapsUrl = $derived(e && e.mode !== 'online' && e.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.venue)}` : '');
	const faqs = $derived((e?.faqs ?? []).filter((f) => f.q && f.a));
	const hasInfo = $derived(!!e && (!!e.max_team_size || !!e.submission_deadline || crit.length > 0 || (e.skills?.length ?? 0) > 0 || (e.speakers?.length ?? 0) > 0 || perks.length > 0));
	const mainCrit = $derived(crit.filter((c) => !c.track_id));
	const mainWeight = $derived(mainCrit.reduce((s, c) => s + Number(c.weight), 0));
	const isCaptain = $derived(!!team && team.captain_id === auth.user?.id);

	const judgesTitle = $derived(judges.some((j) => j.role === 'lecturer') ? 'Judges and mentors' : 'Meet the judges');
	const sections = $derived([
		result ? { id: 'result', label: 'Your result' } : null,
		anns.length ? { id: 'updates', label: 'Updates' } : null,
		schedule.length ? { id: 'schedule', label: 'Schedule' } : null,
		sessions.upcoming.length || sessions.finished.length ? { id: 'sessions', label: 'Sessions' } : null,
		tracks.length ? { id: 'tracks', label: 'Tracks and prizes' } : null,
		judges.length ? { id: 'judges', label: judgesTitle } : null,
		hasInfo ? { id: 'information', label: 'Information' } : null,
		role === 'attendee' && e?.max_team_size ? { id: 'team', label: 'Your project and team' } : null,
		e && isLive(e) ? { id: 'live', label: 'Live Q&A and polls' } : null,
		partners.length ? { id: 'partners', label: 'Partners' } : null,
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
			{#if cps.length}
				<div class="cp">
					<CheckpointPanel steps={cps} eventId={e.id} team={teamState} me={auth.user?.id ?? ''}
						mode={role !== 'attendee' ? 'view' : teamState ? 'team' : 'solo'}
						projectSubmitted={project?.status === 'submitted'} onchange={refreshTeam} />
				</div>
			{/if}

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
									<span class="v">{#if team}<b>{team.name}</b><small>{plural(team.members.length, 'member')} of up to {e.max_team_size}{#if teamState} · {teamState.members.filter((m) => m.confirmed).length} confirmed{/if}</small>{:else}<span class="tag warn">No team yet</span><a href="#team">Form or join a team</a>{/if}</span>
								</li>
								{#if teamState && !meConfirmed}
									<li><span class="k">Confirm</span><span class="v"><button class="btn xs pri" type="button" disabled={confirming} onclick={() => confirmMe(true)}>Confirm I’m in this team</button></span></li>
								{/if}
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
						{#if mainResult}
							<li><span class="k">Result</span><span class="v"><span class="tag {mainResult.outcome === 'winner' ? 'wine' : mainResult.outcome === 'shortlisted' ? 'ok' : 'grey'}">{outcomeLabel(mainResult.outcome, mainResult.placement)}</span><a href="#result">See feedback</a></span></li>
						{/if}
						{#if current}
							<li><span class="k">Next deadline</span><span class="v"><b>{current.title}</b><small>{fDate(current.due_at)}, {fTime(current.due_at)}</small></span></li>
						{/if}
					</ul>
					<div class="acts">
						{#if ticket?.token}<button class="btn pri block" type="button" onclick={() => (ticketOpen = true)}>Show my ticket</button>{/if}
						{#if channel}<a class="btn block" href={channel} target="_blank" rel="noopener noreferrer">Open your team channel<span class="sr"> (opens in a new tab)</span></a>{/if}
						{#if discord}<a class="btn block" href={discord} target="_blank" rel="noopener noreferrer">Join the event Discord<span class="sr"> (opens in a new tab)</span></a>{/if}
						{#if role === 'organiser'}<a class="btn block" href="/studio/events/{e.id}">Manage in Studio</a>{/if}
						{#if role === 'judge'}<a class="btn block" href="/studio/judging">Open judging</a>{/if}
					</div>
				</section>
				<nav class="toc" aria-label="On this page">
					<ul>{#each sections as s}<li><a href="#{s.id}">{s.label}</a></li>{/each}</ul>
				</nav>
			</aside>

			<div class="main">
				{#if result}
					<section class="sec" id="result" aria-labelledby="result-h">
						<h2 class="h3" id="result-h">Your result</h2>
						<div class="card result" class:win={result.outcomes.some((o) => o.outcome === 'winner')}>
							<ul class="outcomes">
								{#each result.outcomes as o (o.track_id ?? 'main')}
									<li><span class="note">{o.track_name ?? 'Overall'}</span><span class="tag {o.outcome === 'winner' ? 'wine' : o.outcome === 'shortlisted' ? 'ok' : 'grey'}">{outcomeLabel(o.outcome, o.placement)}</span></li>
								{/each}
							</ul>
							<p class="small muted">{mainResult?.outcome === 'winner' ? 'Congratulations to your whole team.' : mainResult?.outcome === 'shortlisted' ? 'Your project made the shortlist. Well done.' : 'Thank you for building and submitting. Every project was read and scored by the judges.'} Results published {fDate(result.published_at)}.{#if isHackathon(e)} <a href="/leaderboard">See your rank and score breakdown on the leaderboard</a>.{/if}</p>
							{#if result.feedback.length}
								<h3 class="h5">Feedback from the judges</h3>
								<ul class="feedback">{#each result.feedback as f, n (n)}<li>{f}</li>{/each}</ul>
								<p class="note">Judges’ names are not shown.</p>
							{:else}
								<p class="note">The judges didn’t leave written feedback for your project.</p>
							{/if}
						</div>
					</section>
				{/if}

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

				{#if sessions.upcoming.length || sessions.finished.length}
					<section class="sec" id="sessions" aria-labelledby="sessions-h">
						<h2 class="h3" id="sessions-h">Sessions</h2>
						{#each [{ k: 'up', label: 'Coming up', list: sessions.upcoming }, { k: 'done', label: 'Finished', list: sessions.finished }] as grp (grp.k)}
							{#if grp.list.length}
								<h3 class="h4 sub">{grp.label}</h3>
								<ul class="sessions">
									{#each grp.list as s, n (n)}
										<li class="card">
											<div class="when note">{s.at ? `${fDate(s.at, { weekday: 'short', day: 'numeric', month: 'short' })}, ${s.time}` : s.time}</div>
											<b>{s.title}</b>
											{#if s.speaker || s.partner}<span class="small muted">{[s.speaker, s.partner].filter(Boolean).join(' · ')}</span>{/if}
											{#if safeUrl(s.replay_url)}<a class="btn xs" href={safeUrl(s.replay_url)} target="_blank" rel="noopener noreferrer">Watch the replay<span class="sr"> of {s.title} (opens in a new tab)</span></a>
											{:else if grp.k === 'done'}<span class="note">Replay not available yet</span>{/if}
										</li>
									{/each}
								</ul>
							{/if}
						{/each}
					</section>
				{/if}

				{#if tracks.length}
					<section class="sec" id="tracks" aria-labelledby="tracks-h">
						<h2 class="h3" id="tracks-h">Tracks and prizes</h2>
						{#if role === 'attendee' && teamState}
							<p class="small muted">{isCaptain ? 'As team leader, choose your team’s main track and any partner challenges.' : 'Your team leader chooses which tracks your team enters.'}</p>
						{/if}
						<TrackList {tracks} {partners} teamId={teamState?.team_id ?? ''} chosen={teamState?.tracks ?? []} canChoose={isCaptain && tracksChoosable(tracks)} locked={tracksLocked} onchange={refreshTeam} />
					</section>
				{/if}

				{#if judges.length}
					<section class="sec" id="judges" aria-labelledby="judges-h">
						<h2 class="h3" id="judges-h">{judgesTitle}</h2>
						<JudgeCards {judges} label={judgesTitle} />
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
						{#if mainCrit.length}
							<h3 class="h4 sub">How projects are judged</h3>
							<div class="crit">
								{#each mainCrit as c (c.id)}
									<div>
										<div class="row"><b>{c.name}</b><span class="grow"></span><span class="note">{mainWeight ? Math.round((Number(c.weight) / mainWeight) * 100) : 0}%</span></div>
										<div class="bar"><i style="width:{mainWeight ? (Number(c.weight) / mainWeight) * 100 : 0}%"></i></div>
										{#if c.description}<p class="small muted">{c.description}</p>{/if}
									</div>
								{/each}
							</div>
						{/if}
						{#if e.speakers?.length}
							<h3 class="h4 sub">{e.speakers.length === 1 ? 'Speaker' : 'Speakers'}</h3>
							<div class="speakers">{#each e.speakers as s}<div class="sp"><Avatar name={s.name} /><span><b>{s.name}</b><small>{s.role}</small></span></div>{/each}</div>
						{/if}
						{#if perks.length}
							<h3 class="h4 sub">Perks for participants</h3>
							<ul class="perks">
								{#each perks as p, n (n)}
									<li>
										<b>{p.title}</b>
										{#if p.description}<span class="small muted">{p.description}</span>{/if}
										{#if safeUrl(p.url)}<a class="small" href={safeUrl(p.url)} target="_blank" rel="noopener noreferrer">Claim<span class="sr"> {p.title} (opens in a new tab)</span></a>{/if}
									</li>
								{/each}
							</ul>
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
								<div class="row"><Avatar name={team.name} size="sm" square src={photoUrl('team-logos', team.logo_path)} /><b class="grow">{team.name}</b>{#if team.invite_code && isCaptain}<span class="note">Invite code <code>{team.invite_code}</code></span>{/if}</div>
								{#if project?.title}<p><b>{project.title}</b>{#if project.tagline} · {project.tagline}{/if}</p>{/if}
								<ul class="members">
									{#each team.members as m (m.user_id)}
										{@const ok = teamState?.members.find((x) => x.user_id === m.user_id)?.confirmed}
										<li><Avatar name={m.full_name} size="sm" src={photoUrl('avatars', m.avatar_path)} /><span>{m.full_name}{#if m.user_id === team.captain_id} <span class="tag">Leader</span>{/if}{#if m.user_id === auth.user?.id} <span class="note">(you)</span>{/if}{#if teamState}<span class="conf" class:ok>{ok ? 'Confirmed' : 'Not confirmed'}</span>{/if}</span></li>
									{/each}
								</ul>
								{#if teamState}
									<div class="row confirm">
										{#if meConfirmed}
											<span class="small grow">You’ve confirmed you’re in this team.</span>
											<button class="btn xs ghost" type="button" disabled={confirming} onclick={() => confirmMe(false)}>Undo</button>
										{:else}
											<span class="small grow">Organisers may ask every member to confirm before a checkpoint.</span>
											<button class="btn xs pri" type="button" disabled={confirming} onclick={() => confirmMe(true)}>Confirm I’m in this team</button>
										{/if}
									</div>
								{/if}
								{#if channel}<p class="small"><a href={channel} target="_blank" rel="noopener noreferrer">Open your team’s Discord channel<span class="sr"> (opens in a new tab)</span></a></p>{/if}
							</div>
						{/if}
						<TeamManagement {e} onchange={refreshTeam} />
					</section>
				{/if}

				{#if role === 'attendee'}<QuestsAndMentors {e} hasTeam={!!team} />{/if}

				<!-- Live Q&A and polls only while the event is on. -->
				{#if isLive(e)}<div id="live" class="sec"><LiveInteractions {e} canParticipate={role === 'attendee'} /></div>{/if}

				<PartnerTiers {partners} />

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

				<OrganiserContact {e} next={page.url.pathname} people={isHackathon(e) ? organiserContacts() : undefined} />
			</div>
		</div>
	</div>

	<Modal bind:open={ticketOpen} title="Your ticket">
		{#if ticket}<TicketPass {e} name={displayName()} {ticket} />{/if}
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
	.members .conf { display: block; font-size: 12.5px; color: var(--mute); }
	.members .conf.ok { color: var(--ok); }
	.confirm { padding-top: 10px; border-top: 1px solid var(--line); gap: 10px; }
	.h5 { font-size: 15px; font-weight: 600; margin: 8px 0 0; }
	.result { display: flex; flex-direction: column; gap: 10px; }
	.result.win { border-color: var(--wine); }
	.outcomes { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px 22px; }
	.outcomes li { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
	.result p { margin: 0; }
	.feedback { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
	.feedback li { padding: 12px 14px; border-radius: var(--r-sm); background: var(--surf); border-left: 3px solid var(--line2); white-space: pre-line; }
	.sessions { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); }
	.sessions li { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; padding: 14px 16px; }
	.sessions .btn { margin-top: 6px; }
	.perks { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); }
	.perks li { display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r); }
	@media (max-width: 480px) {
		.mine li { grid-template-columns: 1fr; gap: 4px; }
		.slots li { grid-template-columns: 1fr; gap: 2px; }
		.slots li.cpslot { margin: 0; }
	}
</style>
