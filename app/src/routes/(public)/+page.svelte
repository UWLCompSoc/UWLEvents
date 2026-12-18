<script lang="ts">
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { dayLabel, hackPhase, organiserMailto } from '$lib/hackathonTime';
	import type { PublicJudge, Registration, UwlEvent } from '$lib/types';
	import SkylineArt from '$lib/components/SkylineArt.svelte';
	import Countdown from '$lib/components/Countdown.svelte';
	import JudgeCards from '$lib/components/JudgeCards.svelte';

	const H = HACKATHON;
	let ev = $state<UwlEvent | null>(null);
	let reg = $state<Registration | null>(null);

	let judges = $state<PublicJudge[]>([]);
	$effect(() => {
		api.eventBySlug(H.slug).then((e) => (ev = e)).catch(() => {});
	});
	// Judges who chose to be shown (45). Lecturers who judge make it "Judges and mentors".
	$effect(() => {
		const id = ev?.id;
		if (id) api.publicEventJudges(id).then((j) => (judges = j)).catch(() => {});
	});
	const judgesTitle = $derived(judges.some((j) => j.role === 'lecturer') ? 'Judges and mentors' : 'Meet the judges');
	$effect(() => {
		const uid = auth.user?.id;
		const id = ev?.id;
		if (!uid || !id) { reg = null; return; }
		api.myRegistration(id, uid).then((r) => (reg = r)).catch(() => (reg = null));
	});

	// One call to action, whatever state the visitor is in. Signed-out visitors are sent through sign-in by the
	// event page, which keeps ?register=1 so the form opens when they come back.
	const cta = $derived.by(() => {
		if (reg?.status === 'approved') return { label: 'Go to your hackathon home', href: `/events/${H.slug}/home` };
		if (reg && (reg.status === 'pending' || reg.status === 'waitlist')) return { label: 'See your ticket request', href: `/events/${H.slug}` };
		if (hackPhase() === 'over') return { label: 'See the recap', href: `/recap/${H.slug}` };
		return { label: 'Get your free ticket', href: `/events/${H.slug}?register=1` };
	});
	const sponsorMail = organiserMailto(`${H.name}: mentoring, judging or sponsoring`);
</script>

<svelte:head>
	<title>{H.name}: {H.tagline}</title>
</svelte:head>

<section class="hero">
	<div class="hero-top">
		<div class="wrap hero-in">
			<p class="kicker">{H.host}</p>
			<h1>{H.name}</h1>
			<p class="sub">{H.tagline}</p>
			<p class="when">{H.datesLabel}<span class="dot" aria-hidden="true">{' · '}</span><span class="venue">{H.venue}</span></p>
			<div class="ctas">
				<a class="btn hb pri" href={cta.href}>{cta.label}</a>
				<a class="btn hb line" href="#schedule">See the schedule</a>
			</div>
		</div>
		<SkylineArt />
	</div>
	<div class="hero-ground">
		<div class="wrap"><Countdown eventId={ev?.id ?? ''} /></div>
	</div>
</section>

