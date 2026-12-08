<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { ManagedOpenBadge, UwlEvent } from '$lib/types';
	import { platformName } from '$lib/siteConfig';
	let { e }: { e: UwlEvent } = $props();
	let badges = $state<ManagedOpenBadge[]>([]);
	let loading = $state(true);
	let error = $state('');
	let busy = $state('');
	async function refresh() {
		try { badges = await api.eventBadgesManage(e.id); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	}
	onMount(() => { void refresh(); });
	async function revoke(badge: ManagedOpenBadge) {
		if (!confirm(`Revoke ${badge.recipient_name}’s attendance badge for this event?`)) return;
		busy = badge.id; error = '';
		try { await api.revokeEventBadge(badge.id); await refresh(); toast('Credential revoked'); }
		catch (x) { error = errText(x); }
		finally { busy = ''; }
	}
</script>

<section class="card stack">
	<div><h2 class="h3">Attendance credentials</h2><p class="muted small">Credentials are issued after check-in and the event ends. Revocation is checked by the {platformName} verifier.</p></div>
	{#if loading}<p class="muted">Loading credentials…</p>
	{:else if badges.length}<ul class="list">{#each badges as badge (badge.id)}<li class="row"><div class="grow"><b>{badge.recipient_name}</b><small class="muted">Issued {new Date(badge.issued_at).toLocaleDateString('en-GB')}</small></div>{#if badge.revoked_at}<span class="tag bad">Revoked</span>{:else}<span class="tag ok">Active</span><button class="btn xs ghost" disabled={busy === badge.id} onclick={() => revoke(badge)}>Revoke</button>{/if}</li>{/each}</ul>
	{:else}<p class="muted">No attendance credentials have been issued yet.</p>{/if}
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
</section>

<style>
	li { flex-wrap:wrap; }
	li small { display:block; margin-top:3px; }
</style>
