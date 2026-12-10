<script lang="ts">
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { download, fDate } from '$lib/format';
	import type { OpenBadgeCredential } from '$lib/types';
	import { platformName } from '$lib/siteConfig';
	let credential = $state<OpenBadgeCredential | null>(null);
	let verified = $state(false);
	let loading = $state(true);
	let error = $state('');
	$effect(() => {
		const id = page.params.id;
		loading = true; error = ''; credential = null; verified = false;
		if (!id) { error = 'This credential could not be found.'; loading = false; return; }
		void (async () => {
			try {
				const item = await api.publicOpenBadge(id);
				if (!item) { error = 'This credential could not be found.'; return; }
				credential = item;
				const result = await api.verifyOpenBadge(item);
				if (!result.valid) { error = result.reason ?? 'The credential could not be verified.'; return; }
				credential = result.credential ?? item; verified = true;
			} catch (x) { error = errText(x); }
			finally { loading = false; }
		})();
	});
	function saveFile() {
		if (credential) download('uwl-events-open-badge.json', JSON.stringify(credential,null,2), 'application/ld+json');
	}
	function linkedIn() {
		if (!credential) return;
		const date = new Date(credential.validFrom);
		const params = new URLSearchParams({
			startTask:'CERTIFICATION_NAME', name:credential.credentialSubject.achievement.name,
			organizationName:credential.issuer.name, issueYear:String(date.getFullYear()), issueMonth:String(date.getMonth()+1),
			certId:credential.id.split('/').pop() ?? '', certUrl:location.href
		});
		window.open(`https://www.linkedin.com/profile/add?${params}`, '_blank', 'noopener,noreferrer');
	}
</script>

<svelte:head><title>{credential ? `${credential.credentialSubject.achievement.name} · ${platformName}` : `Open Badge · ${platformName}`}</title><meta name="robots" content="noindex,nofollow" /></svelte:head>

<div class="wrap band">
	{#if loading}<div class="loading"><span class="spinner"></span> Checking the issuer and signature</div>
	{:else if error}<div class="card"><span class="tag bad">Not verified</span><h1 class="h2" style="margin-top:12px">Credential unavailable</h1><p class="muted" style="margin-top:8px">{error}</p><a href="/badges/verify" class="btn sm" style="margin-top:16px">Check another badge</a></div>
	{:else if credential}
		<div class="badge-card card">
			<span class="tag ok">Signature verified</span>
			<p class="eyebrow">Open Badges 3.0 · {credential.issuer.name}</p>
			<h1 class="h1">{credential.credentialSubject.achievement.name}</h1>
			<p class="lead">Awarded to {credential.credentialSubject.name}</p>
			<p>{credential.credentialSubject.achievement.description}</p>
			<dl><div><dt>Issuer</dt><dd>{credential.issuer.name}</dd></div><div><dt>Issued</dt><dd>{fDate(credential.validFrom)}</dd></div><div><dt>Credential ID</dt><dd class="mono">{credential.id.split('/').pop()}</dd></div></dl>
			<div class="row"><button class="btn pri" onclick={saveFile}>Download credential JSON</button><button class="btn" onclick={linkedIn}>Add to LinkedIn profile</button><a class="btn ghost" href="/badges/verify">Verify a file</a></div>
		</div>
	{/if}
</div>

<style>
	.badge-card { max-width:780px; margin:20px auto; display:grid; gap:12px; }
	.eyebrow { color:var(--link); font-weight:600; margin-top:10px; }
	.badge-card h1 { margin:0; }
	dl { margin:8px 0; border-top:1px solid var(--line); }
	dl div { display:flex; justify-content:space-between; gap:18px; border-bottom:1px solid var(--line); padding:10px 0; }
	dt { color:var(--mute); }
	dd { margin:0; text-align:right; }
	.mono { overflow-wrap:anywhere; font-size:.85rem; }
	@media(max-width:620px) { .badge-card .row { align-items:stretch; flex-direction:column; } }
</style>
