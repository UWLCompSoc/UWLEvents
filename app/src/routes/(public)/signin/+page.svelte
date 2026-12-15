<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import { enabledProviders, errText, supabase } from '$lib/supabase';
	import type { Provider } from '@supabase/supabase-js';
	import { platformName, authEmailFrom } from '$lib/siteConfig';
	import { onDestroy } from 'svelte';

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
	// Seconds until "Resend link" is offered, so people don't hit the email rate limit.
	let wait = $state(0);
	let timer: ReturnType<typeof setInterval> | undefined;
	function startWait() {
		wait = 60;
		clearInterval(timer);
		timer = setInterval(() => { wait -= 1; if (wait <= 0) clearInterval(timer); }, 1000);
	}
	onDestroy(() => clearInterval(timer));
	const uniAddress = $derived(/@([a-z0-9-]+\.)*uwl\.ac\.uk$/i.test(email.trim()));
	const altProvider = $derived(oauthAlt());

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

	async function magic(e?: SubmitEvent) {
		e?.preventDefault();
		error = '';
		busy = true;
		const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
		busy = false;
		if (err) error = /rate limit/i.test(err.message) ? 'Too many sign-in emails were sent just now. Wait a few minutes, or use another option.' : errText(err);
		else { sent = true; startWait(); }
	}

	// The quickest alternative when an email is slow: Google if it's switched on, then GitHub.
	function oauthAlt() {
		const list = shown ?? [];
		return list.includes('google') ? 'google' : list.includes('github') ? 'github' : '';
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
				<div>{#if codeMode && !email}<b>Type the code from your sign-in email.</b> Enter the address it was sent to and the code in the email.{:else}<b>Check your inbox.</b> We’ve sent an email to {email} from <span class="from">{authEmailFrom}</span>. Open the link in it, or type the 6-digit code from it below. It usually arrives within a minute.
					<p class="tips">Not in your inbox? Check <b>Junk</b>. The 6-digit code works on any device, so you can read the email on your phone and type the code here.</p>{/if}</div>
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
			{#if email && !codeMode}
				<div class="help small">
					<p><b>Not there?</b> Look in Junk{#if uniAddress}, and in Quarantine: University mailboxes sometimes hold these emails there. Release it or mark it as not junk{/if}. Searching your mail for “{platformName}” can help.</p>
					<div class="again">
						{#if wait > 0}
							<span class="muted" aria-live="off">You can resend the link in {wait} s</span>
						{:else}
							<button class="linkbtn" type="button" disabled={busy} onclick={() => magic()}>Resend link</button>
						{/if}
						{#if altProvider}<button class="linkbtn" type="button" disabled={busy} onclick={() => withProvider(altProvider)}>Sign in with {LABEL[altProvider]} instead</button>{/if}
					</div>
				</div>
			{/if}
			<button class="btn" type="button" onclick={() => { sent = false; code = ''; }}>Use a different email</button>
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
					<p class="small muted">We’ll email you a link and a 6-digit code from {authEmailFrom}. Open the link in this browser, or type the code here. Either signs you in, and no password is needed. If it doesn’t arrive, check Junk.</p>
				</form>
			{/if}
			{#if providers.includes('azure')}<p class="small muted">UWL students and staff can sign in with their University Microsoft account.</p>{/if}
		{/if}
		<p class="small muted">By signing in you agree to how we use your details, as set out in our <a href="/privacy">privacy notice</a>.</p>
	</div>
</div>

<style>
	.tips { margin: 8px 0 0; }
	.box { max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; padding: 32px; }
	.from { overflow-wrap: anywhere; }
	.help { display: flex; flex-direction: column; gap: 8px; color: var(--mute); }
	.help p { margin: 0; }
	.again { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; }
	@media (max-width: 400px) { .box { padding: 24px 18px; } }
	.or { display: flex; align-items: center; gap: 12px; color: var(--mute); font-size: 14px; }
	.or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--line); }
</style>
