<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth, displayName, hasStudio, signOut } from '$lib/auth.svelte';
	import { theme, toggleTheme } from '$lib/theme.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import { organisationName, eventScopeName, platformName, isUniversityMode, contactLink, multiEvent } from '$lib/siteConfig';
	import { HACKATHON } from '$lib/hackathon';
	import { organiserMailto } from '$lib/hackathonTime';
	const H = HACKATHON;
	import { badgeWorkerBase } from '$lib/supabase';
	import SkylineArt from '$lib/components/SkylineArt.svelte';
	import * as api from '$lib/api';
	import { photoUrl } from '$lib/photos';
	import { fWhen } from '$lib/format';
	import type { UwlEvent } from '$lib/types';

	let { children }: { children: Snippet } = $props();
	let menu = $state(false);
	let accountButton = $state<HTMLButtonElement | undefined>();

	const links: { href: string; label: string; narrowHide?: boolean }[] = multiEvent
		? [
				{ href: '/', label: 'Home' },
				{ href: '/explore', label: 'Explore' },
				{ href: '/leaderboard', label: 'Leaderboard', narrowHide: true },
				{ href: '/my', label: 'My tickets' }
			]
		: [
				{ href: '/#schedule', label: 'Schedule' },
				{ href: '/#faq', label: 'FAQ' },
				{ href: '/my', label: 'My ticket' }
			];
	const myLabel = multiEvent ? 'My tickets' : 'My ticket';
	const here = (href: string) => (href.includes('#') ? false : href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));

	// Footer "Next up" card: the next public event that hasn't ended. Hidden if there isn't one.
	let nextUp = $state<UwlEvent | null>(null);
	onMount(() => {
		if (multiEvent) api.nextPublicEvent().then((e) => (nextUp = e)).catch(() => {});
	});
	const year = new Date().getFullYear();

	function toTop(e: MouseEvent) {
		e.preventDefault();
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
		// Focus lands on the first link at the top, so keyboard users continue from there.
		document.querySelector<HTMLElement>('#top .brand')?.focus({ preventScroll: true });
	}

	async function out() {
		menu = false;
		await signOut();
		goto('/');
	}
</script>

<svelte:head><title>{platformName}</title></svelte:head>

<svelte:window
	 onclick={(e) => { if (menu && !(e.target as Element).closest('.me')) menu = false; }}
	 onkeydown={(e) => { if (e.key === 'Escape' && menu) { menu = false; accountButton?.focus(); } }}
/>