<div class="wrap land">
	<section id="about" class="sect" aria-labelledby="about-h">
		<div class="sec-h"><div><h2 id="about-h">Who it’s for</h2><p>{H.description}</p></div></div>
		<ul class="about">
			{#each H.about as line}<li>{line}</li>{/each}
		</ul>
	</section>

	<section id="tracks" class="sect" aria-labelledby="tracks-h">
		<div class="sec-h"><div><h2 id="tracks-h">Tracks</h2><p>Pick one when you submit. Every project is judged in the main competition too.</p></div></div>
		<ol class="cards three">
			{#each H.tracks as t}
				<li class="card-l">
					<h3>{t.name}</h3>
					<p>{t.blurb}</p>
					{#if 'partner' in t && t.partner}<p class="with">With {t.partner}</p>{/if}
				</li>
			{/each}
		</ol>
		<p class="note-l">{H.tracksNote}</p>
	</section>

	<section id="schedule" class="sect" aria-labelledby="schedule-h">
		<div class="sec-h"><div><h2 id="schedule-h">Schedule</h2><p>All times are UK time. Checkpoints are when something is due from your team.</p></div></div>
		<div class="days">
			{#each H.agenda as day}
				<section class="day" aria-labelledby="d-{day.date}">
					<h3 id="d-{day.date}">{day.label}<span>{dayLabel(day.date)}</span></h3>
					<ol class="tl">
						{#each day.items as item}
							<li class:cp={item.kind === 'checkpoint'} class:go={item.kind === 'start'}>
								<span class="t"><time datetime="{day.date}T{item.time}">{item.time}</time>{#if item.end}<span class="end">–<time datetime="{day.date}T{item.end}">{item.end}</time></span>{/if}</span>
								<span class="mk" aria-hidden="true"></span>
								<span class="what">{item.title}{#if item.kind === 'checkpoint'}<span class="tag-l">Checkpoint</span>{/if}</span>
							</li>
						{/each}
					</ol>
				</section>
			{/each}
		</div>
	</section>

	<section id="prizes" class="sect" aria-labelledby="prizes-h">
		<div class="sec-h"><div><h2 id="prizes-h">Prizes</h2><p>We’ll confirm the prizes nearer the time.</p></div></div>
		<ul class="cards four">
			{#each H.prizes as p}
				<li class="card-l"><h3>{p.title}</h3>{#if p.judgedBy}<p class="by">Judged by {p.judgedBy}</p>{/if}<p class:tba={!p.confirmed}>{p.prize}</p></li>
			{/each}
		</ul>
	</section>

	{#if judges.length}
		<section id="judges" class="sect" aria-labelledby="judges-h">
			<div class="sec-h"><div><h2 id="judges-h">{judgesTitle}</h2><p>The people scoring the projects, from industry and the university.</p></div></div>
			<JudgeCards {judges} label={judgesTitle} />
		</section>
	{/if}

	<section id="partners" class="sect" aria-labelledby="partners-h">
		<div class="sec-h"><div><h2 id="partners-h">Partners</h2><p>Thank you to the organisations helping make {H.name} happen.</p></div></div>
		<ul class="partners">
			{#each H.partners as p}
				<li>{#if p.url}<a href={p.url} rel="noopener" target="_blank">{p.name}</a>{:else}{p.name}{/if}</li>
			{/each}
		</ul>
		<p class="note-l">Want to mentor, judge or sponsor? <a href={sponsorMail}>Email the organisers</a>.</p>
	</section>

	<section id="faq" class="sect" aria-labelledby="faq-h">
		<div class="sec-h"><div><h2 id="faq-h">Questions</h2></div></div>
		<div class="faq">
			{#each H.faq as f}
				<details>
					<summary>{f.q}</summary>
					<p>{f.a}</p>
					{#if f.contacts}
						<ul class="who-list">
							{#each H.organisers as o (o.email)}<li><b>{o.name}</b>, {o.role}: <a href="mailto:{o.email}?subject={encodeURIComponent(H.name)}">{o.email}</a></li>{/each}
						</ul>
						<p><a href={organiserMailto(H.name)}>Email all {H.organisers.length} organisers</a></p>
					{/if}
				</details>
			{/each}
		</div>
	</section>

	<section class="final" aria-labelledby="final-h">
		<div>
			<h2 id="final-h">Ready to build something?</h2>
			<p>{H.datesLabel}, {H.venue}. Free, with food provided.</p>
		</div>
		<a class="btn pri" href={cta.href}>{cta.label}</a>
	</section>
</div>

<style>
	/* Hero: a day sky in light mode, the navy night sky in dark mode, with the prototype's skyline.
	   Colours are variables so switching theme recolours it instantly. --hero-ground is shared with
	   SkylineArt's front row so the buildings stand on it with no seam. Text is 5.8:1 or better. */
	.hero {
		--hero-ground: #e3edf6;
		--sky-back: #73a8c8; --sky-back-o: 0.35; --sky-mid: #3d6e99; --sky-mid-o: 1; --sky-win: #bfd8ec;
		--hero-sky: linear-gradient(180deg, #f3f6f9 0%, #d6e6f3 100%);
		--hero-ink: #00264d; --hero-lead: #2a3f57; --ground-ink: #2a3f57;
		--kick-bg: rgb(255 255 255 / 0.7); --kick-line: rgb(0 85 163 / 0.2); --kick-ink: #0055a3;
		--cta-bg: #0055a3; --cta-ink: #fff; --cta-bg-h: #00264d; --line-btn: #00264d; --line-btn-h: rgb(0 38 77 / 0.06);
		--cd-tile: #fff; --cd-line: #c4cdd5; --cd-flap: #eef4fa; --cd-hinge: #fff;
		color: var(--hero-ink);
	}
	:global([data-theme='dark']) .hero {
		--hero-ground: #04172b;
		--sky-back: #73a8c8; --sky-back-o: 0.18; --sky-mid: #03203c; --sky-mid-o: 0.85; --sky-win: #cfe4f3;
		--hero-sky: linear-gradient(180deg, #061a30 0%, #0a3a6e 100%);
		--hero-ink: #fff; --hero-lead: #d8e6f4; --ground-ink: #d8e6f4;
		--kick-bg: #ffffff1a; --kick-line: #ffffff33; --kick-ink: #fff;
		--cta-bg: #fff; --cta-ink: #00264d; --cta-bg-h: #d8e6f4; --line-btn: rgb(255 255 255 / 0.7); --line-btn-h: rgb(255 255 255 / 0.1);
		--cd-tile: rgb(255 255 255 / 0.06); --cd-line: rgb(255 255 255 / 0.2); --cd-flap: #12304f; --cd-hinge: #04172b;
	}
	.hero-top { position: relative; overflow: hidden; background: var(--hero-sky); }
	.hero-in { position: relative; z-index: 1; padding-top: clamp(32px, 4.5vw, 64px); padding-bottom: calc(clamp(96px, 10vw, 140px) + 16px); }
	.hero-ground { position: relative; background: var(--hero-ground); color: var(--hero-ink); padding: 0 0 clamp(24px, 3vw, 40px); }
	:global([data-theme='dark']) .hero-ground { --link: #a9cde2; }
	.kicker { display: inline-flex; align-items: center; background: var(--kick-bg); border: 1px solid var(--kick-line); border-radius: 99px; padding: 6px 14px; font-size: 14px; font-weight: 500; margin: 0 0 20px; color: var(--kick-ink); }
	.hero h1 { color: var(--hero-ink); font-size: clamp(56px, 10vw, 112px); letter-spacing: -0.045em; line-height: 0.95; }
	.sub { margin: 14px 0 0; color: var(--hero-ink); font-weight: 600; font-stretch: 88%; letter-spacing: -0.02em; font-size: clamp(22px, 2.6vw, 32px); line-height: 1.15; }
	.when { margin: 14px 0 0; color: var(--hero-lead); font-size: clamp(16px, 1.5vw, 18px); }
	.ctas { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 26px; }
	.hb { min-height: 50px; padding-inline: 22px; font-size: 16px; }
	.hb.pri { background: var(--cta-bg); border-color: var(--cta-bg); color: var(--cta-ink); }
	.hb.pri:hover { background: var(--cta-bg-h); border-color: var(--cta-bg-h); }
	.hb.line { background: transparent; border-color: var(--line-btn); color: var(--hero-ink); }
	.hb.line:hover { background: var(--line-btn-h); }
	.hero :global(.btn:focus-visible) { outline: 3px solid var(--hero-ink); outline-offset: 3px; }
	@media (max-width: 560px) {
		.hero-in { padding-bottom: 96px; }
		.when .dot { display: none; }
		.when .venue { display: block; }
		.ctas .btn { flex: 1 1 100%; }
	}
	/* Short laptop screens: keep the countdown on the first screen. */
	@media (min-width: 761px) and (max-height: 820px) {
		.hero-in { padding-top: clamp(20px, 2.5vw, 32px); padding-bottom: calc(clamp(72px, 6vw, 80px) + 12px); }
		.kicker { margin-bottom: 12px; }
		.hero h1 { font-size: min(88px, clamp(56px, 10vw, 112px)); }
		.ctas { margin-top: 18px; }
		.hero-top :global(.skyline) { height: clamp(72px, 6vw, 80px); }
	}

	.land { padding-bottom: clamp(36px, 5vw, 64px); }
	.sect { padding-top: clamp(44px, 6vw, 80px); scroll-margin-top: 72px; }
	.sec-h p { max-width: 46em; }
	.about { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
	.about li { position: relative; padding: 18px 18px 18px 44px; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--card); }
	.about li::before { content: ''; position: absolute; left: 18px; top: 25px; width: 10px; height: 10px; border-radius: 50%; background: var(--blue); }
	.cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
	.cards.three { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
	.cards.four { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
	.card-l { padding: 22px; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--card); }
	.card-l h3 { font-size: 20px; }
	.card-l p { margin: 8px 0 0; color: var(--mute); }
	.card-l .with { color: var(--link); font-weight: 600; font-size: 14.5px; }
	.card-l .tba { font-style: italic; }
	.card-l .by { color: var(--link); font-weight: 600; font-size: 14.5px; }
	.note-l { margin: 16px 0 0; color: var(--mute); }

	/* Schedule: one vertical timeline per day, side by side on wide screens. */
	.days { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px clamp(24px, 4vw, 56px); }
	.day h3 { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; font-size: 22px; padding-bottom: 12px; margin-bottom: 6px; border-bottom: 1px solid var(--line); }
	.day h3 span { font-size: 15px; font-weight: 500; color: var(--mute); font-stretch: 100%; letter-spacing: 0; }
	.tl { list-style: none; margin: 0; padding: 0; }
	.tl li { display: grid; grid-template-columns: 7.2em 14px minmax(0, 1fr); column-gap: 14px; align-items: start; position: relative; padding: 11px 0; }
	.tl li::before { content: ''; position: absolute; left: calc(7.2em + 14px + 6px); top: 0; bottom: 0; width: 2px; background: var(--line); }
	.tl li:first-child::before { top: 18px; }
	.tl li:last-child::before { bottom: calc(100% - 18px); }
	.t { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--ink); white-space: nowrap; }
	.end { color: var(--mute); font-weight: 500; }
	.mk { position: relative; z-index: 1; width: 14px; height: 14px; margin-top: 4px; border-radius: 50%; background: var(--bg); border: 2px solid var(--mute); }
	.what { color: var(--ink); }
	.go .mk { background: var(--blue); border-color: var(--blue); }
	.go .what { font-weight: 600; }
	.cp .mk { border-radius: 3px; transform: rotate(45deg) scale(0.9); background: var(--ink); border-color: var(--ink); }
	.cp .what { font-weight: 600; }
	.tag-l { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 99px; font-size: 12.5px; font-weight: 600; vertical-align: 2px; background: var(--surf); border: 1px solid var(--line); color: var(--ink); }
	@media (max-width: 420px) { .tl li { grid-template-columns: 5.4em 14px minmax(0, 1fr); column-gap: 10px; } .tl li::before { left: calc(5.4em + 10px + 6px); } .end { display: block; } }

	.partners { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 12px; }
	.partners li { padding: 16px 26px; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--card); font-weight: 600; font-size: 20px; font-stretch: 88%; letter-spacing: -0.02em; }

	.faq { border-top: 1px solid var(--line); max-width: 860px; }
	.faq details { border-bottom: 1px solid var(--line); }
	.faq summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 2px; font-weight: 600; font-size: 17px; }
	.faq summary::-webkit-details-marker { display: none; }
	.faq summary::after { content: '+'; flex: none; font-size: 22px; font-weight: 400; line-height: 1; color: var(--mute); }
	.faq details[open] summary::after { content: '−'; }
	.faq summary:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; border-radius: 4px; }
	.faq details p { margin: 0; padding: 0 2px 20px; color: var(--mute); max-width: 46em; }
	.who-list { margin: -8px 0 16px; padding-left: 20px; display: grid; gap: 6px; }
	.who-list a { overflow-wrap: anywhere; }

	.final { margin-top: clamp(48px, 6vw, 88px); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px 32px; padding: clamp(24px, 4vw, 40px); border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surf); }
	.final p { margin: 8px 0 0; color: var(--mute); }
	.final .btn { min-height: 50px; padding-inline: 22px; font-size: 16px; }
</style>
