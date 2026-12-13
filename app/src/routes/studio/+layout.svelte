<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth, canCreateEvents, displayName, hasStudio, isAdmin, myHostIds, roleSummary, signOut } from '$lib/auth.svelte';
	import { theme, toggleTheme } from '$lib/theme.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import { platformName } from '$lib/siteConfig';

	let { children }: { children: Snippet } = $props();
	let navOpen = $state(false);

	$effect(() => {
		if (auth.ready && !auth.user) goto(`/signin?next=${encodeURIComponent(page.url.pathname)}`, { replaceState: true });
	});
	$effect(() => { void page.url.pathname; navOpen = false; });

	const links = $derived([
		{ href: '/studio', label: 'Overview', show: true, exact: true },
		{ href: '/studio/judging', label: 'My judging', show: auth.roles.some((r) => r.role === 'judge'), exact: false },
		{ href: '/studio/events', label: 'Events', show: true, exact: false },
		{ href: '/studio/events/new', label: 'Create an event', show: canCreateEvents(), exact: true },
		{ href: '/studio/review', label: 'Approvals', show: isAdmin(), exact: true },
		{ href: '/studio/proposals', label: 'Event ideas', show: isAdmin() || myHostIds().length > 0, exact: true },
		{ href: '/studio/team', label: 'Team and roles', show: isAdmin(), exact: true },
		{ href: '/studio/enquiries', label: 'Partner enquiries', show: isAdmin(), exact: true }
	].filter((l) => l.show));

	const here = (href: string, exact: boolean) => {
		const p = page.url.pathname;
		if (exact) return p === href;
		return p.startsWith(href) && p !== '/studio/events/new';
	};
</script>

<svelte:head><title>Studio · {platformName}</title></svelte:head>

{#if !auth.ready || !auth.user}
	<div class="wrap band"><div class="loading"><span class="spinner"></span> Loading Studio</div></div>
{:else if !hasStudio()}
	<main id="main" class="wrap band" style="max-width:640px">
		<h1 class="h2">You don’t have access to Studio yet</h1>
		<p class="lead">Studio is where staff and society organisers run events. Ask the events team to add <b>{auth.user.email}</b> as an organiser, then sign in again.</p>
		<p style="margin-top:20px"><a class="btn pri" href="/">Back to events</a></p>
	</main>
{:else}
	{#if navOpen}<button class="scrim" type="button" aria-label="Close Studio navigation" onclick={() => (navOpen = false)}></button>{/if}
	<div class="studio">
		<aside class="side" class:open={navOpen}>
			<a href="/studio" class="brand"><Logo mark height={32} /><span><b>Studio</b><small>{platformName}</small></span></a>
			<nav aria-label="Studio">
				{#each links as l}
					<a href={l.href} aria-current={here(l.href, l.exact) ? 'page' : undefined}>{l.label}</a>
				{/each}
			</nav>
			<div class="foot">
				<a href="/" class="pub">View the public site ↗</a>
				<div class="who">
					<Avatar name={displayName()} size="sm" />
					<span><b>{displayName()}</b><small>{roleSummary()}</small></span>
				</div>
				<div class="row">
					<button class="btn xs ghost" type="button" onclick={toggleTheme}>{theme.dark ? 'Light theme' : 'Dark theme'}</button>
					<button class="btn xs ghost" type="button" onclick={async () => { await signOut(); goto('/'); }}>Sign out</button>
				</div>
			</div>
		</aside>
		<div class="body">
			<header class="top">
				<button class="icon-btn menu" type="button" aria-label="Menu" aria-expanded={navOpen} onclick={() => (navOpen = !navOpen)}>☰</button>
				<span class="grow"></span>
				{#if canCreateEvents() && page.url.pathname !== '/studio/events/new'}<a class="btn sm pri" href="/studio/events/new">Create an event</a>{/if}
			</header>
			<main id="main" class="content">
				{@render children()}
			</main>
		</div>
	</div>
{/if}

<style>
	.studio { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100svh; }
	.side { border-right: 1px solid var(--line); background: var(--surf); padding: 20px 14px; display: flex; flex-direction: column; gap: 20px; position: sticky; top: 0; height: 100svh; overflow-y: auto; }
	.brand { display: flex; gap: 10px; align-items: center; text-decoration: none; color: var(--ink); padding: 0 8px; }
	.brand span { display: flex; flex-direction: column; line-height: 1.2; }
	.brand b { font-weight: 600; font-stretch: 88%; font-size: 18px; letter-spacing: -0.02em; }
	.brand small { color: var(--mute); font-size: 12.5px; }
	nav { display: flex; flex-direction: column; gap: 2px; }
	nav a { padding: 9px 12px; border-radius: 9px; color: var(--mute); text-decoration: none; font-weight: 500; }
	nav a:hover { color: var(--ink); background: var(--card); }
	nav a[aria-current='page'] { background: var(--card); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
	.foot { margin-top: auto; display: flex; flex-direction: column; gap: 12px; padding: 0 8px; }
	.pub { font-size: 14px; }
	.who { display: flex; gap: 10px; align-items: center; }
	.who span { display: flex; flex-direction: column; line-height: 1.25; }
	.who b { font-size: 14px; font-weight: 600; }
	.who small { font-size: 12.5px; color: var(--mute); }
	.top { display: flex; align-items: center; gap: 12px; height: 60px; padding: 0 clamp(16px, 3vw, 36px); border-bottom: 1px solid var(--line); position: sticky; top: 0; background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(10px); z-index: 20; }
	.menu { display: none; }
	.scrim { display: none; }
	.content { padding: clamp(20px, 3vw, 36px); max-width: 1200px; }
	@media (max-width: 900px) {
		.studio { grid-template-columns: 1fr; }
		.side { position: fixed; inset: 0 auto 0 0; width: 270px; z-index: 40; transform: translateX(-100%); transition: transform 0.2s; box-shadow: var(--pop); }
		.side.open { transform: none; }
		.menu { display: inline-flex; }
		.scrim { display: block; position: fixed; inset: 0; z-index: 39; border: 0; padding: 0; background: #0006; }
	}
</style>