<header class="nav" id="top">
	<div class="wrap in">
		<a href="/" class="brand" aria-label="{HACKATHON.name} home">
			<span class="wm" aria-hidden="true">{HACKATHON.wordmark.lead}<span>{HACKATHON.wordmark.tail}</span></span>
		</a>
		<nav aria-label="Main">
			{#each links as l}
				<a href={l.href} aria-current={here(l.href) ? 'page' : undefined}>{l.label}</a>
			{/each}
		</nav>
		<div class="right">
			<button class="icon-btn" type="button" onclick={toggleTheme} aria-label={theme.dark ? 'Use light theme' : 'Use dark theme'} title="Theme">
				{#if theme.dark}
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
				{:else}
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /></svg>
				{/if}
			</button>
			{#if !auth.ready}
				<span class="spinner" aria-label="Loading"></span>
			{:else if auth.user}
				{#if hasStudio()}<a class="btn sm" href="/studio">Studio</a>{/if}
				<div class="me">
					<button bind:this={accountButton} class="mebtn" type="button" aria-expanded={menu} aria-controls={menu ? 'account-menu' : undefined} onclick={() => (menu = !menu)}>
						<Avatar name={displayName()} size="sm" src={photoUrl('avatars', auth.profile?.avatar_path)} />
						<span class="sr">Account menu</span>
					</button>
					{#if menu}
						<div class="menu" id="account-menu">
							<div class="who"><b>{displayName()}</b><small>{auth.user.email}</small></div>
							<a href="/my" onclick={() => (menu = false)}>{myLabel}</a>
							<a href="/profile" onclick={() => (menu = false)}>Profile</a>
							{#if multiEvent}<a class="narrow" href="/leaderboard" onclick={() => (menu = false)}>Leaderboard</a>{/if}
							{#if hasStudio()}<a href="/studio" onclick={() => (menu = false)}>Studio</a>{/if}
							<button type="button" onclick={out}>Sign out</button>
						</div>
					{/if}
				</div>
			{:else}
				<a class="btn sm pri" href="/signin?next={encodeURIComponent(page.url.pathname + page.url.search)}">Sign in</a>
			{/if}
		</div>
	</div>
	<nav class="mob" aria-label="Main">
		{#each links as l}
			<a href={l.href} class:opt={l.narrowHide} aria-current={here(l.href) ? 'page' : undefined}>{l.label}</a>
		{/each}
	</nav>
</header>

<main id="main">
	{@render children()}
</main>

<footer class="foot">
	<SkylineArt variant="footer" />
	<div class="ground">
		<div class="wrap">
			{#if multiEvent}
				<div class="cta">
					<div>
						<h2>Got an idea for an event?</h2>
						<p>Societies, schools and services can run it here. Every ticket is free.</p>
					</div>
					<div class="cta-b">
						<a class="fbtn solid" href="/propose">Propose an event</a>
						<a class="fbtn line" href="/partners">Partner with us</a>
					</div>
				</div>
				<div class="grid">
					<div class="brandcol">
						<p class="mark"><span>Events</span><span class="at">{' '}at UWL</span></p>
						<p class="blurb">Workshops, talks, careers events and hackathons across {eventScopeName}.{#if !isUniversityMode}{' '}An independent, student-run platform, not an official University service.{/if}</p>
						{#if nextUp}
							<a class="next" href="/events/{nextUp.slug}">
								<span class="nl">Next up</span>
								<b>{nextUp.title}</b>
								<span class="nd">{fWhen(nextUp.starts_at, nextUp.ends_at)}</span>
							</a>
						{/if}
					</div>
					<nav class="col" aria-label="Students">
						<h2>Students</h2>
						<a href="/explore">Explore events</a><a href="/my">My tickets</a><a href="/leaderboard">Leaderboard</a><a href="/profile">Profile</a>{#if badgeWorkerBase}<a href="/badges/verify">Verify a badge</a>{/if}
					</nav>
					<nav class="col" aria-label="Organisers">
						<h2>Organisers</h2>
						<a href="/studio">Studio</a><a href="/studio/events/new">Create an event</a>
					</nav>
					<nav class="col" aria-label="About">
						<h2>About</h2>
						<a href="/privacy">Privacy notice</a><a href="/code-of-conduct">Code of conduct</a><a href={contactLink.href} rel={contactLink.external ? 'noopener' : undefined}>{contactLink.label}</a>
					</nav>
				</div>
			{:else}
				<div class="cta">
					<div>
						<h2>Want to mentor, judge or sponsor?</h2>
						<p>Email {#each H.organisers as o, i}{#if i > 0}{i === H.organisers.length - 1 ? ' or ' : ', '}{/if}<a class="who-l" href="mailto:{o.email}?subject={encodeURIComponent(`${H.name}: mentoring, judging or sponsoring`)}">{o.name}</a>{/each}, or {H.organisers.length === 2 ? 'both' : 'all'} at once.</p>
					</div>
					<div class="cta-b">
						<a class="fbtn solid" href={organiserMailto(`${H.name}: mentoring, judging or sponsoring`)}>Email the organisers</a>
					</div>
				</div>
				<!-- Studio stays in the header for organisers; the footer keeps only what everyone needs. -->
				<div class="slim">
					<div class="brandcol">
						<p class="mark"><span>{H.wordmark.lead}</span><span class="at">{H.wordmark.tail}</span></p>
						<p class="blurb">A student-run hackathon at UWL, not an official University service.</p>
						<a class="next" href="/#schedule">
							<span class="nl">Save the date</span>
							<b>{H.datesLabel}</b>
							<span class="nd">{H.venue}</span>
						</a>
					</div>
					<nav class="links" aria-label="Footer">
						<a href="/#schedule">Schedule</a><a href="/#faq">FAQ</a><a href="/my">My ticket</a><a href={organiserMailto(H.name)}>Contact</a><a href="/privacy">Privacy</a><a href="/code-of-conduct">Code of conduct</a>
					</nav>
				</div>
			{/if}
			<div class="fbar">
				<div class="fbar-l">
					<span>{#if multiEvent}© {year} {platformName} · Built by students, for students{:else}© {year} {H.name} · Comp Society{/if}</span>
					{#if isUniversityMode}<span>University of West London, St Mary’s Road, Ealing, London W5 5RF</span>{/if}
				</div>
				<a href="#top" onclick={toTop}>Back to top <span aria-hidden="true">↑</span></a>
			</div>
		</div>
	</div>
</footer>

<style>
	.nav { position: sticky; top: 0; z-index: 30; background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: saturate(1.4) blur(12px); border-bottom: 1px solid var(--line); }
	.in { display: flex; align-items: center; gap: 24px; height: 68px; }
	.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; color: var(--ink); flex: none; }
	/* Text wordmark: "Hack" in ink, "UWL" in UWL blue. */
	.wm { font-weight: 650; font-size: 24px; font-stretch: 88%; letter-spacing: -0.035em; line-height: 1; }
	.wm span { color: var(--link); }
	nav { display: flex; gap: 4px; }
	nav a { padding: 8px 12px; border-radius: 9px; text-decoration: none; color: var(--mute); font-weight: 500; white-space: nowrap; }
	nav a:hover { color: var(--ink); background: var(--surf); }
	nav a[aria-current='page'] { color: var(--ink); }
	.right { margin-left: auto; display: flex; align-items: center; gap: 10px; }
	.me { position: relative; }
	.mebtn { border: 0; background: none; padding: 0; cursor: pointer; border-radius: 50%; display: block; }
	.menu { position: absolute; right: 0; top: calc(100% + 8px); background: var(--card); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--pop); min-width: 220px; padding: 6px; display: flex; flex-direction: column; }
	.menu .who { padding: 10px 12px; border-bottom: 1px solid var(--line); margin-bottom: 4px; display: flex; flex-direction: column; }
	.menu .who small { color: var(--mute); overflow: hidden; text-overflow: ellipsis; }
	.menu a, .menu button { text-align: left; padding: 9px 12px; border-radius: 9px; color: var(--ink); text-decoration: none; background: none; border: 0; cursor: pointer; }
	.menu a:hover, .menu button:hover { background: var(--surf); }
	.mob { display: none; }
	.menu a.narrow { display: none; }
	main { min-height: 70svh; }
	/* Footer: a short skyline standing on a navy ground. Every text colour is 5.9:1 or better on it. */
	/* Navy in both themes on purpose; the back row of buildings is lighter on the white page. */
	.foot { --foot-ground: #00264d; --foot-back-o: 0.2; margin-top: 24px; }
	:global([data-theme='dark']) .foot { --foot-ground: #061a30; --foot-back-o: 0.35; }
	.ground { background: var(--foot-ground); color: #fff; padding: 8px 0 24px; --link: #a9cde2; }
	.ground :is(a, button):focus-visible { outline-color: #a9cde2; }
	.foot h2 { color: #fff; }
	.cta { display: flex; align-items: center; justify-content: space-between; gap: 20px 32px; flex-wrap: wrap; padding: 28px 0; border-bottom: 1px solid rgb(255 255 255 / 0.12); }
	.cta h2 { font-size: clamp(22px, 2.4vw, 28px); }
	.cta p { color: #a9cde2; margin-top: 6px; }
	.cta .who-l { color: #fff; }
	.cta .who-l:hover { color: #a9cde2; }
	.cta-b { display: flex; gap: 10px; flex-wrap: wrap; }
	.fbtn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 18px; border-radius: 10px; font-weight: 600; text-decoration: none; white-space: nowrap; }
	.fbtn.solid { background: #fff; color: #00264d; }
	.fbtn.solid:hover { background: #e6eff8; }
	.fbtn.line { color: #fff; border: 1px solid rgb(255 255 255 / 0.3); }
	.fbtn.line:hover { background: rgb(255 255 255 / 0.08); border-color: rgb(255 255 255 / 0.5); }
	.grid { display: grid; grid-template-columns: 1.3fr 1fr 1fr 1fr; gap: 32px; padding: 36px 0 32px; }
	.mark { font-family: var(--font); font-size: 24px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.02em; line-height: 1.1; margin: 0; }
	.mark .at { color: #73a8c8; }
	.blurb { color: #c4cdd5; font-size: 15px; margin: 12px 0 0; max-width: 36ch; }
	.next { display: flex; flex-direction: column; gap: 2px; margin-top: 18px; padding: 12px 14px; max-width: 320px; border: 1px solid rgb(255 255 255 / 0.12); border-radius: 12px; background: rgb(255 255 255 / 0.06); color: #fff; text-decoration: none; }
	.next:hover { background: rgb(255 255 255 / 0.1); }
	.next:hover b { text-decoration: underline; }
	.nl { font-size: 13px; font-weight: 600; color: #a9cde2; }
	.next b { font-weight: 600; line-height: 1.3; }
	.nd { font-size: 13.5px; color: #c4cdd5; }
	.col { display: flex; flex-direction: column; gap: 8px; font-size: 15px; }
	.col h2 { font-size: 12px; font-weight: 600; font-stretch: 100%; text-transform: uppercase; letter-spacing: 0.08em; color: #a9cde2; margin-bottom: 4px; }
	.col a { color: rgb(255 255 255 / 0.88); text-decoration: none; padding: 2px 0; align-self: flex-start; }
	.col a:hover { color: #fff; text-decoration: underline; background: none; }
	.fbar { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px 24px; padding-top: 18px; border-top: 1px solid rgb(255 255 255 / 0.12); font-size: 13px; color: #a9cde2; }
	.fbar-l { display: flex; flex-direction: column; gap: 4px; }
	.fbar a { color: #a9cde2; text-decoration: none; white-space: nowrap; }
	.fbar a:hover { color: #fff; text-decoration: underline; }
	/* Single-event footer: brand on the left, one row of links on the right. */
	.slim { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px 48px; flex-wrap: wrap; padding: 32px 0 28px; }
	.links { display: flex; flex-wrap: wrap; gap: 6px 24px; font-size: 15px; max-width: 560px; justify-content: flex-end; }
	.links a { color: rgb(255 255 255 / 0.88); text-decoration: none; padding: 6px 0; background: none; }
	.links a:hover { color: #fff; text-decoration: underline; background: none; }
	@media (max-width: 760px) {
		.slim { flex-direction: column; }
		.links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 16px; justify-content: stretch; max-width: none; width: 100%; }
		.links a { padding: 10px 0; }
	}
	@media (max-width: 860px) {
		.grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px 24px; }
		.brandcol { grid-column: 1 / -1; }
	}
	@media (max-width: 560px) {
		.grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.cta-b { width: 100%; }
		.cta-b .fbtn { flex: 1 1 0; padding: 0 12px; }
		.fbar { flex-direction: column; }
	}
	/* Tablets and phones: the main links move to their own row under the bar, spread evenly. */
	@media (max-width: 900px) {
		.in > nav { display: none; }
		.mob { display: flex; flex-wrap: nowrap; justify-content: space-between; gap: 2px; border-top: 1px solid var(--line); padding: 4px max(5vw, 12px); overflow-x: auto; scrollbar-width: none; }
		.mob::-webkit-scrollbar { display: none; }
		.mob a { flex: 1 0 auto; text-align: center; white-space: nowrap; padding: 10px 8px; min-height: 44px; }
		.mob a[aria-current='page'] { box-shadow: inset 0 -2px 0 var(--ink); border-radius: 0; }
	}
	/* Small phones: Leaderboard moves into the account menu (and stays in the footer) so
	   the row never clips. If it still overflows, it scrolls with a fade at the edges. */
	@media (max-width: 400px) {
		.mob a.opt { display: none; }
		.menu a.narrow { display: block; }
		.mob a { font-size: 14.5px; padding-inline: 6px; }
		.mob { background:
			linear-gradient(90deg, var(--bg) 30%, transparent) left / 24px 100% no-repeat local,
			linear-gradient(270deg, var(--bg) 30%, transparent) right / 24px 100% no-repeat local,
			linear-gradient(90deg, color-mix(in srgb, var(--ink) 14%, transparent), transparent) left / 12px 100% no-repeat scroll,
			linear-gradient(270deg, color-mix(in srgb, var(--ink) 14%, transparent), transparent) right / 12px 100% no-repeat scroll; }
	}
</style>
