<script lang="ts">
	// Supabase sends people back here after Microsoft, GitHub, Google or an email link.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { supabase } from '$lib/supabase';
	import { refreshProfile } from '$lib/auth.svelte';
	import { platformName } from '$lib/siteConfig';

	let error = $state('');

	onMount(async () => {
		const p = page.url.searchParams;
		const n = p.get('next') ?? '/';
		const next = n.startsWith('/') && !n.startsWith('//') ? n : '/';
		const desc = p.get('error_description') ?? new URLSearchParams(location.hash.slice(1)).get('error_description');
		if (desc) { error = desc; return; }
		const code = p.get('code');
		if (code) {
			const { error: err } = await supabase.auth.exchangeCodeForSession(code);
			if (err) {
				error = /code verifier|flow state/i.test(err.message)
					? 'Open the sign-in link in the same browser you requested it from.'
					: err.message;
				return;
			}
			await refreshProfile();
		}
		goto(next, { replaceState: true });
	});
</script>

<svelte:head><title>Signing in · {platformName}</title></svelte:head>

<main id="main" class="wrap band" style="max-width:520px">
	{#if error}
		<h1 class="h2">Sign-in didn’t work</h1>
		<p class="notice bad" role="alert" style="margin-top:16px">{error}</p>
		<a class="btn pri" href="/signin">Try again</a>
	{:else}
		<div class="loading"><span class="spinner"></span> Signing you in</div>
	{/if}
</main>
