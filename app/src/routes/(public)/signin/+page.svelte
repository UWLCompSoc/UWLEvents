<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import { enabledProviders, errText, supabase } from '$lib/supabase';
	import type { Provider } from '@supabase/supabase-js';
	import { platformName } from '$lib/siteConfig';

	const next = (() => {
		const n = page.url.searchParams.get('next') ?? '/';
		return n.startsWith('/') && !n.startsWith('//') ? n : '/';
	})();
	const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

	// ?mode=code comes from a sign-in link opened in a different browser: go straight to typing the code.
	const codeMode = page.url.searchParams.get('mode') === 'code';
	let email = $state('');
	let sent = $state(codeMode);
	let code = $state('');
	let busy = $state(false);
	let error = $state('');

	$effect(() => { if (auth.ready && auth.user) goto(next, { replaceState: true }); });

	const LABEL: Record<string, string> = { azure: 'University account (Microsoft)', github: 'GitHub', google: 'Google' };
	// Only show sign-in methods that are actually switched on in Supabase.
	let shown = $state<string[] | null>(null);
	enabledProviders().then((p) => (shown = p));
	const providers = $derived(shown ?? []);
	const oauth = $derived(providers.filter((p) => p in LABEL).sort((a, b) => (a === 'azure' ? -1 : b === 'azure' ? 1 : 0)));

	async function withProvider(p: string) {
		error = '';
		busy = true;
		const { error: err } = await supabase.auth.signInWithOAuth({
			provider: p as Provider,
			options: { redirectTo, scopes: p === 'azure' ? 'openid email profile' : undefined }
		});
		if (err) { error = errText(err); busy = false; }
	}

	// Email scanners (for example in Outlook) can open a sign-in link before the person does,
	// which uses it up. Typing the code from the same email avoids that.
	async function verifyCode(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		busy = true;
		const { error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s/g, ''), type: 'email' });
		busy = false;
		if (err) error = /expired|invalid/i.test(err.message) ? 'That code is wrong or has expired. Check the latest email, or send a new one.' : errText(err);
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
				<div>{#if codeMode && !email}<b>Type the code from your sign-in email.</b> Enter the address it was sent to and the code in the email.{:else}<b>Check your inbox.</b> We’ve sent an email to {email}. Open the link in it, or type the code from it below. Check your junk folder if it doesn’t arrive within a few minutes.{/if}</div>
			</div>
			<form class="stack" onsubmit={verifyCode}>
				{#if codeMode}
					<div class="field">
						<label for="code-email">Email address</label>
						<input id="code-email" type="email" autocomplete="email" required bind:value={email} />
					</div>
				{/if}
				<div class="field">
					<label for="code">Code from the email</label>
					<input id="code" class="mono" inputmode="numeric" autocomplete="one-time-code" minlength="6" maxlength="10" required bind:value={code} />
				</div>
				<button class="btn pri block" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
			</form>
			<button class="btn" type="button" onclick={() => { sent = false; code = ''; }}>Use a different email or send a new one</button>
		{:else if shown === null}
			<div class="loading"><span class="spinner"></span> Loading sign-in options</div>
		{:else if !providers.length}
			<p class="notice bad" role="alert">Sign-in isn’t available right now. Please try again later.</p>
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
			{#if providers.includes('azure')}<p class="small muted">UWL students and staff can sign in with their University Microsoft account.</p>{/if}
		{/if}
		<p class="small muted">By signing in you agree to how we use your details, as set out in our <a href="/privacy">privacy notice</a>.</p>
	</div>
</div>

<style>
	.box { max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; padding: 32px; }
	.or { display: flex; align-items: center; gap: 12px; color: var(--mute); font-size: 14px; }
	.or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--line); }
</style>
