<script lang="ts">
	import * as api from '$lib/api';
	import { badgeWorkerBase, errText } from '$lib/supabase';
	import type { OpenBadgeCredential } from '$lib/types';
	import { platformName } from '$lib/siteConfig';
	let raw = $state('');
	let loading = $state(false);
	let error = $state('');
	let result = $state<{ valid: boolean; revoked?: boolean; reason?: string; credential?: OpenBadgeCredential } | null>(null);
	async function verify() {
		loading = true; error = ''; result = null;
		try {
			const credential = JSON.parse(raw) as OpenBadgeCredential;
			result = await api.verifyOpenBadge(credential);
		} catch (x) { error = errText(x); }
		finally { loading = false; }
	}
	async function readFile(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		if (file.size > 200_000) { error = 'Choose a credential file smaller than 200 KB.'; return; }
		try { raw = await file.text(); error = ''; result = null; }
		catch (x) { error = errText(x); }
	}
</script>

<svelte:head><title>Verify an Open Badge · {platformName}</title></svelte:head>

<div class="wrap band">
	<div class="card verify-card stack">
		<div><p class="eyebrow">Open Badges 3.0</p><h1 class="h2">Verify a credential</h1><p class="muted" style="margin-top:8px">Check the issuer's Data Integrity signature and current revocation status.</p></div>
		{#if !badgeWorkerBase}<p class="notice">Credential verification will be available after the issuer Worker is deployed.</p>{:else}
			<div class="field"><label for="badge-file">Choose a credential JSON file</label><input id="badge-file" type="file" accept="application/json,.json" onchange={readFile} /></div>
			<div class="field"><label for="badge-json">Or paste the credential JSON</label><textarea id="badge-json" rows="12" class="mono" bind:value={raw} placeholder="Paste the full JSON-LD credential here"></textarea></div>
			<button class="btn pri" disabled={loading || !raw.trim()} onclick={verify}>{loading ? 'Verifying…' : 'Verify credential'}</button>
		{/if}
		{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
		{#if result}<div class="notice {result.valid ? 'ok' : 'bad'}" role="status"><b>{result.valid ? 'Signature verified' : result.revoked ? 'Credential revoked' : 'Not verified'}</b><p>{result.valid ? `${result.credential?.credentialSubject.achievement.name ?? 'Credential'} was issued by ${result.credential?.issuer.name ?? platformName} and is active.` : result.reason}</p></div>{/if}
	</div>
</div>

<style>
	.verify-card { max-width:760px; margin:12px auto; }
	.eyebrow { color:var(--blue); font-weight:600; margin-bottom:6px; }
	.mono { font-family:var(--mono,monospace); font-size:.82rem; }
</style>
