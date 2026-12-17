<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { fWhen } from '$lib/format';
	import type { JudgeEvent } from '$lib/types';
	import { isOrganiser } from '$lib/auth.svelte';
	import { preview } from '$lib/preview.svelte';
	import { isCompetition } from '$lib/eventTypes';

	let events = $state<JudgeEvent[]>([]);
	let loading = $state(true);
	let error = $state('');

	// "View as Judge": the competitions this organiser manages, as a judge with every team would see them.
	onMount(async () => {
		try {
			events = isOrganiser() && preview.role === 'judge'
				? (await api.managedEvents()).filter((e) => e.can_manage && isCompetition(e.type)).map((e) => ({ event_id: e.id, title: e.title, starts_at: e.starts_at, ends_at: e.ends_at, submissions: 0, scored: 0 }))
				: await api.myJudgingEvents();
		}
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});
</script>

<div class="page-h"><h1 class="h2">My judging</h1><p>Events you have been invited to judge.</p></div>
{#if error}<p class="notice bad" role="alert">{error}</p>
{:else if loading}<div class="loading" role="status"><span class="spinner"></span> Loading assignments</div>
{:else if !events.length}<p class="empty">You do not have any active judging assignments.</p>
{:else}
	<div class="grid g2">
		{#each events as event (event.event_id)}
			<article class="card stack">
				<div><h2 class="h3">{event.title}</h2><p class="small muted">{fWhen(event.starts_at, event.ends_at)}</p></div>
				<div><b>{event.scored} of {event.submissions}</b><span class="small muted"> submissions scored</span>
					<div class="bar" style="margin-top:8px"><i style="width:{event.submissions ? Math.min(100, event.scored / event.submissions * 100) : 0}%"></i></div>
				</div>
				<a class="btn pri" href="/studio/judging/{event.event_id}">{event.scored < event.submissions ? 'Continue scoring' : 'Review scorecards'}</a>
			</article>
		{/each}
	</div>
{/if}
