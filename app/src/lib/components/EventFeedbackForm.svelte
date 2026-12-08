<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { EventFeedback } from '$lib/types';
	let { eventId }: { eventId: string } = $props();
	let current = $state<EventFeedback | null>(null);
	let rating = $state(0);
	let comment = $state('');
	let loading = $state(true);
	let busy = $state(false);
	let message = $state('');
	let error = $state('');
	onMount(() => { api.myEventFeedback(eventId).then((f) => { current = f; rating = f?.rating ?? 0; comment = f?.comment ?? ''; }).catch((x) => error = errText(x)).finally(() => loading = false); });
	async function submit(ev: SubmitEvent) {
		ev.preventDefault(); busy = true; error = ''; message = '';
		try { await api.submitEventFeedback(eventId, rating, comment.trim()); current = { rating, comment: comment.trim() }; message = 'Thanks for sharing your feedback.'; }
		catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<section class="sec">
	<div class="card stack">
		<div><h2 class="h3">How was the event?</h2><p class="small muted">Your feedback is shared with the event organisers. Your name is not shown with your response.</p></div>
		{#if loading}<p class="muted">Loading your feedback…</p>{:else}
			<form class="stack" onsubmit={submit}>
				<fieldset class="rating"><legend class="small">Your rating</legend>
					{#each [1,2,3,4,5] as n}<button type="button" class:chosen={rating >= n} aria-label="{n} out of 5 stars" aria-pressed={rating === n} onclick={() => rating = n}>★</button>{/each}
				</fieldset>
				<div class="field"><label for="event-feedback">What could we improve? <span class="hint">Optional, up to 1,500 characters</span></label><textarea id="event-feedback" rows="3" maxlength="1500" bind:value={comment}></textarea></div>
				<div class="row"><button class="btn pri" disabled={busy || rating < 1}>{busy ? 'Saving…' : current ? 'Update feedback' : 'Send feedback'}</button>{#if current}<span class="hint">You can update your response.</span>{/if}</div>
			</form>
		{/if}
		{#if error}<p class="notice bad" role="alert">{error}</p>{/if}{#if message}<p class="notice ok" role="status">{message}</p>{/if}
	</div>
</section>

<style>
	.rating { border:0; padding:0; display:flex; align-items:center; gap:6px; }
	.rating legend { margin-bottom:6px; }
	.rating button { border:0; background:none; padding:3px; font-size:26px; line-height:1; color:var(--line2); cursor:pointer; }
	.rating button.chosen { color:#b7791f; }
	.rating button:focus-visible { outline:2px solid var(--blue); outline-offset:2px; border-radius:4px; }
</style>
