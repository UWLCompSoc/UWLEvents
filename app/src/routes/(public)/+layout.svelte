<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth, displayName, hasStudio, signOut } from '$lib/auth.svelte';
	import { theme, toggleTheme } from '$lib/theme.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import { organisationName, eventScopeName, platformName, isUniversityMode, contactLink } from '$lib/siteConfig';
	import { badgeWorkerBase } from '$lib/supabase';

	let { children }: { children: Snippet } = $props();
	let menu = $state(false);
	let accountButton = $state<HTMLButtonElement | undefined>();

	const links = [
		{ href: '/', label: 'Home' },
		{ href: '/explore', label: 'Explore' },
		{ href: '/leaderboard', label: 'Leaderboard', narrowHide: true },
		{ href: '/my', label: 'My tickets' }
	];
	const here = (href: string) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));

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

<header class="nav">
	<div class="wrap in">
		<a href="/" class="brand" aria-label="{platformName} home">
			<Logo height={34} />
			<span class="sep" aria-hidden="true"></span>
			<span class="name">Events</span>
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
						<Avatar name={displayName()} size="sm" />
						<span class="sr">Account menu</span>
					</button>
					{#if menu}
						<div class="menu" id="account-menu">
							<div class="who"><b>{displayName()}</b><small>{auth.user.email}</small></div>
							<a href="/my" onclick={() => (menu = false)}>My tickets</a>
							<a href="/profile" onclick={() => (menu = false)}>Profile</a>
							<a class="narrow" href="/leaderboard" onclick={() => (menu = false)}>Leaderboard</a>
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
	<div class="wrap in">
		<div>
			<Logo height={30} />
			<p class="muted small" style="margin-top:12px">Events across {eventScopeName}. Every ticket is free.{' '}{#if !isUniversityMode}This is an independent student-run platform operated by {organisationName}, not an official University service.{/if}</p>
		</div>
		<div class="cols">
			<div><b>Students</b><a href="/explore">Explore events</a><a href="/my">My tickets</a><a href="/propose">Propose an event</a><a href="/leaderboard">Leaderboard</a><a href="/profile">Profile</a>{#if badgeWorkerBase}<a href="/badges/verify">Verify a badge</a>{/if}</div>
			<div><b>Organisers</b><a href="/studio">Studio</a><a href="/studio/events/new">Create an event</a><a href="/partners">Partner with us</a></div>
			<div><b>About</b><a href="/privacy">Privacy notice</a><a href="/code-of-conduct">Code of conduct</a><a href={contactLink.href} rel={contactLink.external ? 'noopener' : undefined}>{contactLink.label}</a></div>
		</div>
	</div>
	{#if isUniversityMode}<div class="wrap small muted legal">University of West London, St Mary’s Road, Ealing, London W5 5RF</div>{/if}
</footer>

<style>
	.nav { position: sticky; top: 0; z-index: 30; background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: saturate(1.4) blur(12px); border-bottom: 1px solid var(--line); }
	.in { display: flex; align-items: center; gap: 24px; height: 68px; }
	.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; color: var(--ink); flex: none; }
	.sep { width: 1px; height: 26px; background: var(--line2); }
	.name { font-weight: 600; font-size: 18px; font-stretch: 88%; letter-spacing: -0.02em; }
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
	.foot { border-top: 1px solid var(--line); margin-top: 48px; padding: 40px 0 28px; }
	.foot .in { height: auto; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; }
	.foot .in > div:first-child { max-width: 340px; }
	.cols { display: flex; flex-wrap: wrap; gap: 24px 56px; }
	.cols div { display: flex; flex-direction: column; gap: 6px; font-size: 15px; flex: 1 1 120px; }
	.cols b { font-weight: 600; margin-bottom: 4px; }
	.cols a { color: var(--mute); text-decoration: none; }
	.cols a:hover { color: var(--ink); text-decoration: underline; }
	.legal { margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--line); }
	/* Tablets and phones: the main links move to their own row under the bar, spread evenly. */
	@media (max-width: 900px) {
		.in > nav { display: none; }
		.mob { display: flex; flex-wrap: nowrap; justify-content: space-between; gap: 2px; border-top: 1px solid var(--line); padding: 4px max(5vw, 12px); overflow-x: auto; scrollbar-width: none; }
		.mob::-webkit-scrollbar { display: none; }
		.mob a { flex: 1 0 auto; text-align: center; white-space: nowrap; padding: 10px 8px; min-height: 44px; }
		.mob a[aria-current='page'] { box-shadow: inset 0 -2px 0 var(--ink); border-radius: 0; }
	}
	@media (max-width: 760px) {
		.name, .sep { display: none; }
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
	@media (max-width: 420px) {
		.foot .in { gap: 24px; }
		.cols { gap: 20px; }
	}
</style>
