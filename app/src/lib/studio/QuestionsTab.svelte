<script lang="ts">
	// Private questions people send to the named organiser. Answers are emailed to the person who asked.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { fDate, fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { InboxQuestion, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let rows = $state<InboxQuestion[]>([]);
	let drafts = $state<Record<string, string>>({});
	let filter = $state<'open' | 'answered' | 'all'>('open');
	let loading = $state(true);
	let busy = $state('');
	let error = $state('');

	async function load() {
		rows = await api.eventQuestionInbox(e.id);
		drafts = Object.fromEntries(rows.map((r) => [r.id, drafts[r.id] ?? r.answer ?? '']));
	}
	onMount(async () => {
		try { await load(); } catch (x) { error = errText(x); } finally { loading = false; }
	});

	const open = $derived(rows.filter((r) => !r.answered_at).length);
	const shown = $derived(rows.filter((r) => filter === 'all' || (filter === 'open' ? !r.answered_at : !!r.answered_at)));

	async function answer(r: InboxQuestion) {
		const text = (drafts[r.id] ?? '').trim();
		if (!text) { toast('Write an answer first', true); return; }
		busy = r.id;
		try {
			await api.answerEventQuestion(r.id, text);
			await load();
			toast(r.answered_at ? 'Answer updated' : `Answer sent to ${r.full_name || 'them'}`);
		} catch (x) { toast(errText(x), true); }
		finally { busy = ''; }
	}
</script>

<div class="stack" style="max-width:900px">
	<div class="card row">
		<div class="grow">
			<h2 class="h3">Questions</h2>
			<p class="small muted">Private questions people sent to {e.contact_name || 'the organiser'} from the event page. Your answer is shown to them and emailed once.{#if !e.contact_name} Add a named contact in Details so people know who they’re writing to.{/if}</p>
		</div>
		<span class="tag {open ? 'warn' : 'ok'}">{open ? `${open} waiting` : 'All answered'}</span>
	</div>

	<div class="seg" role="group" aria-label="Show questions">
		<button type="button" aria-pressed={filter === 'open'} onclick={() => (filter = 'open')}>Waiting ({open})</button>
		<button type="button" aria-pressed={filter === 'answered'} onclick={() => (filter = 'answered')}>Answered ({rows.length - open})</button>
		<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>All ({rows.length})</button>
	</div>

	{#if error}<p class="notice bad" role="alert">{error}</p>
	{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading questions</p>
	{:else if !shown.length}<p class="empty">{filter === 'open' ? 'No questions waiting for an answer.' : 'Nothing here yet.'}</p>
	{:else}
		{#each shown as r (r.id)}
			<article class="card q">
				<div class="row">
					<div class="grow"><b>{r.full_name || 'Attendee'}</b> <span class="note">{r.email ?? ''}</span></div>
					<span class="note">{fDate(r.created_at)} at {fTime(r.created_at)}</span>
				</div>
				<p class="ask">{r.question}</p>
				<form class="stack" onsubmit={(ev) => { ev.preventDefault(); answer(r); }}>
					<label class="sr" for="ans-{r.id}">Answer to {r.full_name || 'attendee'}</label>
					<textarea id="ans-{r.id}" rows="3" maxlength="2000" placeholder="Write your answer" bind:value={drafts[r.id]}></textarea>
					<div class="row">
						{#if r.answered_at}<span class="tag ok">Answered {fDate(r.answered_at)}</span>{/if}
						<span class="grow"></span>
						<button class="btn sm pri" type="submit" disabled={busy === r.id}>{busy === r.id ? 'Sending…' : r.answered_at ? 'Update answer' : 'Send answer'}</button>
					</div>
				</form>
			</article>
		{/each}
	{/if}
</div>

<style>
	.q { display: grid; gap: 10px; }
	.ask { white-space: pre-line; font-size: 15.5px; padding: 12px 14px; background: var(--surf); border-radius: var(--r-sm); border: 1px solid var(--line); }
</style>
