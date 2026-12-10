<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth, canPublishFor, isAdmin } from '$lib/auth.svelte';
	import { STATUS } from '$lib/eventTypes';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventStatus, UwlEvent } from '$lib/types';
	import { isUniversityMode } from '$lib/siteConfig';

	let { e, onchange }: { e: UwlEvent; onchange: (ev: UwlEvent) => void } = $props();
	let busy = $state(false);

	const staff = $derived(canPublishFor(e.host_id));
	const canDelete = $derived(isAdmin() || (e.created_by === auth.user?.id && (e.status === 'draft' || e.status === 'pending_review')));
	const link = $derived(`${location.origin}/events/${e.slug}`);

	async function set(status: EventStatus, msg: string, ask?: string) {
		if (ask && !confirm(ask)) return;
		busy = true;
		try {
			onchange(await api.updateEvent(e.id, { status }));
			toast(msg);
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	async function toggle(field: 'requires_approval' | 'auto_approve_uwl', v: boolean) {
		try { onchange(await api.updateEvent(e.id, { [field]: v })); } catch (x) { toast(errText(x), true); }
	}

	async function remove() {
		if (!confirm(`Delete “${e.title}” for good? Registrations and settings are deleted too. This can’t be undone.`)) return;
		busy = true;
		try {
			if (e.banner_path) await api.removeMedia(e.banner_path);
			if (e.logo_path) await api.removeMedia(e.logo_path);
			await api.deleteEvent(e.id);
			toast('Event deleted');
			goto('/studio/events');
		} catch (x) {
			toast(errText(x), true);
			busy = false;
		}
	}

	async function copy() {
		await navigator.clipboard.writeText(link);
		toast('Link copied');
	}
</script>

<div class="stack wide">
	<section class="card stack">
		<div class="row"><h2 class="h3 grow">Status</h2><span class="status {e.status}">{STATUS[e.status]}</span></div>

		{#if e.review_note && e.status === 'draft'}
			<div class="notice warn"><div><b>The events team asked for changes:</b><br />{e.review_note}</div></div>
		{/if}

		{#if e.status === 'draft'}
			<p class="muted">Only organisers can see this event. {staff ? 'Publish it when you’re ready for people to register.' : 'When it’s ready, send it to the events team. They’ll publish it or suggest changes.'}</p>
			<div class="row">
				{#if staff}<button class="btn pri" type="button" disabled={busy} onclick={() => set('published', 'Published. Students can register now.')}>Publish</button>
				{:else}<button class="btn pri" type="button" disabled={busy} onclick={() => set('pending_review', 'Sent for approval')}>Submit for approval</button>{/if}
			</div>
		{:else if e.status === 'pending_review'}
			<p class="muted">The events team is reviewing this event. You can keep editing it in the meantime.</p>
			<div class="row">
				{#if isAdmin()}<button class="btn pri" type="button" disabled={busy} onclick={() => set('published', 'Approved and published')}>Approve and publish</button>{/if}
				<button class="btn" type="button" disabled={busy} onclick={() => set('draft', 'Moved back to drafts')}>Withdraw to draft</button>
			</div>
		{:else if e.status === 'published'}
			<p class="muted">Anyone can find this event and register.</p>
			<div class="link"><input readonly value={link} aria-label="Public link" onfocus={(ev) => ev.currentTarget.select()} /><button class="btn" type="button" onclick={copy}>Copy link</button><a class="btn" href="/events/{e.slug}" target="_blank" rel="noopener">Open</a></div>
			<div class="row">
				<button class="btn" type="button" disabled={busy} onclick={() => set('draft', 'Unpublished', 'Unpublish this event? It disappears from the site, but registrations are kept.')}>Unpublish</button>
				<button class="btn danger" type="button" disabled={busy} onclick={() => set('cancelled', 'Event cancelled', 'Cancel this event? It stays visible as cancelled so guests know. Post an update to tell them why.')}>Cancel the event</button>
			</div>
		{:else}
			<p class="muted">This event is cancelled. Registrations are kept.</p>
			<div class="row"><button class="btn" type="button" disabled={busy} onclick={() => set('draft', 'Restored as a draft')}>Restore as a draft</button></div>
		{/if}
	</section>

	<section class="card">
		<h2 class="h3">Registration</h2>
		<label class="switch"><span><b>Confirm each place myself</b><small>People request a place and you confirm them in Registrations.</small></span>
			<input class="toggle" type="checkbox" checked={e.requires_approval} onchange={(ev) => toggle('requires_approval', ev.currentTarget.checked)} /></label>
		{#if e.requires_approval && isUniversityMode}
			<label class="switch"><span><b>Confirm university students straight away</b><small>Other guests wait for you.</small></span>
				<input class="toggle" type="checkbox" checked={e.auto_approve_uwl} onchange={(ev) => toggle('auto_approve_uwl', ev.currentTarget.checked)} /></label>
		{/if}
	</section>

	{#if canDelete}
		<section class="card stack danger-zone">
			<h2 class="h3">Delete event</h2>
			<p class="muted small">Deletes the event, its registrations, checkpoints, criteria and updates.{#if !isAdmin()} Only drafts can be deleted. Published events can be cancelled instead.{/if}</p>
			<div><button class="btn danger" type="button" disabled={busy} onclick={remove}>Delete event</button></div>
		</section>
	{/if}
</div>

<style>
	.wide { max-width: 760px; }
	.link { display: flex; flex-wrap: wrap; gap: 8px; }
	.link input { flex: 1 1 14em; min-width: 0; }
	.switch span { display: flex; flex-direction: column; }
	.switch small { color: var(--mute); }
	.danger-zone { border-color: color-mix(in srgb, var(--bad) 35%, var(--line)); }
</style>
