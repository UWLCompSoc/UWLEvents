<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth, canCreateEvents, displayName, hasStudio, isAdmin, isJudgeOnly, isOrganiser, myHostIds, roleSummary, signOut } from '$lib/auth.svelte';
	import * as api from '$lib/api';
	import { HACKATHON } from '$lib/hackathon';
	import { theme, toggleTheme } from '$lib/theme.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import { photoUrl } from '$lib/photos';
	import { multiEvent, platformName } from '$lib/siteConfig';
	import { PREVIEW_ROLES, preview, previewLabel, previewLock, setPreview, type PreviewRole } from '$lib/preview.svelte';

	let { children }: { children: Snippet } = $props();
	let navOpen = $state(false);

	$effect(() => {
		if (auth.ready && !auth.user) goto(`/signin?next=${encodeURIComponent(page.url.pathname)}`, { replaceState: true });
	});
	$effect(() => { void page.url.pathname; navOpen = false; });

	// Single-event mode: Overview is the hackathon's own page in Studio, so the sidebar points straight at it.
	let hackId = $state<string | null>(null);
	$effect(() => {
		if (multiEvent || !auth.user) return;
		api.eventBySlug(HACKATHON.slug).then((ev) => (hackId = ev?.id ?? null)).catch(() => {});
	});
	const hackPage = $derived(hackId ? `/studio/events/${hackId}` : null);

	// "View as": organisers and admins can see Studio as another role would. Read-only, and only in this browser tab.
	const canPreview = $derived(isOrganiser());
	const as = $derived(canPreview ? preview.role : null);
	onDestroy(() => setPreview(null));
	// The navigation and rules below follow the previewed role when there is one.
	const judgeOnly = $derived(as ? as === 'judge' : isJudgeOnly());
	const admin = $derived(!as && isAdmin());
	const organiser = $derived(!as && isOrganiser());
	const judges = $derived(as ? as === 'judge' : auth.roles.some((r) => r.role === 'judge'));
	const judgeHome = $derived(as === 'judge' && hackId ? `/studio/judging/${hackId}` : '/studio/judging');

	function viewAs(v: string) {
		const r = (v || null) as PreviewRole | null;
		setPreview(r);
		goto(r === 'judge' ? judgeHome : hackPage ?? (multiEvent ? '/studio/events' : '/studio'));
	}

	// Judges with no other role only ever see Studio → Judging.
	$effect(() => {
		if (auth.ready && auth.user && judgeOnly && !page.url.pathname.startsWith('/studio/judging')) goto(judgeHome, { replaceState: true });
	});
	// Previewing a lecturer or check-in volunteer: only the pages they can reach.
	$effect(() => {
		if ((as === 'lecturer' || as === 'checkin') && !/^\/studio(\/events(\/(?!new$)[^/]+)?)?$/.test(page.url.pathname)) goto(hackPage ?? '/studio', { replaceState: true });
	});

	type Link = { href: string; label: string; show: boolean; active: (p: string) => boolean };
	const links = $derived(([
		{ href: hackPage ?? '/studio', label: 'Overview', show: !judgeOnly, active: (p) => p === '/studio' || (!!hackPage && p === hackPage) },
		{ href: judgeHome, label: judgeOnly ? 'Judging' : 'My judging', show: judges, active: (p) => p.startsWith('/studio/judging') },
		{ href: '/studio/events', label: 'Events', show: !judgeOnly && (multiEvent || organiser), active: (p) => p.startsWith('/studio/events') && !(hackPage && p === hackPage) },
		{ href: '/studio/review', label: 'Approvals', show: admin, active: (p) => p === '/studio/review' },
		// Event ideas and Partner enquiries belong to the multi-event platform: admins see them only with the flag on.
		{ href: '/studio/proposals', label: 'Event ideas', show: !as && multiEvent && (isAdmin() || myHostIds().length > 0), active: (p) => p === '/studio/proposals' },
		{ href: '/studio/team', label: 'Team and roles', show: admin || organiser, active: (p) => p === '/studio/team' },
		{ href: '/studio/enquiries', label: 'Partner enquiries', show: multiEvent && admin, active: (p) => p === '/studio/enquiries' }
	] as Link[]).filter((l) => l.show));

	const here = (l: Link) => l.active(page.url.pathname);

	// Name of the current page for the phone top bar, where the sidebar is hidden.
	const pageName = $derived.by(() => {
		const p = page.url.pathname;
		if (hackPage && p === hackPage) return 'Overview';
		if (p === '/studio/events/new') return 'Create an event';
		if (/^\/studio\/events\/[^/]+$/.test(p) && p !== '/studio/events/new') return 'Manage event';
		if (/^\/studio\/judging\/[^/]+$/.test(p)) return 'Judging';
		return links.find((l) => here(l))?.label ?? 'Studio';
	});
</script>

<svelte:head><title>Studio · {platformName}</title></svelte:head>

