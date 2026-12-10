<script lang="ts">
	// Supabase sends people back here after Microsoft, GitHub, Google or an email link.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { supabase } from '$lib/supabase';
	import { refreshProfile } from '$lib/auth.svelte';
	import { platformName } from '$lib/siteConfig';

	let error = $state('');
	let otherBrowser = $state(false);
	let nextPath = $state('/');

	onMount(async () => {
		const p = page.url.searchParams;
		const n = p.get('next') ?? '/';
		const next = n.startsWith('/') && !n.startsWith('//') ? n : '/';
		nextPath = next;
		const desc = p.get('error_description') ?? new URLSearchParams(location.hash.slice(1)).get('error_description');
		if (desc) { error = desc; return; }
		const code = p.get('code');
		if (code) {
			const { error: err } = await supabase.auth.exchangeCodeForSession(code);
			if (err) {
				otherBrowser = /code verifier|flow state|invalid request|both auth code and code verifier/i.test(err.message);
				error = otherBrowser
					? 'This sign-in link was opened in a different browser or app from the one you requested it in.'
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
		{#if otherBrowser}
			<p class="muted" style="margin-bottom:16px">Your sign-in email also contains a code. Type it here instead and you’ll be signed in on this device.</p>
			<div class="row">
				<a class="btn pri" href="/signin?mode=code&next={encodeURIComponent(nextPath)}">Type the code from the email instead</a>
				<a class="btn" href="/signin?next={encodeURIComponent(nextPath)}">Send a new link</a>
			</div>
		{:else}
			<a class="btn pri" href="/signin?next={encodeURIComponent(nextPath)}">Try again</a>
		{/if}
	{:else}
		<div class="loading"><span class="spinner"></span> Signing you in</div>
	{/if}
</main>
