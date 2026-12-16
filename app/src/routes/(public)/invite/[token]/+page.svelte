<script lang="ts">
	// The one-click link in a judge or lecturer invitation: sign in (if needed), accept, then go to Studio.
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth, refreshProfile } from '$lib/auth.svelte';
	import { errText } from '$lib/supabase';
	import { platformName } from '$lib/siteConfig';

	let error = $state('');
	let started = false;

	$effect(() => {
		if (!auth.ready || started) return;
		const token = page.params.token!;
		if (!auth.user) { goto(`/signin?next=${encodeURIComponent(`/invite/${token}`)}`, { replaceState: true }); return; }
		started = true;
		(async () => {
			try {
				if (!/^[0-9a-f-]{36}$/i.test(token)) throw new Error('This invitation link isn’t valid. Ask the organiser to send a new one.');
				const r = await api.acceptMemberInvite(token);
				await refreshProfile();
				goto(r.role === 'judge' ? `/studio/judging/${r.event_id}` : `/studio/events/${r.event_id}`, { replaceState: true });
			} catch (x) { error = errText(x); }
		})();
	});
</script>

<svelte:head><title>Invitation · {platformName}</title></svelte:head>

<div class="wrap band" style="max-width:640px">
	{#if error}
		<h1 class="h2">We couldn’t accept this invitation</h1>
		<p class="notice bad" role="alert" style="margin-top:16px">{error}</p>
		<p style="margin-top:20px"><a class="btn" href="/">Back to {platformName}</a></p>
	{:else}
		<div class="loading" role="status"><span class="spinner"></span> Accepting your invitation</div>
	{/if}
</div>
