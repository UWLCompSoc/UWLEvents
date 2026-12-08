<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import { errText, providers, supabase } from '$lib/supabase';
	import type { Provider } from '@supabase/supabase-js';
	import { platformName, isUniversityMode } from '$lib/siteConfig';

	const next = (() => {
		const n = page.url.searchParams.get('next') ?? '/';
		return n.startsWith('/') && !n.startsWith('//') ? n : '/';
	})();
	const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

	let email = $state('');
	let sent = $state(false);
	let busy = $state(false);
	let error = $state('');

	$effect(() => { if (auth.ready && auth.user) goto(next, { replaceState: true }); });

	const LABEL: Record<string, string> = { azure: 'University account (Microsoft)', github: 'GitHub', google: 'Google' };
	const oauth = providers.filter((p) => p in LABEL && (p !== 'azure' || isUniversityMode)).sort((a, b) => (a === 'azure' ? -1 : b === 'azure' ? 1 : 0));

	async function withProvider(p: string) {
		error = '';
		busy = true;
		const { error: err } = await supabase.auth.signInWithOAuth({
			provider: p as Provider,
			options: { redirectTo, scopes: p === 'azure' ? 'openid email profile' : undefined }
		});
		if (err) { error = errText(err); busy = false; }
	}

	async function magic(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		busy = true;
		const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
		busy = false;
		if (err) error = /rate limit/i.test(err.message) ? 'Too many sign-in emails were sent just now. Wait a few minutes, or use another option.' : errText(err);
		else sent = true;
	}
</script>

<svelte:head><title>Sign in · {platformName}</title></svelte:head>

<div class="wrap band">
	<div class="box card">
		<h1 class="h2">Sign in</h1>
		<p class="muted">Get free tickets, keep track of what you’ve booked, and build your skills record.</p>

		{#if error}<p class="notice bad" role="alert">{error}</p>{/if}

		{#if sent}
			<div class="notice ok" role="status">
				<div><b>Check your inbox.</b> We’ve sent a sign-in link to {email}. It works once and expires after an hour. Check your junk folder if it doesn’t arrive.</div>
			</div>
			<button class="btn" type="button" onclick={() => (sent = false)}>Use a different email</button>
		{:else}
			<div class="stack">
				{#each oauth as p}
					<button class="btn block {p === 'azure' ? 'pri' : ''}" type="button" disabled={busy} onclick={() => withProvider(p)}>Continue with {LABEL[p]}</button>
				{/each}
			</div>
			{#if providers.includes('email')}
				{#if oauth.length}<div class="or"><span>or</span></div>{/if}
				<form class="stack" onsubmit={magic}>
					<div class="field">
						<label for="email">Email address</label>
						<input id="email" type="email" required autocomplete="email" placeholder="you@example.com" bind:value={email} />
					</div>
					<button class="btn block" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
				</form>
			{/if}
			{#if isUniversityMode}<p class="small muted">University students and staff can use their approved university account.</p>{/if}
		{/if}
	</div>
</div>

<style>
	.box { max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; padding: 32px; }
	.or { display: flex; align-items: center; gap: 12px; color: var(--mute); font-size: 14px; }
	.or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--line); }
</style>
