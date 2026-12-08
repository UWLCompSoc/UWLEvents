<script lang="ts">
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Announcement, Audience, UwlEvent, EventEmailUsage } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	const AUD: Record<Audience, string> = { everyone: 'Everyone (public on the event page)', confirmed: 'Confirmed guests only', waitlist: 'People on the waitlist' };

	let list = $state<Announcement[]>([]);
	let body = $state('');
	let audience = $state<Audience>('confirmed');
	let busy = $state(false);
	let mailUsage = $state<EventEmailUsage | null>(null);

	const load = () => {
		api.announcements(e.id).then((a) => (list = a)).catch((x) => toast(errText(x), true));
		api.eventEmailUsage(e.id).then((usage) => (mailUsage = usage)).catch(() => (mailUsage = null));
	};
	$effect(() => { load(); });

	async function post(ev: SubmitEvent) {
		ev.preventDefault();
		if (!auth.user || !body.trim()) return;
		busy = true;
		try {
			await api.postAnnouncement(e.id, body.trim(), audience, auth.user.id);
			body = '';
			await load();
			toast('Posted');
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	async function remove(a: Announcement) {
		if (!confirm('Delete this update?')) return;
		try {
			await api.deleteAnnouncement(a.id);
			list = list.filter((x) => x.id !== a.id);
		} catch (x) { toast(errText(x), true); }
	}
</script>

<div class="dash">
	<form class="card c6 stack" onsubmit={post}>
		<h2 class="h3">Post an update</h2>
		<div class="field">
			<label for="ab">Message</label>
			<textarea id="ab" rows="5" maxlength="2000" required bind:value={body} placeholder="Doors open at 9:30. Bring your student card."></textarea>
		</div>
		<div class="field">
			<label for="aa">Who sees it</label>
			<select id="aa" bind:value={audience}>{#each Object.entries(AUD) as [k, v]}<option value={k}>{v}</option>{/each}</select>
		</div>
		<p class="hint">Updates appear on the event page and in My tickets. Email goes only to attendees who opted in; registration status messages are sent separately.</p>
		<div><button class="btn pri" type="submit" disabled={busy || !body.trim()}>{busy ? 'Posting…' : 'Post update'}</button></div>
	</form>
	<div class="card c6">
		<h2 class="h3" style="margin-bottom:12px">Sent</h2>
		{#if mailUsage}<p class="hint" aria-live="polite">Email delivery: {mailUsage.sent_today} sent today · {mailUsage.queued} queued · {mailUsage.failed} failed</p>{/if}
		{#if list.length}
			<ul class="list">
				{#each list as a (a.id)}
					<li>
						<p>{a.body}</p>
						<div class="row small"><span class="note grow">{ago(a.created_at)} · {AUD[a.audience].split(' (')[0]}</span><button class="btn xs ghost" type="button" onclick={() => remove(a)}>Delete</button></div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">No updates yet.</p>
		{/if}
	</div>
</div>

<style>
	.list p { white-space: pre-line; }
</style>
