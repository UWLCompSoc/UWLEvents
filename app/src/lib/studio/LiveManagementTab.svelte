<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { LivePoll, StudioLiveQuestion, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let questions = $state<StudioLiveQuestion[]>([]);
	let poll = $state<LivePoll | null>(null);
	let answers = $state<Record<string, string>>({});
	let pollQuestion = $state('');
	let pollOptions = $state('Yes\nNo');
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');

	onMount(async () => {
		try { await refresh(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function refresh() {
		const [items, currentPoll] = await Promise.all([api.studioLiveQuestions(e.id), api.publicLivePoll(e.id)]);
		questions = items;
		answers = Object.fromEntries(items.map((item) => [item.id, item.answer]));
		poll = currentPoll;
	}

	async function moderate(item: StudioLiveQuestion, hidden: boolean) {
		busy = true;
		error = '';
		message = '';
		try {
			await api.moderateLiveQuestion(item.id, hidden, answers[item.id] ?? '');
			await refresh();
			message = hidden ? 'Question hidden from attendees.' : 'Question updated.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function createPoll(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		message = '';
		try {
			await api.createLivePoll(e.id, pollQuestion.trim(), pollOptions.split('\n').map((option) => option.trim()).filter(Boolean));
			pollQuestion = '';
			await refresh();
			message = 'Poll is live.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function closePoll() {
		if (!poll || !confirm('Close this poll? Attendees will no longer be able to change their vote.')) return;
		busy = true;
		error = '';
		message = '';
		try {
			await api.closeLivePoll(poll.id);
			await refresh();
			message = 'Poll closed.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	const canOpenPoll = $derived(e.status === 'published' && Date.now() < Date.parse(e.ends_at));
</script>

<div class="stack">
	<div class="card row"><div class="grow"><h2 class="h3">Live event tools</h2><p class="small muted">Moderate audience questions, run polls and put the live screen on a projector.</p></div>
		{#if e.status === 'published'}<a class="btn pri" href="/live/{e.id}" target="_blank" rel="noopener noreferrer">Open live screen</a>{:else}<span class="tag grey">Publish event to go live</span>{/if}
	</div>

	<section class="card stack">
		<div class="row"><div class="grow"><h2 class="h3">Audience questions</h2><p class="small muted">Anonymous questions stay anonymous in Studio. Hide off-topic questions or add an answer for everyone.</p></div><span class="tag">{questions.filter((q) => !q.hidden).length} visible</span></div>
		{#if loading}<p class="small muted">Loading questions…</p>
		{:else if !questions.length}<p class="empty">No questions yet.</p>
		{:else}
			<div class="q-list">
				{#each questions as item (item.id)}
					<article class="q-item" class:hidden={item.hidden}>
						<div class="row"><div class="grow"><b>{item.question}</b><p class="note">{item.asker_name}{#if item.anonymous} · anonymous{/if} · {new Date(item.created_at).toLocaleString('en-GB')}</p></div><span class="tag {item.hidden ? 'grey' : 'ok'}">{item.hidden ? 'Hidden' : 'Visible'}</span></div>
						<div class="field"><label for="answer-{item.id}">Organiser answer <span class="hint">Optional, up to 1,000 characters</span></label><textarea id="answer-{item.id}" rows="2" maxlength="1000" bind:value={answers[item.id]}></textarea></div>
						<div class="row"><button class="btn sm" type="button" disabled={busy} onclick={() => moderate(item, item.hidden)}>{item.answer ? 'Save answer' : 'Save'}</button><button class="btn sm ghost" type="button" disabled={busy} onclick={() => moderate(item, !item.hidden)}>{item.hidden ? 'Show question' : 'Hide question'}</button></div>
					</article>
				{/each}
			</div>
		{/if}
	</section>

	<section class="card stack">
		<div><h2 class="h3">Audience poll</h2><p class="small muted">Open one poll at a time. Attendees can change their choice until you close it.</p></div>
		{#if poll}
			<div class="row"><div class="grow"><b>{poll.question}</b><p class="note">{poll.total_votes} {poll.total_votes === 1 ? 'vote' : 'votes'}</p></div><span class="tag {poll.status === 'open' ? 'wine' : 'grey'}">{poll.status === 'open' ? 'Live' : 'Closed'}</span></div>
			<div class="poll-results">
				{#each poll.options as option, index (index)}
					{@const votes = poll.results[index] ?? 0}
					{@const percent = poll.total_votes ? Math.round(votes / poll.total_votes * 100) : 0}
					<div class="result"><div class="row"><span class="grow">{option}</span><b>{votes} · {percent}%</b></div><div class="bar"><i style="width:{percent}%"></i></div></div>
				{/each}
			</div>
			{#if poll.status === 'open'}<button class="btn" type="button" disabled={busy} onclick={closePoll}>Close poll</button>{/if}
		{:else}<p class="empty">No poll has been opened for this event.</p>{/if}
		{#if !poll || poll.status === 'closed'}
			<form class="stack new-poll" onsubmit={createPoll}>
				<h3 class="h4">{poll ? 'Start another poll' : 'Start a poll'}</h3>
				<div class="field"><label for="poll-question">Poll question</label><input id="poll-question" required minlength="5" maxlength="240" bind:value={pollQuestion} /></div>
				<div class="field"><label for="poll-options">Answer options <span class="hint">One per line, 2–6 options</span></label><textarea id="poll-options" rows="4" bind:value={pollOptions}></textarea></div>
				<button class="btn pri" type="submit" disabled={busy || !canOpenPoll}>{busy ? 'Working…' : 'Open poll'}</button>
				{#if !canOpenPoll}<p class="hint">The event must be published and not yet ended.</p>{/if}
			</form>
		{/if}
	</section>
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status">{message}</p>{/if}
</div>

<style>
	.q-list { display: grid; }
	.q-item { display: grid; gap: 10px; padding: 14px 0; border-top: 1px solid var(--line); }
	.q-item.hidden { opacity: .72; }
	.q-item .note { margin-top: 4px; }
	.poll-results { display: grid; gap: 12px; }
	.result .bar { margin-top: 5px; }
	.new-poll { border-top: 1px solid var(--line); padding-top: 16px; }
</style>
