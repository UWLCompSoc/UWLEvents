<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { badgeWorkerBase, errText } from '$lib/supabase';
	import { download } from '$lib/format';
	import { toast } from '$lib/toast.svelte';
	import { platformName } from '$lib/siteConfig';
	import type { OpenBadgeRow, PassportEvent } from '$lib/types';
	let { events }: { events: PassportEvent[] } = $props();
	let badges = $state<OpenBadgeRow[]>([]);
	let loading = $state(true);
	let busy = $state('');
	let error = $state('');
	onMount(() => { api.myOpenBadges().then((rows) => badges = rows).catch((x) => error = errText(x)).finally(() => loading = false); });

	async function issue(event: PassportEvent) {
		busy = event.event_id; error = '';
		try {
			const result = await api.issueAttendanceBadge(event.event_id);
			badges = await api.myOpenBadges();
			const name = event.event_title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') || 'community-event';
			download(`${name}-attendance-badge.json`, JSON.stringify(result.credential,null,2), 'application/ld+json');
			toast(result.existing ? 'Downloaded your attendance badge' : 'Open Badge issued and downloaded');
		} catch (x) { error = errText(x); }
		finally { busy = ''; }
	}
	async function revoke(badge: OpenBadgeRow) {
		if (!confirm(`Revoke this badge? Verifiers using the ${platformName} link will no longer accept it.`)) return;
		busy = badge.event_id;
		try { await api.revokeMyOpenBadge(badge.id); badges = await api.myOpenBadges(); toast('Badge revoked'); }
		catch (x) { error = errText(x); }
		finally { busy = ''; }
	}
	function addToLinkedIn(badge: OpenBadgeRow) {
		const url = `${location.origin}/badges/credential/${badge.id}`;
		const date = new Date(badge.issued_at);
		const params = new URLSearchParams({
			startTask: 'CERTIFICATION_NAME',
			name: `${platformName} attendance · ${badge.event_title}`,
			organizationName: platformName,
			issueYear: String(date.getFullYear()),
			issueMonth: String(date.getMonth()+1),
			certId: badge.id,
			certUrl: url
		});
		window.open(`https://www.linkedin.com/profile/add?${params}`, '_blank', 'noopener,noreferrer');
	}
</script>

<section class="card stack">
	<div><h2 class="h3">Open Badges</h2><p class="muted small">Download a signed Open Badges 3.0 record for each event you attended. These badges confirm attendance; they do not certify skill mastery. A credential includes your name and event title; its verification link is public to anyone you share it with. You can revoke it here.</p></div>
	{#if !badgeWorkerBase}<p class="notice">Badge issuing will be available after the Open Badges Worker is deployed.</p>
	{:else if loading}<p class="muted">Loading your badges…</p>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if events.length}
		<ul class="items">{#each events as event (event.event_id)}
			{@const badge = badges.find((row) => row.event_id === event.event_id)}
			<li class="row">
				<div class="grow"><b>{event.event_title}</b><small>{badge ? `Issued ${new Date(badge.issued_at).toLocaleDateString('en-GB')}` : 'Attendance checked in'}</small></div>
				{#if badge?.revoked_at}<span class="tag bad">Revoked</span>
				{:else if badge}<div class="row actions"><a class="btn xs ghost" href="/badges/credential/{badge.id}" target="_blank" rel="noopener">Verify</a><button class="btn xs" type="button" onclick={() => addToLinkedIn(badge)}>Add to LinkedIn</button><button class="btn xs ghost" type="button" disabled={!!busy} onclick={() => revoke(badge)}>Revoke</button></div>
				{:else}<button class="btn xs" type="button" disabled={!!busy} onclick={() => issue(event)}>{busy === event.event_id ? 'Issuing…' : 'Issue and download'}</button>{/if}
			</li>
		{/each}</ul>
	{:else}<p class="muted">Check in at a published event to earn an attendance badge.</p>{/if}
</section>

<style>
	.items { list-style:none; padding:0; margin:0; }
	.items li { border-top:1px solid var(--line); padding:12px 0; flex-wrap:wrap; }
	.items small { display:block; color:var(--mute); margin-top:3px; }
	.actions { flex-wrap:wrap; }
</style>
