<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { canCreateEvents, canPublishFor } from '$lib/auth.svelte';
	import { isCompetition } from '$lib/eventTypes';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import EventForm from '$lib/studio/EventForm.svelte';

	async function save(input: api.EventInput, intent: 'draft' | 'publish' | 'save') {
		const publish = intent === 'publish';
		const staff = canPublishFor(input.host_id!);
		try {
			const e = await api.createEvent({ ...input, status: publish ? (staff ? 'published' : 'pending_review') : 'draft' });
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
	<p>Fill in what you know now. You can change everything later.</p>
</div>

{#if canCreateEvents()}
	<EventForm onsave={save} />
{:else}
	<p class="notice">Your role doesn’t include creating events. Ask an admin to make you an organiser for your school, service or society.</p>
{/if}
