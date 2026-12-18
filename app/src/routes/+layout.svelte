<script lang="ts">
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { initAuth, profileIncomplete } from '$lib/auth.svelte';
	import { page } from '$app/state';
	import FinishProfile from '$lib/components/FinishProfile.svelte';
	import { goto } from '$app/navigation';
	import { initTheme } from '$lib/theme.svelte';
	import { configured, supabase } from '$lib/supabase';
	import Toast from '$lib/components/Toast.svelte';
	import Setup from '$lib/components/Setup.svelte';
	import BadgeUnlock from '$lib/components/BadgeUnlock.svelte';
	import { HACKATHON } from '$lib/hackathon';

	let { children }: { children: Snippet } = $props();

	// "Finish your profile" comes before anything else, except pages someone may need first: the sign-in
	// callback, the privacy notice and code of conduct, and the live screen on a projector.
	const exempt = (path: string) => /^\/(auth\/callback|privacy|code-of-conduct|live\/)/.test(path);
	const finishing = $derived(profileIncomplete() && !exempt(page.url.pathname));

	// Offline support is a bonus: any failure (private mode, blocked by the host,
	// an old browser) is ignored and never shows an error. Skipped in development
	// so a cached shell never hides a fresh change.
	function registerServiceWorker() {
		if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
		try {
			navigator.serviceWorker.register('/service-worker.js').catch(() => {});
		} catch {
			/* ignore */
		}
	}

	// If Supabase can't use the redirect address it was given, it falls back to the Site URL, so a sign-in can
	// land on any page with ?code=. Finish the sign-in here, then take the code out of the address bar.
	// Failures go to /auth/callback, which explains what happened and how to try again.
	// It runs inside initAuth, before auth is ready, so a page's "sign in first" redirect can't jump in first.
	async function exchangeStrayCode() {
		const url = new URL(location.href);
		const code = url.searchParams.get('code');
		if (!configured || !code || url.pathname === '/auth/callback' || !/^[0-9a-f-]{20,}$/i.test(code)) return;
		url.searchParams.delete('code');
		const clean = url.pathname + url.search + url.hash;
		let message = '';
		try {
			const { error } = await supabase.auth.exchangeCodeForSession(code);
			if (error) message = error.message || 'No reason was given.';
		} catch (x) {
			message = x instanceof Error ? x.message : String(x);
		}
		if (message) {
			await goto(`/auth/callback?error_description=${encodeURIComponent(message)}&next=${encodeURIComponent(clean)}`, { replaceState: true });
			return;
		}
		await goto(clean, { replaceState: true, noScroll: true, keepFocus: true });
	}

	onMount(() => {
		initTheme();
		initAuth(exchangeStrayCode);
		registerServiceWorker();
	});
</script>

<svelte:head>
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#0055a3" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content={HACKATHON.name} />
	<meta name="apple-mobile-web-app-status-bar-style" content="default" />
	<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>
{#if configured}
	{#if finishing}<FinishProfile />{:else}{@render children()}{/if}
	<BadgeUnlock />
{:else}
	<Setup />
{/if}
<Toast />
