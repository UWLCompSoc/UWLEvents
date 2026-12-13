<script lang="ts">
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Announcement, Audience, UwlEvent, EventEmailUsage, EmailQuota } from '$lib/types';
	import { emailDailyLimit } from '$lib/siteConfig';

	let { e }: { e: UwlEvent } = $props();
	const AUD: Record<Audience, string> = { everyone: 'Everyone (public on the event page)', confirmed: 'Confirmed guests only', waitlist: 'People on the waitlist' };

	let list = $state<Announcement[]>([]);
	let body = $state('');
	let audience = $state<Audience>('confirmed');
	let busy = $state(false);
	let mailUsage = $state<EventEmailUsage | null>(null);
	let quota = $state<EmailQuota | null>(null);

	// The daily cap is shared by every event on the platform.
	const used = $derived(quota ? quota.sent_today + quota.queued : 0);
	const recipients = $derived(quota ? (audience === 'confirmed' ? quota.to_confirmed : audience === 'waitlist' ? quota.to_waitlist : quota.to_everyone) : 0);
	const left = $derived(Math.max(0, emailDailyLimit - used));
	const overflow = $derived(Math.max(0, recipients - left));
	const pct = (n: number) => Math.min(100, Math.round((n / emailDailyLimit) * 100));

	const load = () => {
		api.announcements(e.id).then((a) => (list = a)).catch((x) => toast(errText(x), true));
		api.eventEmailUsage(e.id).then((usage) => (mailUsage = usage)).catch(() => (mailUsage = null));
		api.emailQuotaToday(e.id).then((q) => (quota = q)).catch(() => (quota = null));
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
		{#if quota}
			<div class="quota" aria-live="polite">
				<div class="q-h"><b class="small">Today’s email allowance</b><span class="note">{used} of {emailDailyLimit} used</span></div>
				<div class="meter" role="img" aria-label="{used} of {emailDailyLimit} emails used today{recipients ? `, this update adds ${recipients}` : ''}">
					<i class="u" style="width:{pct(used)}%"></i><i class="n" class:over={overflow > 0} style="width:{Math.min(pct(recipients), 100 - pct(used))}%"></i>
				</div>
				<p class="note">
					{#if !recipients}This update won’t send any email: nobody in this audience has opted in.
					{:else if overflow}This update emails {recipients} {recipients === 1 ? 'person' : 'people'}. {overflow} will wait until tomorrow, because today’s allowance is shared by every event.
					{:else}This update emails {recipients} {recipients === 1 ? 'person' : 'people'}. {left - recipients} left today after that.{/if}
				</p>
			</div>
		{/if}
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
	.quota { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: var(--r-sm); background: var(--surf); }
	.q-h { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
	.meter { display: flex; height: 8px; border-radius: 99px; background: var(--line); overflow: hidden; }
	.meter i { display: block; height: 100%; }
	.meter .u { background: var(--blue); }
	.meter .n { background: color-mix(in srgb, var(--blue) 40%, transparent); }
	.meter .n.over { background: var(--warn); }
</style>
