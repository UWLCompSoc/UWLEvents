<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth, canPublishFor, displayName, refreshProfile } from '$lib/auth.svelte';
	import { MODES, REG_STATUS, STATUS, isCompetition } from '$lib/eventTypes';
	import { ago, fDate, fTime, fWhen, fWhenFull, isLive, isPast, download } from '$lib/format';
	import { enabledProviders, errText, mediaUrl } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Announcement, Checkpoint, Criterion, EventPartner, PeopleChoiceTally, PublicResult, PublicSubmission, Registration, Ticket, Track, UwlEvent } from '$lib/types';
	import { safeUrl } from '$lib/competition';
	import TrackList from '$lib/components/TrackList.svelte';
	import PartnerTiers from '$lib/components/PartnerTiers.svelte';
	import OrganiserContact from '$lib/components/OrganiserContact.svelte';
	import { configTracks, isHackathon, organiserContacts, withConfig } from '$lib/hackathonEvent';
	import ResultsBoard from '$lib/components/ResultsBoard.svelte';
	import Cover from '$lib/components/Cover.svelte';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import TicketPass from '$lib/components/TicketPass.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import LiveInteractions from '$lib/components/LiveInteractions.svelte';
	import EventNetworking from '$lib/components/EventNetworking.svelte';
	import CareerFairBookings from '$lib/components/CareerFairBookings.svelte';
	import EventFeedbackForm from '$lib/components/EventFeedbackForm.svelte';
	import { multiEvent, platformName, isUniversityMode } from '$lib/siteConfig';

	let e = $state<UwlEvent | null>(null);
	let loading = $state(true);
	let error = $state('');
	let taken = $state(0);
	let reg = $state<Registration | null>(null);
	let ticket = $state<Ticket | null>(null);
	let anns = $state<Announcement[]>([]);
	let cps = $state<Checkpoint[]>([]);
	let crit = $state<Criterion[]>([]);
	let showcase = $state<PublicSubmission[]>([]);
	let peopleChoice = $state<PeopleChoiceTally[]>([]);
	let voteBusy = $state('');
	let recapAvailable = $state(false);
	let tracks = $state<Track[]>([]);
	let partners = $state<EventPartner[]>([]);
	let results = $state<PublicResult[]>([]);
	let microsoft = $state(false);
	$effect(() => { enabledProviders().then((p) => (microsoft = p.includes('azure'))); });

	let regOpen = $state(false);
	let ticketOpen = $state(false);
	let busy = $state(false);
	let needs = $state('');
	let conduct = $state(false);
	let networking = $state(false);
	let partner = $state(false);

	async function load(slug: string) {
		loading = true;
		error = '';
		recapAvailable = false;
		try {
			e = withConfig(await api.eventBySlug(slug));
			if (!e) return;
		recapAvailable = Date.parse(e.ends_at) < Date.now() && !!(await api.publicEventRecap(e.slug).catch(() => null));
			const id = e.id;
			const comp = isCompetition(e.type);
			const [g, a, c, k, projects, votes, trs, ps, res] = await Promise.all([
				api.going([id]),
				api.announcements(id).catch(() => []),
				comp ? api.checkpoints(id) : Promise.resolve([]),
				comp ? api.criteria(id) : Promise.resolve([]),
				comp ? api.publicEventSubmissions(id) : Promise.resolve([]),
				comp ? api.peopleChoiceTallies(id).catch(() => []) : Promise.resolve([]),
				comp ? api.tracks(id).catch(() => []) : Promise.resolve([]),
				api.eventPartners(id).catch(() => []),
				comp && e.results_published_at ? api.publicEventResults(id).catch(() => []) : Promise.resolve([])
			]);
			tracks = isHackathon(e) ? configTracks(trs, id) : trs;
			partners = ps;
			results = res;
			taken = g[id] ?? 0;
			anns = a;
			cps = c;
			crit = k;
			showcase = projects;
			peopleChoice = votes;
		} catch (x) {
			error = errText(x);
		} finally {
			loading = false;
		}
	}

	async function loadMine() {
		if (!e || !auth.user) {
			reg = null;
			ticket = null;
			if (e) peopleChoice = await api.peopleChoiceTallies(e.id).catch(() => peopleChoice);
			return;
		}
		reg = await api.myRegistration(e.id, auth.user.id).catch(() => null);
		ticket = reg && reg.status !== 'cancelled' ? await api.myTicket(e.id).catch(() => null) : null;
		// "Get your free ticket" on the home page lands here with ?register=1: open the form straight away.
		if (page.url.searchParams.get('register') === '1') {
			const url = new URL(page.url);
			url.searchParams.delete('register');
			replaceState(url, page.state);
			if ((!reg || reg.status === 'cancelled') && e.status === 'published' && !isPast(e)) regOpen = true;
		}
		peopleChoice = await api.peopleChoiceTallies(e.id).catch(() => peopleChoice);
	}

	async function changeVote(submissionId: string, delta: number) {
		const current = peopleChoice.find((row) => row.submission_id === submissionId);
		if (!current || !auth.user || active?.status !== 'approved' || !current.voting_open) return;
		const nextVotes = current.my_votes + delta;
		if (nextVotes < 0 || nextVotes > 25) return;
		voteBusy = submissionId;
		try {
			await api.setPeopleChoiceVotes(submissionId, nextVotes);
			peopleChoice = await api.peopleChoiceTallies(e!.id);
		} catch (x) { toast(errText(x), true); }
		finally { voteBusy = ''; }
	}

	$effect(() => { load(page.params.slug!); });
	$effect(() => {
		void auth.user?.id;
		void e?.id;
		loadMine();
	});
	$effect(() => { networking = auth.profile?.networking_opt_in ?? false; });

	const left = $derived(e ? Math.max(0, e.capacity - taken) : 0);
	const ended = $derived(e ? isPast(e) : false);
	// Live Q&A and polls only appear while the event is on, so the page stays calm the rest of the time.
	const liveWindow = $derived(e ? isLive(e) : false);
	// The project showcase opens once submissions close (or the event ends), or when results are published.
	const showcaseOpen = $derived(!!e && (!!e.results_published_at || ended || (!!e.submission_deadline && Date.parse(e.submission_deadline) < Date.now())));
	const isOrganiser = $derived(!!e && !!auth.user && (canPublishFor(e.host_id) || e.created_by === auth.user.id));
	// The bar only appears once places are filling up, when it says something useful.
	const fill = $derived(e && e.capacity ? Math.min(100, (taken / e.capacity) * 100) : 0);
	const active = $derived(reg && reg.status !== 'cancelled' ? reg : null);
	const competitor = $derived(!!e && isCompetition(e.type) && e.status === 'published' && active?.status === 'approved');
	const mainCrit = $derived(crit.filter((c) => !c.track_id));
	const totalWeight = $derived(mainCrit.reduce((s, c) => s + Number(c.weight), 0));
	const creditsRemaining = $derived(peopleChoice[0]?.credits_remaining ?? null);
	const logo = $derived(mediaUrl(e?.logo_path));
	const agendaDays = $derived(Math.max(1, ...(e?.agenda ?? []).map((a) => a.day ?? 1)));
	const paragraphs = $derived((e?.about ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean));

	async function doRegister(ev: SubmitEvent) {
		ev.preventDefault();
		if (!e) return;
		busy = true;
		try {
			reg = await api.register(e.id, needs.trim(), partner, networking);
			ticket = await api.myTicket(e.id);
			regOpen = false;
			taken = (await api.going([e.id]))[e.id] ?? taken;
			if (networking !== auth.profile?.networking_opt_in) refreshProfile();
			toast(
				reg.status === 'approved' ? 'You’re in. Your ticket is ready.'
					: reg.status === 'waitlist' ? 'The event is full. You’re on the waitlist and we’ll move you up if a place opens.'
					: 'Request sent. The organiser will confirm your place.'
			);
			if (reg.status === 'approved') ticketOpen = true;
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	async function cancel() {
		if (!e || !confirm('Cancel your place? You may lose it to the waitlist.')) return;
		busy = true;
		try {
			await api.cancelRegistration(e.id);
			ticketOpen = false;
			await loadMine();
			taken = (await api.going([e.id]))[e.id] ?? taken;
			toast('Your place is cancelled');
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	function ics() {
		if (!e) return;
		const stamp = (s: string) => new Date(s).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
		const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
		const body = [
			'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${platformName}//EN`, 'BEGIN:VEVENT',
			`UID:${e.id}@community-events`, `DTSTAMP:${stamp(new Date().toISOString())}`,
			`DTSTART:${stamp(e.starts_at)}`, `DTEND:${stamp(e.ends_at)}`,
			`SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.mode === 'online' ? 'Online' : e.venue)}`,
			`DESCRIPTION:${esc(e.summary + '\n\n' + location.href)}`, `URL:${location.href}`,
			'END:VEVENT', 'END:VCALENDAR'
		].join('\r\n');
		download(`${e.slug}.ics`, body, 'text/calendar');
	}

	async function share() {
		if (!e) return;
		if (navigator.share) {
			navigator.share({ title: e.title, url: location.href }).catch(() => {});
		} else {
			await navigator.clipboard.writeText(location.href);
			toast('Link copied');
		}
	}
</script>

<svelte:head><title>{e ? `${e.title} · ${platformName}` : `Event · ${platformName}`}</title></svelte:head>

{#if loading}
	<div class="wrap band"><div class="loading"><span class="spinner"></span> Loading event</div></div>
{:else if error}
	<div class="wrap band"><p class="notice bad" role="alert">{error}</p></div>
{:else if !e}
	<div class="wrap band">
		<h1>We couldn’t find that event</h1>
		<p class="lead">It may have been removed, or it isn’t published yet.</p>
		<p style="margin-top:20px"><a class="btn pri" href={multiEvent ? '/explore' : '/'}>{multiEvent ? 'Browse events' : 'Go to the home page'}</a></p>
	</div>
{:else}
	{#if isOrganiser}
		<div class="wrap" style="padding-top:20px">
			<div class="orgstrip" role="region" aria-label="Organiser tools">
				<span class="who"><b>Organiser</b> <span class="note">Only you and your team see this.{#if e.status !== 'published'} This event is <b>{STATUS[e.status].toLowerCase()}</b>, so students can’t see it yet.{/if}</span></span>
				<span class="row">
					<a class="btn sm" href="/studio/events/{e.id}">Manage this event</a>
					{#if isCompetition(e.type)}<a class="btn sm ghost" href="/events/{e.slug}/home">Preview the {e.type === 'hackathon' ? 'hackathon' : 'competition'} home</a>{/if}
				</span>
			</div>
		</div>
	{:else if e.status !== 'published'}
		<div class="wrap" style="padding-top:20px">
			<p class="notice warn">Preview only. This event is <b>{STATUS[e.status].toLowerCase()}</b>, so students can’t see it yet.</p>
		</div>
	{/if}

	<section class="wrap ev-hero">
		<div class="cover">
			<Cover id={e.id} title={e.title} type={e.type} banner={e.banner_path} />
		</div>
		<div class="head">
			<div class="tags">
				<TypeTag type={e.type} />
				{#if isLive(e)}<span class="tag wine"><span class="live-dot"></span> Live now</span>{/if}
				{#if ended}<span class="tag grey">Ended</span>{/if}
			</div>
			<h1>{e.title}</h1>
			{#if e.summary}<p class="lead">{e.summary}</p>{/if}
		</div>
	</section>

	<div class="wrap layout">
		<div class="factsbox">
			<dl class="facts top">
				<div><dt>When</dt><dd>{fWhenFull(e.starts_at, e.ends_at)}<small> UK time</small></dd></div>
				<div><dt>Where</dt><dd>{e.mode === 'online' ? 'Online' : e.venue}{#if e.mode === 'hybrid'}<small> and online</small>{/if}</dd></div>
				<div><dt>Hosted by</dt><dd class="host">{#if logo}<img src={logo} alt="" />{/if}<span>{e.host?.name}{#if e.cohost}<small> with {e.cohost.name}</small>{/if}</span></dd></div>
			</dl>
			{#if recapAvailable}<p style="margin-top:18px"><a class="btn sm" href="/recap/{e.slug}">Read the event recap ↗</a></p>{/if}
		</div>
		<div class="main">

			{#if anns.length}
				<section class="sec">
					<h2 class="h3">Updates from the organiser</h2>
					<ul class="anns">
						{#each anns as a (a.id)}
							<li><p>{a.body}</p><span class="note">{ago(a.created_at)}</span></li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if e.status === 'published' && ended && auth.user && active?.checked_in_at}<EventFeedbackForm eventId={e.id} />{/if}

			{#if competitor}
				<section class="sec">
					<a class="home-cta" href="/events/{e.slug}/home">
						<span class="grow">
							<b>Your {e.type === 'hackathon' ? 'hackathon' : 'competition'} home</b>
							<span>Your team, checkpoints, project submission, live Q&amp;A and results, all in one place.</span>
						</span>
						<span class="go" aria-hidden="true">→</span>
					</a>
				</section>
			{:else if e.status === 'published' && liveWindow}
				<LiveInteractions {e} canParticipate={active?.status === 'approved'} />
			{/if}

			{#if paragraphs.length}
				<section class="sec">
					<h2 class="h3">About this event</h2>
					<div class="prose">{#each paragraphs as p}<p>{p}</p>{/each}</div>
				</section>
			{/if}

			{#if e.skills?.length}
				<section class="sec">
					<h2 class="h3">Skills you’ll build</h2>
					<div class="tags">{#each e.skills as s}<span class="tag">{s}</span>{/each}</div>
				</section>
			{/if}

			{#if e.agenda?.length}
				<section class="sec">
					<h2 class="h3">Agenda</h2>
					<ol class="agenda">
						{#each e.agenda as a, i}
							{#if agendaDays > 1 && (i === 0 || (e.agenda[i - 1].day ?? 1) !== (a.day ?? 1))}<li class="dayh"><h3 class="h4">Day {a.day ?? 1} · {fDate(Date.parse(e.starts_at) + ((a.day ?? 1) - 1) * 864e5, { weekday: 'long', day: 'numeric', month: 'long' })}</h3></li>{/if}
							{@const who = [a.speaker, partners.find((p) => p.partner_id === a.partner_id)?.partner.name].filter(Boolean).join(' · ')}
							<li><span class="t">{a.time}</span><span class="what"><span>{a.title}</span>{#if who}<small>{who}</small>{/if}{#if safeUrl(a.replay_url)}<a class="small" href={safeUrl(a.replay_url)} target="_blank" rel="noopener noreferrer">Watch the replay<span class="sr"> of {a.title} (opens in a new tab)</span></a>{/if}</span></li>
						{/each}
					</ol>
				</section>
			{/if}

			{#if e.speakers?.length}
				<section class="sec">
					<h2 class="h3">{e.speakers.length === 1 ? 'Speaker' : 'Speakers'}</h2>
					<div class="speakers">
						{#each e.speakers as s}
							<div class="sp"><Avatar name={s.name} /><span><b>{s.name}</b><small>{s.role}</small></span></div>
						{/each}
					</div>
				</section>
			{/if}

			{#if isCompetition(e.type)}
				<section class="sec">
					<h2 class="h3">How the {e.type === 'hackathon' ? 'hackathon' : 'competition'} works</h2>
					{#if !e.max_team_size && !e.submission_deadline && !cps.length && !crit.length && !tracks.length}
						<p class="muted">The organiser will publish team sizes, checkpoints and judging criteria soon.</p>
					{:else}
						<dl class="facts compact">
							{#if e.max_team_size}<div><dt>Team size</dt><dd>{e.max_team_size === 1 ? 'Solo entries' : `Up to ${e.max_team_size} people`}</dd></div>{/if}
							{#if e.submission_deadline}<div><dt>Submissions close</dt><dd>{fDate(e.submission_deadline)}, {fTime(e.submission_deadline)}</dd></div>{/if}
						</dl>
						{#if cps.length}
							<h3 class="h4 sub">Checkpoints</h3>
							<ol class="cps">
								{#each cps as c (c.id)}
									<li class:done={Date.parse(c.due_at) < Date.now()}>
										<span class="t">{fDate(c.due_at, { weekday: 'short', day: 'numeric', month: 'short' })}, {fTime(c.due_at)}</span>
										<span><b>{c.title}</b>{#if c.description}<small>{c.description}</small>{/if}</span>
									</li>
								{/each}
							</ol>
						{/if}
						{#if tracks.length}<TrackList {tracks} {partners} />{/if}
						{#if mainCrit.length}
							<h3 class="h4 sub">Judging criteria</h3>
							<div class="crit">
								{#each mainCrit as c (c.id)}
									<div>
										<div class="row"><b>{c.name}</b><span class="grow"></span><span class="note">{totalWeight ? Math.round((Number(c.weight) / totalWeight) * 100) : 0}%</span></div>
										<div class="bar"><i style="width:{totalWeight ? (Number(c.weight) / totalWeight) * 100 : 0}%"></i></div>
										{#if c.description}<p class="small muted">{c.description}</p>{/if}
									</div>
								{/each}
							</div>
						{/if}
					{/if}
				</section>
			{/if}

			{#if isCompetition(e.type)}<ResultsBoard {results} />{/if}

			{#if isCompetition(e.type) && showcase.length && showcaseOpen}
				<section class="sec" aria-labelledby="showcase-heading">
						<div class="row showcase-head"><div class="grow"><h2 class="h3" id="showcase-heading">Project showcase</h2><p class="small muted">People’s choice uses quadratic voting: one vote costs 1 credit, two cost 4, three cost 9. Each confirmed attendee gets 25 credits for this event.</p></div>
							{#if active?.status === 'approved' && creditsRemaining !== null}<span class="tag">{creditsRemaining} credits left</span>{/if}
						</div>
						<div class="showcase-grid">
							{#each showcase as project (`${project.team_name}-${project.title}`)}
								{@const ballot = peopleChoice.find((row) => row.submission_id === project.submission_id)}
								<article class="card stack">
									<div><p class="note">{project.team_name}</p><h3 class="h4">{project.title}</h3></div>
									<p><b>{project.tagline}</b></p>
									{#if project.description}<p class="small prose">{project.description}</p>{/if}
									{#if project.technologies.length}<div class="tags">{#each project.technologies as tech (`${project.title}-${tech}`)}<span class="tag grey">{tech}</span>{/each}</div>{/if}
									<div class="row">
										{#if project.demo_url}<a class="btn sm pri" href={project.demo_url} target="_blank" rel="noopener noreferrer">View demo</a>{/if}
										{#if project.repository_url}<a class="btn sm" href={project.repository_url} target="_blank" rel="noopener noreferrer">View code</a>{/if}
									</div>
									<div class="vote-row">
										<div class="votes"><b>{ballot?.vote_count ?? 0}</b> <span class="note">{ballot?.vote_count === 1 ? 'vote' : 'votes'}</span>{#if ballot?.my_votes}<small class="note"> · including your {ballot.my_votes}</small>{/if}</div>
										{#if !auth.user}<a class="btn xs" href="/signin?next={encodeURIComponent(page.url.pathname)}">Sign in to vote</a>
										{:else if active?.status !== 'approved'}<span class="note">A confirmed ticket is needed to vote.</span>
										{:else if ballot?.voting_open}
											<div class="row vote-controls">
												<button class="btn xs" type="button" aria-label="Remove one vote from {project.title}" disabled={!!voteBusy || !ballot.my_votes} onclick={() => changeVote(project.submission_id, -1)}>−</button>
												<span class="note">{ballot.my_votes} · next costs {(ballot.my_votes + 1) ** 2 - ballot.my_votes ** 2}</span>
												<button class="btn xs pri" type="button" aria-label="Add one vote to {project.title}" disabled={!!voteBusy || (ballot.my_votes + 1) ** 2 - ballot.my_votes ** 2 > (ballot.credits_remaining ?? 0)} onclick={() => changeVote(project.submission_id, 1)}>+</button>
											</div>
										{:else}<span class="note">{ended ? 'People’s choice voting has closed.' : e.submission_deadline ? 'Voting opens when submissions close.' : 'Voting opens when the event starts.'}</span>{/if}
									</div>
								</article>
							{/each}
						</div>
				</section>
			{/if}

			{#if e.status === 'published' && e.type === 'careers'}<CareerFairBookings {e} confirmed={active?.status === 'approved'} />{/if}
			{#if e.status === 'published' && auth.user && active?.status === 'approved'}<EventNetworking {e} />{/if}

			<PartnerTiers {partners} />

			{#if e.status === 'published'}<OrganiserContact {e} heading={isHackathon(e) ? 'Questions? Ask the organisers' : 'Questions? Ask the organiser'} next={page.url.pathname} people={isHackathon(e) ? organiserContacts() : undefined} />{/if}
		</div>

		<aside class="side">
			<div class="card regcard">
				<div class="price"><b>Free</b><span class="note">{ended ? 'This event has ended' : left ? `${left} of ${e.capacity} places left` : 'Full · waitlist open'}</span></div>
				{#if !ended && fill >= 50}
					<div class="capacity">
						<div class="bar" role="img" aria-label="{Math.round(fill)}% of places taken"><i style="width:{fill}%"></i></div>
						<span class="note">{fill >= 100 ? 'Full' : fill >= 85 ? 'Almost full' : 'Filling up'}</span>
					</div>
				{/if}

				{#if active}
					<div class="mystatus">
						<span class="tag {active.status === 'approved' ? 'ok' : active.status === 'declined' ? 'bad' : 'warn'}">{REG_STATUS[active.status]}</span>
						{#if active.status === 'approved'}<span class="small">Your place is confirmed.</span>
						{:else if active.status === 'pending'}<span class="small">The organiser will review your request.</span>
						{:else if active.status === 'waitlist'}<span class="small">We’ll move you up if a place opens.</span>
						{:else if active.status === 'declined'}<span class="small">The organiser couldn’t offer you a place this time.</span>{/if}
					</div>
					{#if ticket?.token}<button class="btn pri block" type="button" onclick={() => (ticketOpen = true)}>Show my ticket</button>{/if}
					{#if active.status === 'approved' && isCompetition(e.type) && e.status === 'published'}<a class="btn block" href="/events/{e.slug}/home">Go to your {e.type === 'hackathon' ? 'hackathon' : 'competition'} home</a>{/if}
				{:else if ended}
					<p class="small muted">Registration is closed.</p>
				{:else if e.status !== 'published'}
					<p class="small muted">Registration opens when the event is published.</p>
				{:else if !auth.ready}
					<span class="spinner"></span>
				{:else if !auth.user}
					<a class="btn pri block" href="/signin?next={encodeURIComponent(page.url.pathname + '?register=1')}">Sign in to register</a>
					<p class="small muted">{isUniversityMode ? 'Use your university account, or a personal one if you’re a guest.' : microsoft ? 'Use a personal account or your University Microsoft account to get a free ticket.' : 'Sign in with a personal account to get your free ticket.'}</p>
				{:else}
					<button class="btn pri block" type="button" onclick={() => (regOpen = true)}>
						{left ? (e.requires_approval && !(e.auto_approve_uwl && auth.profile?.is_uwl) ? 'Request a place' : 'Get a free ticket') : 'Join the waitlist'}
					</button>
					{#if e.requires_approval}<p class="small muted">{isUniversityMode && e.auto_approve_uwl ? 'University students are confirmed straight away. Other guests are confirmed by the organiser.' : 'The organiser confirms each place.'}</p>{/if}
				{/if}

				<div class="row acts">
					<button class="btn sm" type="button" onclick={ics}>Add to calendar</button>
					<button class="btn sm" type="button" onclick={share}>Share</button>
				</div>
				{#if active && !ended && active.status !== 'declined'}
					<button class="linkbtn" type="button" disabled={busy} onclick={cancel}>Cancel my place</button>
				{/if}
			</div>
		</aside>
	</div>

	<Modal bind:open={regOpen} title={left ? 'Register' : 'Join the waitlist'}>
		<form onsubmit={doRegister} class="stack">
			<p class="muted">{e.title} · {fWhen(e.starts_at, e.ends_at)}</p>
			<div class="field">
				<label for="needs">Access needs or dietary requirements <span class="hint">Optional. If you fill this in, you consent to the organisers using it to make arrangements for you. It’s deleted within 30 days after the event.</span></label>
				<textarea id="needs" rows="3" maxlength="300" bind:value={needs}></textarea>
			</div>
			<label class="check"><input type="checkbox" bind:checked={networking} /> List me in the attendee directory so others can connect with me</label>
			<label class="check"><input type="checkbox" bind:checked={partner} /> Share my name and course with this event’s partners and sponsors</label>
			<label class="check"><input type="checkbox" required bind:checked={conduct} /> I agree to follow the <a href="/code-of-conduct" target="_blank" rel="noopener">code of conduct</a> at this event</label>
			<p class="small muted">See our <a href="/privacy" target="_blank" rel="noopener">privacy notice</a> for how we use your details.</p>
			<div class="row" style="justify-content:flex-end">
				<button class="btn" type="button" onclick={() => (regOpen = false)}>Not now</button>
				<button class="btn pri" type="submit" disabled={busy || !conduct}>{busy ? 'Registering…' : left ? 'Confirm' : 'Join the waitlist'}</button>
			</div>
		</form>
	</Modal>

	<Modal bind:open={ticketOpen} title="Your ticket">
		{#if ticket}
			<TicketPass {e} name={displayName()} {ticket} />
		{/if}
	</Modal>
{/if}

<style>
	.ev-hero { padding-top: 28px; }
	.cover { position: relative; height: clamp(180px, 28vw, 340px); border-radius: 20px; overflow: hidden; border: 1px solid var(--line); }
	.orgstrip { display: flex; align-items: center; justify-content: space-between; gap: 10px 16px; flex-wrap: wrap; padding: 12px 16px; border-radius: var(--r); background: var(--surf); border: 1px solid var(--line); }
	.orgstrip .who { display: flex; gap: 4px 10px; flex-wrap: wrap; align-items: baseline; }
	.orgstrip .row { gap: 8px; }
	.host { display: flex; align-items: center; gap: 10px; }
	.host img { width: 36px; height: 36px; object-fit: contain; background: #fff; border-radius: 8px; padding: 3px; border: 1px solid var(--line); flex: none; }
	.capacity { display: flex; flex-direction: column; gap: 6px; }
	.capacity .bar { height: 8px; }
	.linkbtn { align-self: center; background: none; border: 0; padding: 6px 4px; min-height: 32px; color: var(--mute); font: 500 14px var(--font); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
	.linkbtn:hover { color: var(--bad); }
	.head { padding: 28px 0 8px; max-width: 820px; }
	.head .tags { margin-bottom: 14px; }
	.layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; grid-template-areas: 'facts side' 'main side'; column-gap: 56px; align-items: start; padding-top: 8px; padding-bottom: clamp(40px, 6vw, 72px); }
	.factsbox { grid-area: facts; margin-bottom: 28px; }
	.main { grid-area: main; }
	.side { grid-area: side; }
	.main { display: flex; flex-direction: column; }
	.facts.top { margin-top: 0; }
	.home-cta { display: flex; align-items: center; gap: 16px; padding: 20px 22px; border-radius: var(--r-lg); background: var(--skyl); color: var(--ink); text-decoration: none; border: 1px solid transparent; transition: border-color 0.15s; }
	.home-cta:hover { border-color: var(--blue); }
	.home-cta b { display: block; font-size: 18px; font-stretch: 88%; letter-spacing: -0.02em; }
	.home-cta .grow > span { color: var(--mute); font-size: 14.5px; }
	.home-cta .go { width: 40px; height: 40px; border-radius: 50%; background: var(--blue); color: #fff; display: grid; place-items: center; font-size: 18px; flex: none; }
	.votes b { font-size: 18px; font-variant-numeric: tabular-nums; }
	.sub { margin: 22px 0 10px; }
	.prose { display: flex; flex-direction: column; gap: 12px; max-width: 42em; white-space: pre-line; }
	.facts.compact { margin: 0; }
	.agenda, .cps { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
	.agenda li, .cps li { display: grid; grid-template-columns: 180px 1fr; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.agenda li.dayh { display: block; padding: 18px 0 8px; }
	.agenda .t, .cps .t { color: var(--mute); font-variant-numeric: tabular-nums; }
	.cps li span:last-child, .agenda .what { display: flex; flex-direction: column; align-items: flex-start; }
	.agenda small { color: var(--mute); }
	.cps small { color: var(--mute); }
	.cps li.done b { text-decoration: line-through; text-decoration-color: var(--line2); }
	.crit { display: flex; flex-direction: column; gap: 16px; max-width: 520px; }
	.crit .bar { margin: 6px 0; }
	.speakers { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
	.sp { display: flex; gap: 12px; align-items: center; }
	.sp span { display: flex; flex-direction: column; line-height: 1.3; }
	.sp small { color: var(--mute); }
	.showcase-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 14px; }
	.showcase-head { align-items: flex-start; margin-bottom: 14px; }
	.showcase-head .grow { display: grid; gap: 6px; }
	.vote-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; border-top: 1px solid var(--line); padding-top: 12px; }
	.vote-controls { gap: 8px; }
	.prose { white-space: pre-line; }
	.anns { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
	.anns li { padding: 14px 16px; border-radius: var(--r); background: var(--skyl); }
	.side { position: sticky; top: 92px; }
	.regcard { display: flex; flex-direction: column; gap: 14px; }
	.price { display: flex; justify-content: space-between; align-items: baseline; }
	.price b { font-size: 26px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.02em; }
	.mystatus { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
	.acts { gap: 8px; }
	@media (max-width: 900px) {
		.layout { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'facts' 'side' 'main'; row-gap: 24px; }
		.side { position: static; }
		.agenda li, .cps li { grid-template-columns: 1fr; gap: 2px; }
	}
</style>
