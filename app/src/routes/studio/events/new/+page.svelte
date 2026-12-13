<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { canCreateEvents, canPublishFor } from '$lib/auth.svelte';
	import { isCompetition } from '$lib/eventTypes';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { ReviewProposal, UwlEvent } from '$lib/types';
	import EventForm from '$lib/studio/EventForm.svelte';

	// Started from an accepted event idea: fill in what the idea already says.
	const proposalId = page.url.searchParams.get('proposal');
	let proposal = $state<ReviewProposal | null>(null);
	let ready = $state(!proposalId);
	$effect(() => {
		if (!proposalId) return;
		api.proposalsToReview()
			.then((all) => (proposal = all.find((p) => p.id === proposalId) ?? null))
			.catch(() => {})
			.finally(() => (ready = true));
	});
	const initial = $derived(proposal ? ({
		title: proposal.title, summary: proposal.summary.split('\n')[0].slice(0, 200), about: proposal.summary,
		type: proposal.type, host_id: proposal.host_id ?? ''
	} as unknown as UwlEvent) : null);

	async function save(input: api.EventInput, intent: 'draft' | 'publish' | 'save') {
		const publish = intent === 'publish';
		const staff = canPublishFor(input.host_id!);
		try {
			const e = await api.createEvent({ ...input, status: publish ? (staff ? 'published' : 'pending_review') : 'draft' });
			if (proposal) await api.decideProposal(proposal.id, 'accepted', proposal.reviewer_note, e.id).catch(() => {});
			toast(
				e.status === 'published' ? 'Published. Students can register now.'
					: e.status === 'pending_review' ? 'Sent to the events team for approval'
					: 'Saved as a draft'
			);
			goto(`/studio/events/${e.id}${isCompetition(e.type) ? '?tab=competition' : ''}`);
		} catch (x) {
			throw new Error(errText(x));
		}
	}
</script>

<div class="page-h">
	<h1 class="h2">Create an event</h1>
	<p>{proposal ? `From the idea “${proposal.title}” by ${proposal.proposer_name || 'a student'}. Check the details and add a date and venue.` : 'Fill in what you know now. You can change everything later.'}</p>
</div>

{#if !canCreateEvents()}
	<p class="notice">Your role doesn’t include creating events. Ask an admin to make you an organiser for your school, service or society.</p>
{:else if !ready}
	<p class="loading" role="status"><span class="spinner"></span> Loading the idea</p>
{:else}
	<EventForm onsave={save} {initial} />
{/if}
