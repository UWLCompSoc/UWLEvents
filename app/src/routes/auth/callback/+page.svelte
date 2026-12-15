<script lang="ts">
	// Supabase sends people back here after Microsoft, GitHub, Google or an email link.
	// The root layout also sends people here when a stray ?code= on another page fails to exchange.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { supabase } from '$lib/supabase';
	import { refreshProfile } from '$lib/auth.svelte';
	import { platformName } from '$lib/siteConfig';

	let error = $state('');
	let detail = $state('');
	let nextPath = $state('/');

	// Supabase's messages when the link was opened somewhere other than where sign-in started.
	const OTHER_BROWSER = /code verifier|flow state|invalid request|both auth code and code verifier|pkce/i;

	function fail(message: string) {
		detail = message || 'No reason was given.';
		error = OTHER_BROWSER.test(detail)
			? 'This sign-in link was opened in a different browser or app from the one you started in.'
			: /expired|invalid|already been used|not found/i.test(detail)
				? 'This sign-in link has expired or has already been used.'
				: 'We couldn’t finish signing you in.';
	}

	onMount(async () => {
		const p = page.url.searchParams;
		const n = p.get('next') ?? '/';
		const next = n.startsWith('/') && !n.startsWith('//') ? n : '/';
		nextPath = next;
		const hash = new URLSearchParams(location.hash.slice(1));
		const desc = p.get('error_description') ?? hash.get('error_description') ?? p.get('error') ?? hash.get('error');
		if (desc) return fail(desc);
		const code = p.get('code');
		if (code) {
			try {
				const { error: err } = await supabase.auth.exchangeCodeForSession(code);
				if (err) return fail(err.message);
			} catch (x) {
				return fail(x instanceof Error ? x.message : String(x));
			}
			await refreshProfile();
		}
		goto(next, { replaceState: true });
	});
</script>

<svelte:head><title>Signing in · {platformName}</title></svelte:head>

<main id="main" class="wrap band" style="max-width:560px">
	{#if error}
		<h1 class="h2">Sign-in didn’t work</h1>
		<div class="notice bad" role="alert" style="margin-top:16px">
			<div>
				<p style="margin:0"><b>{error}</b></p>
				<p class="small" style="margin:6px 0 0">The error was: <span class="why">{detail}</span></p>
			</div>
		</div>
		<p style="margin-bottom:20px">Open the link in the same browser you started in, or type the 6-digit code from the email instead. The code works on any device.</p>
		<div class="row">
			<a class="btn pri" href="/signin?next={encodeURIComponent(nextPath)}">Try again</a>
			<a class="btn" href="/signin?mode=code&next={encodeURIComponent(nextPath)}">Type the 6-digit code</a>
		</div>
	{:else}
		<div class="loading" role="status"><span class="spinner"></span> Signing you in</div>
	{/if}
</main>

<style>
	.why { overflow-wrap: anywhere; }
</style>
