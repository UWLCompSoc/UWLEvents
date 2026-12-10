<script lang="ts">
	// For organisations who want to work with us: who we are, what we've run, ways to get involved, and an enquiry form.
	import * as api from '$lib/api';
	import { safeUrl } from '$lib/competition';
	import { errText, mediaUrl } from '$lib/supabase';
	import { contactEmail, eventScopeName, isUniversityMode, organisationName, platformName } from '$lib/siteConfig';
	import type { PastPartner, PlatformStats } from '$lib/types';

	let stats = $state<PlatformStats | null>(null);
	let past = $state<PastPartner[]>([]);
	$effect(() => {
		api.publicPlatformStats().then((s) => (stats = s)).catch(() => {});
		api.publicPastPartners().then((p) => (past = p)).catch(() => {});
	});

	const WAYS = [
		{ key: 'sponsor', title: 'Back an event', body: 'Support a hackathon or careers event with prizes, food or venue costs. Your brand sits on the event page, the live screen and every participant’s ticket.' },
		{ key: 'workshop', title: 'Run a session', body: 'Teach a workshop or give a talk on the tools your teams use. Sessions appear in the event schedule, and recordings stay on the page afterwards.' },
		{ key: 'challenge', title: 'Set a challenge', body: 'Write a brief for a partner challenge with its own prize. Your judges score the teams that enter, using criteria you choose.' }
	] as const;

	let name = $state('');
	let email = $state('');
	let organisation = $state('');
	let interest = $state('');
	let message = $state('');
	let website = $state(''); // honeypot: people never see or fill this
	let busy = $state(false);
	let sent = $state(false);
	let error = $state('');

	async function send(ev: SubmitEvent) {
		ev.preventDefault();
		error = '';
		if (website) { sent = true; return; }
		busy = true;
		try {
			await api.submitPartnerEnquiry({ name: name.trim(), email: email.trim(), organisation: organisation.trim(), interest, message: message.trim() });
			sent = true;
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
	const fmt = (n: number) => n.toLocaleString('en-GB');
</script>

<svelte:head><title>Partner with us · {platformName}</title></svelte:head>

<section class="hero wrap">
	<p class="eyebrow">Partners</p>
	<h1>Meet the students building what comes next.</h1>
	<p class="lead">{platformName} is how students across {eventScopeName} find workshops, talks and hackathons{isUniversityMode ? '' : `, run by ${organisationName}`}. Partners help us keep every event free, and get to know talented people early.</p>
	<div class="row cta">
		<a class="btn pri" href="#enquire">Start a conversation</a>
		<a class="btn" href="/explore">See upcoming events</a>
	</div>
</section>

{#if stats}
	<section class="wrap stats" aria-label="What we’ve run so far">
		<div class="grid g4">
			<div class="card kpi"><span>Events published</span><b>{fmt(stats.events)}</b></div>
			<div class="card kpi"><span>Free tickets issued</span><b>{fmt(stats.tickets)}</b></div>
			<div class="card kpi"><span>Hackathons and competitions</span><b>{fmt(stats.hackathons)}</b></div>
			<div class="card kpi"><span>Projects submitted</span><b>{fmt(stats.projects)}</b></div>
		</div>
	</section>
{/if}

<section class="wrap band tight" aria-labelledby="ways-h">
	<h2 id="ways-h">Three ways to get involved</h2>
	<ol class="ways">
		{#each WAYS as w, n (w.key)}
			<li class="card">
				<span class="n" aria-hidden="true">{n + 1}</span>
				<h3 class="h3">{w.title}</h3>
				<p class="muted">{w.body}</p>
				<button class="btn sm" type="button" aria-label="Ask about this: {w.title.toLowerCase()}" onclick={() => { interest = w.key; document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth' }); document.getElementById('en-name')?.focus({ preventScroll: true }); }}>Ask about this</button>
			</li>
		{/each}
	</ol>
	<p class="small muted">Hiring? Careers events let students book short chats with your team. Choose “Meeting students to hire” below.</p>
</section>

<section class="wrap band tight how" aria-labelledby="how-h">
	<div class="split">
		<div>
			<h2 id="how-h">What partners get</h2>
			<p class="muted">Clear, measurable involvement, without extra admin.</p>
		</div>
		<ul class="gets">
			<li><b>Placement by tier</b><span>Headline, gold, silver and community partners are shown in order on event pages and the participant home.</span></li>
			<li><b>Your own challenge</b><span>A brief, a prize and your own judging criteria. Results are published for every team, with feedback.</span></li>
			<li><b>Sessions with replays</b><span>Workshops appear in the schedule with your name, and recordings stay available after the event.</span></li>
			<li><b>Opt-in introductions</b><span>Students choose whether to share their name and course with partners. Nothing is shared without consent.</span></li>
		</ul>
	</div>
</section>

{#if past.length}
	<section class="wrap band tight" aria-labelledby="past-h">
		<h2 id="past-h">Organisations we’ve worked with</h2>
		<ul class="past">
			{#each past as p (p.id)}
				{@const logo = mediaUrl(p.logo_path)}
				{@const site = safeUrl(p.website)}
				<li>
					{#if site}<a class="tile" href={site} target="_blank" rel="noopener noreferrer">{#if logo}<img src={logo} alt={p.name} loading="lazy" />{:else}<span>{p.name}</span>{/if}<span class="sr"> (opens in a new tab)</span></a>
					{:else}<div class="tile">{#if logo}<img src={logo} alt={p.name} loading="lazy" />{:else}<span>{p.name}</span>{/if}</div>{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section class="wrap band tight" id="enquire" aria-labelledby="enq-h">
	<div class="split">
		<div>
			<h2 id="enq-h">Tell us what you have in mind</h2>
			<p class="muted">We read every message and reply within a week.{#if contactEmail} You can also email <a href="mailto:{contactEmail}">{contactEmail}</a>.{/if}</p>
		</div>
		{#if sent}
			<div class="card done" role="status">
				<h3 class="h3">Thank you</h3>
				<p class="muted">Your message is with the team. We’ll reply to {email || 'you'} soon.</p>
			</div>
		{:else}
			<form class="card form" onsubmit={send}>
				<div class="grid g2">
					<div class="field"><label for="en-name">Your name</label><input id="en-name" required minlength="2" maxlength="100" autocomplete="name" bind:value={name} /></div>
					<div class="field"><label for="en-email">Work email</label><input id="en-email" type="email" required maxlength="200" autocomplete="email" bind:value={email} /></div>
				</div>
				<div class="grid g2">
					<div class="field"><label for="en-org">Organisation</label><input id="en-org" required minlength="2" maxlength="120" autocomplete="organization" bind:value={organisation} /></div>
					<div class="field">
						<label for="en-int">Interested in</label>
						<select id="en-int" required bind:value={interest}>
							<option value="" disabled>Choose…</option>
							<option value="sponsor">Backing an event</option>
							<option value="workshop">Running a workshop or talk</option>
							<option value="challenge">Setting a challenge</option>
							<option value="hiring">Meeting students to hire</option>
							<option value="other">Something else</option>
						</select>
					</div>
				</div>
				<div class="field"><label for="en-msg">Message <span class="hint">A few lines about what you’d like to do and when</span></label><textarea id="en-msg" rows="5" required minlength="10" maxlength="2000" bind:value={message}></textarea></div>
				<div class="hp" aria-hidden="true"><label for="en-web">Leave this empty</label><input id="en-web" tabindex="-1" autocomplete="off" bind:value={website} /></div>
				{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
				<p class="small muted">We use these details only to reply to you. See our <a href="/privacy">privacy notice</a>.</p>
				<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send enquiry'}</button></div>
			</form>
		{/if}
	</div>
</section>

<style>
	.hero { padding-top: clamp(40px, 6vw, 80px); padding-bottom: 12px; }
	.eyebrow { color: var(--link); font-weight: 600; font-size: 14.5px; margin-bottom: 14px; }
	.hero h1 { max-width: 15em; }
	.cta { margin-top: 24px; gap: 10px; }
	.stats { margin-top: 28px; }
	.ways { list-style: none; margin: 20px 0 14px; padding: 0; display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); counter-reset: none; }
	.ways li { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
	.ways p { margin: 0; flex: 1; }
	.n { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--skyl); color: var(--link); font-weight: 600; }
	.split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 32px 56px; align-items: start; }
	.split > div:first-child p { margin-top: 10px; max-width: 26em; }
	.gets { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; border-top: 1px solid var(--line); }
	.gets li { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr); gap: 6px 24px; padding: 16px 0; border-bottom: 1px solid var(--line); }
	.gets span { color: var(--mute); }
	.past { list-style: none; margin: 20px 0 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
	.tile { display: grid; place-items: center; height: 84px; padding: 14px 18px; border: 1px solid var(--line); border-radius: var(--r); background: #fff; text-decoration: none; }
	.tile img { max-width: 100%; max-height: 100%; object-fit: contain; }
	.tile span:not(.sr) { color: #04223f; font-weight: 600; text-align: center; }
	.form { display: flex; flex-direction: column; gap: 4px; }
	.done { display: grid; gap: 8px; }
	.hp { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
	@media (max-width: 860px) {
		.split { grid-template-columns: 1fr; }
		.gets li { grid-template-columns: 1fr; }
	}
</style>
