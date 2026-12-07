<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { errText } from '$lib/supabase';
	import type { LivePoll, LiveQuestion, UwlEvent } from '$lib/types';

	let { e, canParticipate = false }: { e: UwlEvent; canParticipate?: boolean } = $props();
	let questions = $state<LiveQuestion[]>([]);
	let poll = $state<LivePoll | null>(null);
	let question = $state('');
	let anonymous = $state(true);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');
	const open = $derived(e.status === 'published' && Date.now() < Date.parse(e.ends_at));

	async function refresh() {
		const [q, p] = await Promise.all([api.publicLiveQuestions(e.id), api.publicLivePoll(e.id)]);
		questions = q;
		poll = p;
	}

	onMount(() => {
		refresh().catch((x) => (error = errText(x))).finally(() => (loading = false));
		const timer = window.setInterval(() => refresh().catch(() => {}), 15000);
		return () => window.clearInterval(timer);
	});

	async function ask(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		message = '';
		try {
			await api.askLiveQuestion(e.id, question.trim(), anonymous);
			question = '';
			await refresh();
			message = 'Your question was sent to the organiser.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function voteQuestion(item: LiveQuestion) {
		busy = true;
		error = '';
		try {
			await api.setLiveQuestionVote(item.id, !item.my_vote);
			await refresh();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	async function votePoll(option: number) {
		if (!poll || !canParticipate || !poll.status || poll.status !== 'open') return;
		busy = true;
		error = '';
		try {
			await api.castLivePollVote(poll.id, option);
			await refresh();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<section class="sec live-interactions" aria-labelledby="live-interactions-heading">
	<h2 class="h3" id="live-interactions-heading">Live Q&amp;A and polls</h2>
	<div class="grid g2">
		<div class="card stack">
			<div class="row"><div class="grow"><h3 class="h4">Questions</h3><p class="small muted">Ask the speakers or vote for questions you’d like answered.</p></div><span class="tag grey">{questions.length}</span></div>
			{#if auth.user && canParticipate && open}
				<form class="ask-form" onsubmit={ask}>
					<label class="sr" for="live-question">Your question</label>
					<input id="live-question" maxlength="200" minlength="5" required bind:value={question} placeholder="Ask a question…" />
					<label class="check small"><input type="checkbox" bind:checked={anonymous} /> Ask anonymously</label>
					<button class="btn sm pri" type="submit" disabled={busy}>Ask</button>
				</form>
			{:else if !auth.user}
				<p class="small muted"><a href="/signin?next={encodeURIComponent(`/events/${e.slug}`)}">Sign in</a> and confirm a place to ask or vote.</p>
			{:else if !canParticipate}
				<p class="small muted">A confirmed event ticket is needed to ask or vote.</p>
			{:else}<p class="small muted">Questions are closed for this event.</p>{/if}
			{#if loading}<p class="small muted">Loading questions…</p>
			{:else if questions.length}
				<ul class="questions">
					{#each questions as item (item.id)}
						<li>
							{#if auth.user && canParticipate && open}<button class="upvote" type="button" aria-pressed={item.my_vote} aria-label="{item.my_vote ? 'Remove vote from' : 'Vote for'} question by {item.asker_name}" disabled={busy} onclick={() => voteQuestion(item)}><span aria-hidden="true">▲</span><b>{item.vote_count}</b></button>
							{:else}<span class="vote-count">▲ {item.vote_count}</span>{/if}
							<div class="question-body"><p>{item.question}</p><span class="note">{item.asker_name}{#if item.answer}<span class="tag ok">Answered</span>{/if}</span>{#if item.answer}<p class="answer"><b>Organiser:</b> {item.answer}</p>{/if}</div>
						</li>
					{/each}
				</ul>
			{:else}<p class="empty">No questions yet. Start the conversation.</p>{/if}
		</div>

		<div class="card stack">
			<div><h3 class="h4">Audience poll</h3><p class="small muted">Vote in the organiser’s current poll. Results update live.</p></div>
			{#if poll}
				<div class="poll-question row"><b class="grow">{poll.question}</b><span class="tag {poll.status === 'open' ? 'wine' : 'grey'}">{poll.status === 'open' ? 'Live' : 'Closed'}</span></div>
				{#each poll.options as option, index (index)}
					{@const count = poll.results[index] ?? 0}
					{@const percent = poll.total_votes ? Math.round(count / poll.total_votes * 100) : 0}
					<div class="poll-option">
						{#if poll.status === 'open' && auth.user && canParticipate}
							<button class="poll-button" class:selected={poll.my_choice === index} type="button" disabled={busy} onclick={() => votePoll(index)}><span>{option}</span><b>{percent}%</b><i style="width:{percent}%"></i></button>
						{:else}
						<div class="poll-result" class:selected={poll.my_choice === index}><span>{option}</span><b>{percent}%</b><i style="width:{percent}%"></i></div>
						{/if}
					</div>
				{/each}
				<p class="note">{poll.total_votes} {poll.total_votes === 1 ? 'vote' : 'votes'}{#if poll.status === 'open' && !canParticipate} · Confirmed attendees can vote{/if}</p>
			{:else}<p class="empty">The organiser hasn’t started a poll.</p>{/if}
		</div>
	</div>
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status">{message}</p>{/if}
</section>

<style>
	.live-interactions { margin-top: 36px; }
	.live-interactions h2 { margin-bottom: 14px; }
	.ask-form { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; }
	.ask-form > input { min-width: 0; }
	.ask-form .check { grid-column: 1; margin: 0; }
	.ask-form button { grid-column: 2; grid-row: 1 / span 2; }
	.questions { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.questions li { display: flex; align-items: flex-start; gap: 12px; border-top: 1px solid var(--line); padding-top: 10px; }
	.upvote { flex: none; min-width: 42px; border: 1px solid var(--line); border-radius: 9px; background: var(--surf); color: var(--mute); display: grid; justify-items: center; padding: 5px; cursor: pointer; }
	.upvote[aria-pressed='true'] { color: var(--link); border-color: var(--link); }
	.upvote b { font-size: 13px; }
	.vote-count { color: var(--mute); min-width: 42px; font-size: 13px; }
	.question-body { display: grid; gap: 5px; min-width: 0; }
	.question-body p { margin: 0; }
	.question-body .note { display: flex; align-items: center; gap: 8px; }
	.answer { background: var(--surf); border-radius: 8px; padding: 8px; font-size: 13px; }
	.poll-question { padding-bottom: 8px; border-bottom: 1px solid var(--line); }
	.poll-option { position: relative; }
	.poll-button, .poll-result { position: relative; width: 100%; display: flex; justify-content: space-between; gap: 12px; overflow: hidden; border: 1px solid var(--line); border-radius: 9px; padding: 11px 12px; background: var(--surf); color: var(--ink); text-align: left; }
	.poll-button { cursor: pointer; }
	.poll-button:hover { border-color: var(--link); }
	.poll-button.selected, .poll-result.selected { border-color: var(--link); }
	.poll-button i, .poll-result i { position: absolute; inset: auto auto 0 0; height: 3px; background: var(--link); transition: width .2s; }
	@media (max-width: 520px) { .ask-form { grid-template-columns: 1fr; } .ask-form button { grid-column: 1; grid-row: auto; justify-self: start; } }
</style>
