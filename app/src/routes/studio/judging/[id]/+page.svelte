<script lang="ts">
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { isOrganiser } from '$lib/auth.svelte';
	import { preview } from '$lib/preview.svelte';
	import { errText } from '$lib/supabase';
	import JudgeWorkspace from '$lib/studio/JudgeWorkspace.svelte';

	// "View as Judge": an organiser sees the judge workspace for an event they manage, read-only.
	const previewing = $derived(isOrganiser() && preview.role === 'judge');
	let event = $state<{ event_id: string; title: string } | null>(null);
	let error = $state('');
	let loading = $state(true);
	const id = $derived(page.params.id!);

	$effect(() => {
		const p = previewing, eventId = id;
		loading = true;
		error = '';
		const find = p
			? api.eventById(eventId).then((e) => (e ? { event_id: e.id, title: e.title } : null))
			: api.myJudgingEvents().then((list) => list.find((item) => item.event_id === eventId) ?? null);
		find.then((x) => (event = x)).catch((x) => (error = errText(x))).finally(() => (loading = false));
	});
</script>

{#if error}<p class="notice bad" role="alert">{error}</p>
{:else if loading}<div class="loading" role="status"><span class="spinner"></span> Loading assignment</div>
{:else if !event}<p class="notice">This account does not have an active judging assignment for that event.</p>
{:else}{#key `${event.event_id}:${previewing}`}<JudgeWorkspace eventId={event.event_id} title={event.title} preview={previewing} />{/key}{/if}
