<script lang="ts">
	// Hackathon home: side quests the team can claim, and a mentor help queue.
	import { onDestroy, onMount } from 'svelte';
	import * as api from '$lib/api';
	import { ago, isPast } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { MyMentorRequest, Quest, QuestLeader, UwlEvent } from '$lib/types';

	let { e, hasTeam }: { e: UwlEvent; hasTeam: boolean } = $props();

	let quests = $state<Quest[]>([]);
	let leaders = $state<QuestLeader[]>([]);
	let mine = $state<MyMentorRequest[]>([]);
	let ready = $state(false);
	let claiming = $state<string | null>(null);
	let proof = $state('');
	let note = $state('');
	let topic = $state('');
	let details = $state('');
	let location = $state('');
	let busy = $state(false);

	const ended = $derived(isPast(e));
	const active = $derived(mine.find((r) => r.status === 'open' || r.status === 'claimed') ?? null);
	const STATUS: Record<string, [string, string]> = { pending: ['Waiting for review', 'warn'], approved: ['Done', 'ok'], rejected: ['Not accepted, try again', 'grey'] };

	async function load() {
		const [q, l, m] = await Promise.all([api.questsForMe(e.id), api.questLeaderboard(e.id).catch(() => []), api.myMentorRequests(e.id).catch(() => [])]);
		quests = q;
		leaders = l;
		mine = m;
	}
	let timer: ReturnType<typeof setInterval> | undefined;
	onMount(async () => {
		await load().catch(() => {});
		ready = true;
		// Keep the queue position and mentor status fresh while someone waits.
		timer = setInterval(() => { if (active && !document.hidden) api.myMentorRequests(e.id).then((m) => (mine = m)).catch(() => {}); }, 20_000);
	});
	onDestroy(() => clearInterval(timer));

	async function claim(ev: SubmitEvent, q: Quest) {
		ev.preventDefault();
		busy = true;
		try {
			await api.claimQuest(q.id, proof.trim(), note.trim());
			claiming = null;
			proof = note = '';
			await load();
			toast('Claimed. An organiser will check it.');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	async function ask(ev: SubmitEvent) {
		ev.preventDefault();
		busy = true;
		try {
			await api.requestMentor(e.id, topic.trim(), details.trim(), location.trim());
			topic = details = '';
			mine = await api.myMentorRequests(e.id);
			toast('You’re in the queue');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	async function cancel(r: MyMentorRequest) {
		busy = true;
		try { await api.cancelMentorRequest(r.id); mine = await api.myMentorRequests(e.id); }
		catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

{#if ready}
	{#if quests.length}
		<section class="sec" id="quests" aria-labelledby="quests-h">
			<div class="intro"><h2 class="h3" id="quests-h">Side quests</h2><p class="small muted">Optional extras for your team. Points go on the quest leaderboard; they don’t affect judging.</p></div>
			<div class="qgrid">
				<ul class="quests card">
					{#each quests as q (q.id)}
						<li>
							<div class="qrow">
								<span class="pts" aria-label="{q.points} points">{q.points}</span>
								<div class="grow"><b>{q.title}</b>{#if q.description}<span class="note">{q.description}</span>{/if}</div>
								{#if q.claim_status}
									<span class="tag {STATUS[q.claim_status][1]}">{STATUS[q.claim_status][0]}</span>
								{/if}
								{#if q.claim_status !== 'approved' && q.claim_status !== 'pending' && !ended}
									{#if hasTeam}
										<button class="btn xs" type="button" aria-expanded={claiming === q.id} onclick={() => (claiming = claiming === q.id ? null : q.id)}>{q.claim_status ? 'Claim again' : 'Claim'}</button>
									{/if}
								{/if}
							</div>
							{#if claiming === q.id}
								<form class="claim" onsubmit={(ev) => claim(ev, q)}>
									<div class="field"><label for="pf-{q.id}">Link as proof <span class="hint">Optional, e.g. your live demo</span></label><input id="pf-{q.id}" type="url" maxlength="500" placeholder="https://" bind:value={proof} /></div>
									<div class="field"><label for="nt-{q.id}">Note for the organisers <span class="hint">Optional</span></label><input id="nt-{q.id}" maxlength="500" bind:value={note} /></div>
									<div class="row"><button class="btn sm pri" type="submit" disabled={busy}>Claim for your team</button><button class="btn sm ghost" type="button" onclick={() => (claiming = null)}>Cancel</button></div>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
				<aside class="card board" aria-labelledby="qlb-h">
					<h3 class="h4" id="qlb-h">Quest leaderboard</h3>
					{#if leaders.length}
						<ol>{#each leaders.slice(0, 5) as l (l.team_id)}<li><span class="grow">{l.team_name}</span><b>{l.points}</b></li>{/each}</ol>
					{:else}<p class="note">No quests completed yet.</p>{/if}
				</aside>
			</div>
			{#if !hasTeam && !ended}<p class="note">Join a team to claim quests.</p>{/if}
		</section>
	{/if}

	{#if !ended}
		<section class="sec" id="mentor" aria-labelledby="mentor-h">
			<div class="intro"><h2 class="h3" id="mentor-h">Ask a mentor</h2><p class="small muted">Stuck on something? Ask, and an organiser will send a mentor to you.</p></div>
			<div class="card">
				{#if active}
					<div class="waiting" aria-live="polite">
						<div class="grow">
							<b>{active.status === 'claimed' ? `${active.mentor_name || 'A mentor'} is on the way` : active.queue_position === 1 ? 'You’re next in the queue' : `You’re number ${active.queue_position} in the queue`}</b>
							<span class="note">“{active.topic}”{active.location ? ` · ${active.location}` : ''} · asked {ago(active.created_at)}</span>
						</div>
						<button class="btn sm ghost" type="button" disabled={busy} onclick={() => cancel(active)}>Cancel request</button>
					</div>
				{:else}
					<form class="stack" onsubmit={ask}>
						<div class="grid g2">
							<div class="field"><label for="mt">What do you need help with?</label><input id="mt" required minlength="2" maxlength="120" bind:value={topic} placeholder="Our API calls fail after deploying" /></div>
							<div class="field"><label for="ml">Where are you? <span class="hint">Optional</span></label><input id="ml" maxlength="120" bind:value={location} placeholder="Table 4, or Discord" /></div>
						</div>
						<div class="field"><label for="md">More detail <span class="hint">Optional</span></label><textarea id="md" rows="2" maxlength="1000" bind:value={details}></textarea></div>
						<div><button class="btn pri" type="submit" disabled={busy || topic.trim().length < 2}>Ask for a mentor</button></div>
					</form>
				{/if}
			</div>
		</section>
	{/if}
{/if}

<style>
	.intro { margin-bottom: 16px; }
	.intro .h3 { margin: 0 0 4px; }
	.intro p { margin: 0; }
	.qgrid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
	.quests { list-style: none; margin: 0; padding: 4px 20px; }
	.quests > li { padding: 14px 0; border-bottom: 1px solid var(--line); }
	.quests > li:last-child { border-bottom: 0; }
	.qrow { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
	.qrow .grow { flex: 1 1 12em; display: flex; flex-direction: column; gap: 2px; }
	.pts { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--skyl); color: var(--link); font-weight: 600; font-size: 14px; }
	.claim { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; margin-top: 12px; padding-left: 52px; }
	.claim .row { grid-column: 1 / -1; }
	.claim .field { margin: 0; }
	.board { padding-block: 16px; }
	.board .h4 { margin: 0 0 10px; font-size: 16px; }
	.board ol { margin: 0; padding: 0 0 0 1.2em; display: flex; flex-direction: column; gap: 8px; }
	.board li > span { margin-right: 8px; }
	.board li { display: list-item; }
	.board li b { float: right; }
	.waiting { display: flex; align-items: center; gap: 12px 16px; flex-wrap: wrap; }
	.waiting .grow { flex: 1 1 16em; display: flex; flex-direction: column; gap: 3px; }
	@media (max-width: 760px) {
		.claim { grid-template-columns: minmax(0, 1fr); padding-left: 0; }
	}
</style>