{#if !auth.ready || !auth.user}
	<div class="wrap band"><div class="loading"><span class="spinner"></span> Loading Studio</div></div>
{:else if !hasStudio()}
	<main id="main" class="wrap band" style="max-width:640px">
		<h1 class="h2">You don’t have access to Studio yet</h1>
		<p class="lead">{multiEvent ? 'Studio is where staff and society organisers run events. Ask the events team' : 'Studio is where the organisers, judges and volunteers run the hackathon. Ask an organiser'} to add <b>{auth.user.email}</b>, then sign in again.</p>
		<p style="margin-top:20px"><a class="btn pri" href="/">Back to {multiEvent ? 'events' : platformName}</a></p>
	</main>
{:else}
	{#if navOpen}<button class="scrim" type="button" aria-label="Close Studio navigation" onclick={() => (navOpen = false)}></button>{/if}
	<div class="studio">
		<aside class="side" class:open={navOpen}>
			<a href="/studio" class="brand"><Logo mark height={32} /><span><b>Studio</b><small>{platformName}</small></span></a>
			<nav aria-label="Studio">
				{#each links as l}
					<a href={l.href} aria-current={here(l) ? 'page' : undefined}>{l.label}</a>
				{/each}
			</nav>
			<div class="foot">
				<a href="/" class="pub">View the public site ↗</a>
				<div class="who">
					<Avatar name={displayName()} size="sm" src={photoUrl('avatars', auth.profile?.avatar_path)} />
					<span><b>{displayName()}</b><small>{as ? `Previewing as ${previewLabel(as)}` : roleSummary()}</small></span>
				</div>
				<div class="acts">
					<button type="button" onclick={toggleTheme}>{theme.dark ? 'Light theme' : 'Dark theme'}</button>
					<button type="button" onclick={async () => { await signOut(); goto('/'); }}>Sign out</button>
				</div>
			</div>
		</aside>
		<div class="body">
			<header class="top">
				<button class="icon-btn menu" type="button" aria-label="Menu" aria-expanded={navOpen} onclick={() => (navOpen = !navOpen)}>☰</button>
				<span class="pname" aria-hidden="true">{pageName}</span>
				<span class="grow"></span>
				{#if canPreview}
					<label class="viewas"><span>View as</span>
						<select value={as ?? ''} onchange={(ev) => viewAs((ev.currentTarget as HTMLSelectElement).value)}>
							<option value="">Organiser</option>
							{#each PREVIEW_ROLES as r (r.k)}<option value={r.k}>{r.label}</option>{/each}
						</select>
					</label>
				{/if}
				{#if !as && multiEvent && canCreateEvents() && page.url.pathname !== '/studio/events/new'}<a class="btn sm pri" href="/studio/events/new">Create an event</a>{/if}
			</header>
			{#if as}
				<div class="previewbar" role="status">
					<span>Previewing as <b>{previewLabel(as)}</b> · read-only, nothing is saved</span>
					<button class="linkbtn" type="button" onclick={() => viewAs('')}>Exit preview</button>
				</div>
			{/if}
			<main id="main" class="content" use:previewLock={!!as}>
				{@render children()}
			</main>
		</div>
	</div>
{/if}

<style>
	.studio { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100svh; }
	.side { border-right: 1px solid var(--line); background: var(--surf); padding: 14px 16px 20px; display: flex; flex-direction: column; gap: 20px; position: sticky; top: 0; height: 100svh; overflow-y: auto; }
	.brand { display: flex; gap: 10px; align-items: center; text-decoration: none; color: var(--ink); padding: 0 14px; min-height: 46px; }
	.brand span { display: flex; flex-direction: column; line-height: 1.2; }
	.brand b { font-weight: 600; font-stretch: 88%; font-size: 18px; letter-spacing: -0.02em; }
	.brand small { color: var(--mute); font-size: 12.5px; }
	nav { display: flex; flex-direction: column; gap: 2px; }
	nav a { display: block; padding: 10px 14px; border-radius: 10px; color: var(--mute); text-decoration: none; font-weight: 500; }
	nav a:hover { color: var(--ink); background: var(--card); }
	nav a[aria-current='page'] { background: var(--card); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line); }
	.foot { margin-top: auto; display: flex; flex-direction: column; gap: 10px; padding-top: 16px; border-top: 1px solid var(--line); }
	.pub { font-size: 14px; padding: 0 14px; }
	.who { padding: 0 14px; }
	.acts { display: flex; flex-direction: column; gap: 2px; }
	.acts button { text-align: left; padding: 9px 14px; min-height: 40px; border: 0; border-radius: 10px; background: none; color: var(--mute); font: 500 14.5px var(--font); cursor: pointer; }
	.acts button:hover { color: var(--ink); background: var(--card); }
	.who { display: flex; gap: 10px; align-items: center; }
	.who span { display: flex; flex-direction: column; line-height: 1.25; }
	.who b { font-size: 14px; font-weight: 600; }
	.who small { font-size: 12.5px; color: var(--mute); }
	.top { display: flex; align-items: center; gap: 12px; height: 60px; padding: 0 clamp(16px, 3vw, 36px); border-bottom: 1px solid var(--line); position: sticky; top: 0; background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(10px); z-index: 20; }
	.menu { display: none; }
	.pname { display: none; font-weight: 600; font-stretch: 88%; font-size: 18px; letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
	.scrim { display: none; }
	.viewas { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: var(--mute); font-weight: 500; white-space: nowrap; }
	.viewas select { width: auto; min-height: 38px; padding-block: 6px; }
	.previewbar { position: sticky; top: 60px; z-index: 19; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 14px; padding: 9px clamp(16px, 3vw, 36px); background: var(--blue); color: #fff; font-size: 14.5px; text-align: center; }
	.previewbar .linkbtn { color: #fff; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; min-height: 32px; }
	@media (max-width: 520px) { .viewas span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
	.content { padding: clamp(20px, 3vw, 36px); max-width: 1200px; }
	@media (max-width: 900px) {
		.studio { grid-template-columns: 1fr; }
		.side { position: fixed; inset: 0 auto 0 0; width: 270px; z-index: 40; transform: translateX(-100%); transition: transform 0.2s; box-shadow: var(--pop); }
		.side.open { transform: none; }
		.menu { display: inline-flex; }
		.pname { display: block; }
		.scrim { display: block; position: fixed; inset: 0; z-index: 39; border: 0; padding: 0; background: #0006; }
	}
</style>
