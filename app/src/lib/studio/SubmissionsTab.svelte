<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { fDate, fTime } from '$lib/format';
	import { REQUIREMENTS, requirementLabel, safeUrl } from '$lib/competition';
	import AwardBadges from './AwardBadges.svelte';
	import type { Checkpoint, CheckpointSubmissionRow, EventTeam, ManagedSubmission, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let submissions = $state<ManagedSubmission[]>([]);
	let voteTallies = $state<{ submission_id: string; vote_count: number }[]>([]);
	let cps = $state<Checkpoint[]>([]);
	let cpSubs = $state<CheckpointSubmissionRow[]>([]);
	let teams = $state<EventTeam[]>([]);
	let cpSel = $state('');
	let loading = $state(true);
	let error = $state('');

	onMount(async () => {
		try {
			[submissions, voteTallies, cps, cpSubs, teams] = await Promise.all([
				api.eventSubmissions(e.id), api.peopleChoiceTallies(e.id), api.checkpoints(e.id),
				api.eventCheckpointSubmissions(e.id), api.eventTeams(e.id)
			]);
			cpSel = cps.find((c) => Date.parse(c.due_at) > Date.now())?.id ?? cps.at(-1)?.id ?? '';
		}
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	const cp = $derived(cps.find((c) => c.id === cpSel));
	const cpRows = $derived(teams.map((t) => ({ team: t, sub: cpSubs.find((s) => s.checkpoint_id === cpSel && s.team_id === t.id) })));
	const cpDone = $derived(cpRows.filter((r) => r.sub).length);
	const keysFor = (c?: Checkpoint) => (c?.requirements ?? []).filter((r) => REQUIREMENTS.find((x) => x.key === r.key)?.kind !== 'auto');

	const submitted = $derived(submissions.filter((item) => item.status === 'submitted').length);
</script>

<div class="stack">
	{#if cps.length}
		<section class="card stack" aria-labelledby="cps-h">
			<div class="row">
				<div class="grow"><h2 class="h3" id="cps-h">Checkpoint submissions</h2><p class="small muted">What each team has handed in for each checkpoint.</p></div>
				<span class="tag">{cpDone} of {teams.length} teams</span>
			</div>
			<div class="seg" role="group" aria-label="Choose a checkpoint">
				{#each cps as c, n (c.id)}<button type="button" aria-pressed={cpSel === c.id} onclick={() => (cpSel = c.id)}>{n + 1}. {c.title}</button>{/each}
			</div>
			{#if cp}<p class="small muted">Due {fDate(cp.due_at)} at {fTime(cp.due_at)}{#if keysFor(cp).length} · Asks for {keysFor(cp).map((r) => requirementLabel(r.key).toLowerCase()).join(', ')}{/if}</p>{/if}
			{#if !teams.length}<p class="empty">No teams yet.</p>
			{:else}
				<div class="scroll"><table class="dtable">
					<thead><tr><th>Team</th><th>Status</th><th class="grow">Submitted items</th></tr></thead>
					<tbody>
						{#each cpRows as r (r.team.id)}
							<tr>
								<td data-label="Team"><b>{r.team.name}</b></td>
								<td data-label="Status">
									{#if r.sub}<span class="tag {r.sub.late ? 'warn' : 'ok'}">{r.sub.late ? 'Late' : 'Submitted'}</span> <span class="note">{fDate(r.sub.submitted_at)} {fTime(r.sub.submitted_at)}</span>
									{:else}<span class="tag grey">Not yet</span>{/if}
								</td>
								<td data-label="Submitted items">
									{#if r.sub}
										<div class="items">
											{#each Object.entries(r.sub.data) as [k, v] (k)}
												{#if typeof v === 'boolean'}<span class="tag grey">{requirementLabel(k)}: {v ? 'Yes' : 'No'}</span>
												{:else if safeUrl(v)}<a class="tag" href={safeUrl(v)} target="_blank" rel="noopener noreferrer">{requirementLabel(k)}<span class="sr"> for {r.team.name} (opens in a new tab)</span></a>
												{:else}<details class="desc"><summary>{requirementLabel(k)}</summary><p class="small">{v}</p></details>{/if}
											{/each}
										</div>
									{:else}<span class="muted">–</span>{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table></div>
			{/if}
		</section>
	{/if}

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

	<AwardBadges {e} />
</div>

<style>
	.prose { white-space: pre-line; }
	.items { display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-start; }
	.items a.tag { text-decoration: none; }
	.desc summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--link); }
	.desc p { white-space: pre-line; max-width: 60ch; margin-top: 6px; }
</style>
