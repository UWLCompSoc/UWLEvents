<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { ManagedFeedback, UwlEvent } from '$lib/types';
	let { e }: { e: UwlEvent } = $props();
	let body = $state('');
	let published = $state(false);
	let responses = $state<ManagedFeedback[]>([]);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	const ended = $derived(Date.parse(e.ends_at) < Date.now());
	const average = $derived(responses.length ? (responses.reduce((sum, row) => sum + row.rating, 0) / responses.length).toFixed(1) : '—');
	onMount(async () => {
		try {
			const [recap, feedback] = await Promise.all([api.eventRecapManage(e.id), api.eventFeedbackManage(e.id)]);
			body = recap?.body ?? ''; published = recap?.published ?? false; responses = feedback;
		} catch (x) { error = errText(x); }
		finally { loading = false; }
	});
	async function save(nextPublished: boolean) {
		busy = true; error = '';
		try { await api.saveEventRecap(e.id, body.trim(), nextPublished); published = nextPublished; toast(nextPublished ? 'Recap published' : 'Recap saved as a draft'); }
		catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<div class="stack">
	{#if !ended}<p class="notice">Recap writing opens after the event ends.</p>{/if}
	<section class="card stack">
		<div><h2 class="h3">Event recap</h2><p class="small muted">A recap page is generated after the event ends with attendance and feedback totals. Add and publish an organiser summary here.</p></div>
		<div class="field"><label for="recap-body">Recap <span class="hint">Up to 5,000 characters</span></label><textarea id="recap-body" rows="10" maxlength="5000" bind:value={body} disabled={!ended}></textarea></div>
		<div class="row"><button class="btn" disabled={busy || !ended} onclick={() => save(false)}>Save draft</button><button class="btn pri" disabled={busy || !ended || !body.trim()} onclick={() => save(true)}>{published ? 'Update and publish' : 'Publish recap'}</button>
			{#if published}<a class="btn ghost" href="/recap/{e.slug}" target="_blank" rel="noopener">View recap ↗</a>{/if}
		</div>
		{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	</section>
	<section class="card stack">
		<div class="row"><div class="grow"><h2 class="h3">Attendee feedback</h2><p class="small muted">Comments are anonymous. Only event organisers can see them.</p></div><span class="tag">{responses.length} responses</span></div>
		<div class="stats"><div><b>{average}</b><span>Average rating</span></div><div><b>{responses.length}</b><span>Responses</span></div></div>
		{#if loading}<p class="muted">Loading responses…</p>{:else if responses.length}
			<ul class="comments">{#each responses as row (`${row.created_at}-${row.rating}`)}<li><span class="stars" aria-label="{row.rating} out of 5 stars">{'★'.repeat(row.rating)}{'☆'.repeat(5-row.rating)}</span><small class="muted">{new Date(row.created_at).toLocaleDateString('en-GB')}</small>{#if row.comment}<p>{row.comment}</p>{/if}</li>{/each}</ul>
		{:else}<p class="muted">Feedback will appear here after attendees submit it.</p>{/if}
	</section>
</div>

<style>
	.stats { display:flex; gap:28px; }
	.stats div { display:grid; gap:3px; }
	.stats b { font-size:1.4rem; }
	.stats span { color:var(--mute); font-size:.85rem; }
	.comments { list-style:none; padding:0; margin:0; display:grid; gap:10px; }
	.comments li { border-top:1px solid var(--line); padding:12px 0 2px; }
	.comments p { margin-top:8px; white-space:pre-wrap; }
	.stars { color:#b7791f; margin-right:10px; }
</style>
