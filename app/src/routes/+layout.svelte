<script lang="ts">
	import '@fontsource-variable/instrument-sans/standard.css';
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { initAuth } from '$lib/auth.svelte';
	import { initTheme } from '$lib/theme.svelte';
	import { configured } from '$lib/supabase';
	import Toast from '$lib/components/Toast.svelte';
	import Setup from '$lib/components/Setup.svelte';
	import { brandLogoUrl, isUniversityMode } from '$lib/siteConfig';

	let { children }: { children: Snippet } = $props();
	onMount(() => {
		initTheme();
		initAuth();
		if ('serviceWorker' in navigator) {
			navigator.serviceWorker.register('/service-worker.js').catch(() => {
				// The app remains usable when a browser or static host blocks service workers.
			});
		}
	});
</script>

<svelte:head>
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#0055a3" />
	<link rel="icon" href={brandLogoUrl || (isUniversityMode ? '/brand/uwl-mark.svg' : '/favicon.svg')} type="image/svg+xml" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>
{#if configured}
	{@render children()}
{:else}
	<Setup />
{/if}
<Toast />
