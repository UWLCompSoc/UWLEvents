<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { fDate, fTime } from '$lib/format';
	import type { ManagedSubmission, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let submissions = $state<ManagedSubmission[]>([]);
	let voteTallies = $state<{ submission_id: string; vote_count: number }[]>([]);
	let loading = $state(true);
	let error = $state('');

	onMount(async () => {
	try {
		[submissions, voteTallies] = await Promise.all([api.eventSubmissions(e.id), api.peopleChoiceTallies(e.id)]);
	}
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	const submitted = $derived(submissions.filter((item) => item.status === 'submitted').length);
</script>

<div class="stack">
	<div class="card row">
		<div class="grow"><h2 class="h3">Project submissions</h2><p class="small muted">Review team projects here. Submitted entries are also shown on the public event page.</p></div>
		<span class="tag">{submitted} submitted</span>
	</div>
	{#if error}<p class="notice bad" role="alert">{error}</p>
	{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading submissions</p>
	{:else if !submissions.length}<p class="empty">No project drafts or submissions yet.</p>
	{:else}
		<div class="grid g2">
			{#each submissions as item (item.submission_id)}
				<article class="card stack">
					<div class="row"><div class="grow"><h3 class="h3">{item.title || 'Untitled project'}</h3><p class="small muted">{item.team_name}</p></div><span class="tag {item.status === 'submitted' ? 'ok' : 'grey'}">{item.status === 'submitted' ? 'Submitted' : 'Draft'}</span></div>
					{#if item.tagline}<p><b>{item.tagline}</b></p>{/if}
					{#if item.description}<p class="small prose">{item.description}</p>{/if}
					{#if item.technologies.length}<div class="tags">{#each item.technologies as tech (`${item.submission_id}-${tech}`)}<span class="tag grey">{tech}</span>{/each}</div>{/if}
					<div class="row">
						{#if item.repository_url}<a class="btn sm" href={item.repository_url} target="_blank" rel="noopener noreferrer">Repository<span class="sr"> (opens in a new tab)</span></a>{/if}
						{#if item.demo_url}<a class="btn sm" href={item.demo_url} target="_blank" rel="noopener noreferrer">Demo<span class="sr"> (opens in a new tab)</span></a>{/if}
					</div>
					<p class="note">{item.status === 'submitted' && item.submitted_at ? `Submitted ${fDate(item.submitted_at)} at ${fTime(item.submitted_at)}` : `Last updated ${fDate(item.updated_at)} at ${fTime(item.updated_at)}`}{#if item.status === 'submitted'} · {voteTallies.find((vote) => vote.submission_id === item.submission_id)?.vote_count ?? 0} people’s-choice votes{/if}</p>
				</article>
			{/each}
		</div>
	{/if}
</div>

<style>
	.prose { white-space: pre-line; }
</style>
