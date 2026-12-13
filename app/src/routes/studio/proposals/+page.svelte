<script lang="ts">
	// Event ideas from students and staff. Admins see all; host organisers see ideas sent to their host.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { TYPES } from '$lib/eventTypes';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { ReviewProposal } from '$lib/types';

	let list = $state<ReviewProposal[]>([]);
	let notes = $state<Record<string, string>>({});
	let loading = $state(true);
	let busy = $state('');
	let error = $state('');
	let show = $state<'new' | 'all'>('new');

	const fresh = $derived(list.filter((p) => p.status === 'new'));
	const shown = $derived(show === 'new' ? fresh : list);

	async function load() {
		list = await api.proposalsToReview();
		for (const p of list) notes[p.id] ??= p.reviewer_note;
	}
	onMount(async () => { try { await load(); } catch (x) { error = errText(x); } finally { loading = false; } });

	async function decide(p: ReviewProposal, status: 'accepted' | 'declined' | 'new') {
		if (status === 'declined' && !(notes[p.id] ?? '').trim() && !confirm('Decline without a note? A short reason helps the person who suggested it.')) return;
		busy = p.id;
		try {
			await api.decideProposal(p.id, status, (notes[p.id] ?? '').trim());
			await load();
			toast(status === 'accepted' ? 'Accepted. Start a draft when you’re ready.' : status === 'declined' ? 'Declined' : 'Moved back to new');
		} catch (x) { toast(errText(x), true); }
		finally { busy = ''; }
	}
</script>

<div class="page-h">
	<h1 class="h2">Event ideas</h1>
	<p>Suggestions from the “Propose an event” page. The person sees your decision and note.</p>
</div>

<div class="tabsbar" role="tablist" aria-label="Filter ideas">
	<button role="tab" type="button" aria-selected={show === 'new'} onclick={() => (show = 'new')}>New ({fresh.length})</button>
	<button role="tab" type="button" aria-selected={show === 'all'} onclick={() => (show = 'all')}>All ({list.length})</button>
</div>

{#if error}<p class="notice bad" role="alert">{error}</p>
{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading ideas</p>
{:else if !shown.length}<p class="empty">{show === 'new' ? 'No new ideas. You’re all caught up.' : 'No ideas yet. Share the “Propose an event” page to get some.'}</p>
{:else}
	<div class="stack">
		{#each shown as p (p.id)}
			<article class="card stack">
				<div class="top">
					<div class="grow">
						<p class="note"><i class="dot" style="background:{TYPES[p.type]?.colour}"></i>{TYPES[p.type]?.name ?? p.type}{p.host_name ? ` · for ${p.host_name}` : ' · no host chosen'} · {ago(p.created_at)}</p>
						<h2 class="h3">{p.title}</h2>
					</div>
					{#if p.status !== 'new'}<span class="tag {p.status === 'accepted' ? 'ok' : 'grey'}">{p.status === 'accepted' ? 'Accepted' : 'Declined'}</span>{/if}
				</div>
				<p class="prose">{p.summary}</p>
				<dl class="facts">
					<div><dt>From</dt><dd>{p.proposer_name || 'Someone'}{#if p.proposer_email} · <a href="mailto:{p.proposer_email}">{p.proposer_email}</a>{/if}</dd></div>
					{#if p.preferred_when}<div><dt>When</dt><dd>{p.preferred_when}</dd></div>{/if}
					<div><dt>Wants to help</dt><dd>{p.will_help ? 'Yes' : 'No'}</dd></div>
				</dl>
				<div class="field">
					<label for="n-{p.id}">Note to {p.proposer_name?.split(' ')[0] || 'them'} <span class="hint">Optional. They see it on the Propose page</span></label>
					<input id="n-{p.id}" maxlength="1000" bind:value={notes[p.id]} />
				</div>
				<div class="row">
					{#if p.status === 'new'}
						<button class="btn pri sm" type="button" disabled={!!busy} onclick={() => decide(p, 'accepted')}>Accept</button>
						<button class="btn sm" type="button" disabled={!!busy} onclick={() => decide(p, 'declined')}>Decline</button>
					{:else}
						{#if p.status === 'accepted'}
							{#if p.event_id}<a class="btn sm pri" href="/studio/events/{p.event_id}">Open the draft event</a>
							{:else}<a class="btn sm pri" href="/studio/events/new?proposal={p.id}">Start a draft from this idea</a>{/if}
						{/if}
						<button class="btn sm ghost" type="button" disabled={!!busy} onclick={() => decide(p, p.status)}>Update note</button>
						<button class="btn sm ghost" type="button" disabled={!!busy} onclick={() => decide(p, 'new')}>Move back to new</button>
					{/if}
				</div>
			</article>
		{/each}
	</div>
{/if}

<style>
	.top { display: flex; gap: 12px; align-items: flex-start; }
	.top .grow { flex: 1; }
	.top .h3 { margin: 2px 0 0; }
	.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
	.prose { white-space: pre-line; margin: 0; }
	.facts { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 0; }
	.facts dt { font-size: 13px; color: var(--mute); }
	.facts dd { margin: 0; }
</style>
