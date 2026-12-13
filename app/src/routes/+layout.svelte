<script lang="ts">
	import '@fontsource-variable/instrument-sans/standard.css';
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { initAuth } from '$lib/auth.svelte';
	import { initTheme } from '$lib/theme.svelte';
	import { configured } from '$lib/supabase';
	import Toast from '$lib/components/Toast.svelte';
	import Setup from '$lib/components/Setup.svelte';
	import BadgeUnlock from '$lib/components/BadgeUnlock.svelte';
	import { brandLogoUrl, isUniversityMode } from '$lib/siteConfig';

	let { children }: { children: Snippet } = $props();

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

	onMount(() => {
		initTheme();
		initAuth();
		registerServiceWorker();
	});
</script>

<svelte:head>
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#0055a3" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Events" />
	<meta name="apple-mobile-web-app-status-bar-style" content="default" />
	<link rel="icon" href={brandLogoUrl || (isUniversityMode ? '/brand/uwl-mark.svg' : '/favicon.svg')} type="image/svg+xml" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>
{#if configured}
	{@render children()}
	<BadgeUnlock />
{:else}
	<Setup />
{/if}
<Toast />
