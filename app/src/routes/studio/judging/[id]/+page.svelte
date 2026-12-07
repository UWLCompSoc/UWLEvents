<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { JudgeEvent } from '$lib/types';
	import JudgeWorkspace from '$lib/studio/JudgeWorkspace.svelte';

	let event = $state<JudgeEvent | null>(null);
	let error = $state('');
	let loading = $state(true);
	onMount(async () => {
		try { event = (await api.myJudgingEvents()).find((item) => item.event_id === page.params.id) ?? null; }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});
</script>

{#if error}<p class="notice bad" role="alert">{error}</p>
{:else if loading}<div class="loading" role="status"><span class="spinner"></span> Loading assignment</div>
{:else if !event}<p class="notice">This account does not have an active judging assignment for that event.</p>
{:else}<JudgeWorkspace eventId={event.event_id} title={event.title} />{/if}
