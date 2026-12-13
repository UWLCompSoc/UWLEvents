<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { UwlEvent, NetworkingPerson } from '$lib/types';
	import BadgeButton from './BadgeButton.svelte';
	let { e }: { e: UwlEvent } = $props();
	let people = $state<NetworkingPerson[]>([]);
	let loading = $state(true);
	let error = $state('');
	onMount(() => { api.eventNetworkingDirectory(e.id).then((rows) => people = rows).catch((x) => error = errText(x)).finally(() => loading = false); });
</script>

<section class="sec">
	<h2 class="h3">Meet attendees</h2>
	<p class="muted small">Attendees who opted in are listed here. Contact details are kept private.</p>
	{#if loading}<p class="muted">Loading attendee directory…</p>
	{:else if error}<p class="notice">The attendee directory is unavailable right now.</p>
	{:else if people.length}
		<div class="people">{#each people as person}
			<article class="card">
				<div class="who"><h3>{person.full_name || 'Attendee'}</h3>{#if person.badges?.length}<span class="bdg" role="group" aria-label="Badges">{#each person.badges.slice(0, 3) as k (k)}<BadgeButton key={k} size={24} />{/each}</span>{/if}</div>
				<p class="muted small">{[person.course, person.year_of_study, person.university].filter(Boolean).join(' · ')}</p>
				{#if person.skills?.length}<div class="tags">{#each person.skills as skill}<span class="tag">{skill}</span>{/each}</div>{/if}
			</article>
		{/each}</div>
	{:else}<p class="muted">No attendees have opted into this event directory yet.</p>{/if}
</section>

<style>
	.people { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px; margin-top:14px; }
	.people h3 { font-size:1rem; margin-bottom:5px; }
	.who { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; }
	.bdg { display:inline-flex; gap:4px; flex:none; }
	.people .tags { margin-top:10px; }
</style>
