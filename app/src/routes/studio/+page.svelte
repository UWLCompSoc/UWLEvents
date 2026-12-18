<script lang="ts">
	// Studio opens straight into HackUWL for anyone with a role there (organisers, lecturers, check-in
	// volunteers). Judges are sent to Judging by the layout.
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { goto } from '$app/navigation';
	import { errText } from '$lib/supabase';
	import { HACKATHON } from '$lib/hackathon';

	let missing = $state(false);
	let error = $state('');

	$effect(() => {
		if (!auth.user?.id) return;
		api.managedEvents()
			.then((m) => {
				const hack = m.find((e) => e.slug === HACKATHON.slug);
				if (hack) goto(`/studio/events/${hack.id}`, { replaceState: true });
				else missing = true;
			})
			.catch((e) => { error = errText(e); });
	});
</script>

{#if error}
	<p class="notice bad" role="alert">{error}</p>
{:else if missing}
	<div class="page-h">
		<h1 class="h2">{HACKATHON.name} isn’t here yet</h1>
		<p>Either the event hasn’t been set up (run <code>supabase/43_hackuwl_event_setup.sql</code>), or your role doesn’t cover it. Ask an admin to check Team and roles.</p>
	</div>
{:else}
	<div class="loading"><span class="spinner"></span> Opening {HACKATHON.name}</div>
{/if}
