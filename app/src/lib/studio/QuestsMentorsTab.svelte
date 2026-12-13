<script lang="ts">
	// Side quests (with claims to review) and the mentor help queue for one hackathon.
	import { onDestroy, onMount } from 'svelte';
	import * as api from '$lib/api';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { MentorRequest, Quest, QuestClaim, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();

	type Draft = { id: string | null; title: string; description: string; points: number };
	let quests = $state<Draft[]>([]);
	let claims = $state<QuestClaim[]>([]);
	let queue = $state<MentorRequest[]>([]);
	let mentorName = $state<Record<string, string>>({});
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');

	const toDraft = (q: Quest): Draft => ({ id: q.id, title: q.title, description: q.description, points: q.points });
	const pending = $derived(claims.filter((c) => c.status === 'pending'));
	const reviewed = $derived(claims.filter((c) => c.status !== 'pending').slice(0, 12));
	const waiting = $derived(queue.filter((r) => r.status === 'open').length);

	async function loadQueue() {
		queue = await api.mentorRequests(e.id);
		for (const r of queue) mentorName[r.id] ??= r.mentor_name;
	}
	async function load() {
		const [q, c] = await Promise.all([api.questsForMe(e.id), api.questClaims(e.id), loadQueue()]);
		quests = q.map(toDraft);
		claims = c;
	}
	let timer: ReturnType<typeof setInterval> | undefined;
	onMount(async () => {
		try { await load(); } catch (x) { error = errText(x); } finally { loading = false; }
		// The queue changes quickly during an event.
		timer = setInterval(() => { if (!document.hidden) loadQueue().catch(() => {}); }, 20_000);
	});
	onDestroy(() => clearInterval(timer));

	async function saveQuest(q: Draft, i: number) {
		if (q.title.trim().length < 2) { toast('Give the quest a title', true); return; }
		busy = true;
		try {
			q.id = await api.saveQuest(e.id, q.id, q.title.trim(), q.description.trim(), Math.round(q.points) || 10, i);
			toast('Quest saved');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	async function removeQuest(q: Draft) {
		if (q.id && !confirm(`Delete “${q.title}”? Claims for it are deleted too.`)) return;
		busy = true;
		try {
			if (q.id) await api.deleteQuest(q.id);
			quests = quests.filter((x) => x !== q);
			claims = claims.filter((c) => c.quest_id !== q.id);
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	async function review(c: QuestClaim, approve: boolean) {
		busy = true;
		try { await api.reviewQuestClaim(c.id, approve); claims = await api.questClaims(e.id); }
		catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
	async function setRequest(r: MentorRequest, status: 'open' | 'claimed' | 'resolved') {
		busy = true;
		try { await api.updateMentorRequest(r.id, status, status === 'open' ? '' : (mentorName[r.id] ?? '').trim()); await loadQueue(); }
		catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

{#if error}<p class="notice bad" role="alert">{error}</p>
{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading quests and mentor requests</p>
{:else}
<div class="stack">
	<section class="card stack" aria-labelledby="mq-h">
		<div class="head">
			<div><h2 class="h3" id="mq-h">Mentor queue</h2><p class="small muted">Confirmed attendees ask for help from their hackathon home. This list refreshes every 20 seconds.</p></div>
			<span class="tag {waiting ? 'warn' : 'ok'}" aria-live="polite">{waiting ? `${waiting} waiting` : 'Nobody waiting'}</span>
		</div>
		{#if !queue.length}
			<p class="empty">No requests yet.</p>
		{:else}
			<ul class="list">
				{#each queue as r (r.id)}
					<li class="req" class:done={r.status === 'resolved' || r.status === 'cancelled'}>
						<div class="grow">
							<b>{r.topic}</b>
							<span class="note">{r.requester_name}{r.team_name ? ` · ${r.team_name}` : ''}{r.location ? ` · ${r.location}` : ''} · {ago(r.created_at)}</span>
							{#if r.details}<p class="small">{r.details}</p>{/if}
						</div>
						<div class="acts">
							{#if r.status === 'open'}
								<input aria-label="Mentor for {r.topic}" placeholder="Mentor’s name" maxlength="120" bind:value={mentorName[r.id]} />
								<button class="btn sm pri" type="button" disabled={busy} onclick={() => setRequest(r, 'claimed')}>Assign</button>
							{:else if r.status === 'claimed'}
								<span class="tag">With {r.mentor_name || 'a mentor'}</span>
								<button class="btn sm" type="button" disabled={busy} onclick={() => setRequest(r, 'resolved')}>Mark resolved</button>
								<button class="btn sm ghost" type="button" disabled={busy} onclick={() => setRequest(r, 'open')}>Back to queue</button>
							{:else}
								<span class="tag grey">{r.status === 'resolved' ? 'Resolved' : 'Cancelled'}</span>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card stack" aria-labelledby="qc-h">
		<div class="head">
			<div><h2 class="h3" id="qc-h">Quest claims</h2><p class="small muted">Approve a claim to give the team its points. Rejected teams can claim again.</p></div>
			{#if pending.length}<span class="tag warn">{pending.length} to review</span>{/if}
		</div>
		{#if !claims.length}
			<p class="empty">No claims yet.</p>
		{:else}
			<ul class="list">
				{#each [...pending, ...reviewed] as c (c.id)}
					<li class="req">
						<div class="grow">
							<b>{c.team_name}</b> <span class="note">claimed “{c.quest_title}” · {c.points} points · {ago(c.created_at)}</span>
							{#if c.note}<p class="small">{c.note}</p>{/if}
							{#if c.proof_url}<a class="small" href={c.proof_url} target="_blank" rel="noopener noreferrer">Open proof<span class="sr"> (opens in a new tab)</span></a>{/if}
						</div>
						<div class="acts">
							{#if c.status === 'pending'}
								<button class="btn sm pri" type="button" disabled={busy} onclick={() => review(c, true)}>Approve</button>
								<button class="btn sm ghost" type="button" disabled={busy} onclick={() => review(c, false)}>Reject</button>
							{:else}
								<span class="tag {c.status === 'approved' ? 'ok' : 'grey'}">{c.status === 'approved' ? 'Approved' : 'Rejected'}</span>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card stack" aria-labelledby="qs-h">
		<div><h2 class="h3" id="qs-h">Side quests</h2><p class="small muted">Small optional challenges that keep teams moving, like “Talk to a mentor” or “Deploy a live demo”. Teams see them on their hackathon home.</p></div>
		{#each quests as q, i (q.id ?? `new-${i}`)}
			<div class="quest">
				<div class="field grow"><label for="qt-{i}">Quest</label><input id="qt-{i}" maxlength="120" bind:value={q.title} placeholder="Deploy a live demo" /></div>
				<div class="field pts"><label for="qp-{i}">Points</label><input id="qp-{i}" type="number" min="1" max="100" bind:value={q.points} /></div>
				<div class="field full"><label for="qd-{i}">What counts <span class="hint">Optional</span></label><input id="qd-{i}" maxlength="600" bind:value={q.description} placeholder="A public link judges can open" /></div>
				<div class="row full">
					<button class="btn sm pri" type="button" disabled={busy} onclick={() => saveQuest(q, i)}>{q.id ? 'Save' : 'Add quest'}</button>
					<button class="btn sm ghost" type="button" disabled={busy} onclick={() => removeQuest(q)}>{q.id ? 'Delete' : 'Cancel'}</button>
				</div>
			</div>
		{:else}
			<p class="empty">No quests yet.</p>
		{/each}
		<div><button class="btn sm" type="button" onclick={() => (quests = [...quests, { id: null, title: '', description: '', points: 10 }])}>Add a quest</button></div>
	</section>
</div>
{/if}

<style>
	.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
	.head .h3 { margin: 0 0 4px; }
	.list { list-style: none; margin: 0; padding: 0; }
	.req { display: flex; gap: 12px 16px; align-items: center; padding: 14px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
	.req:last-child { border-bottom: 0; }
	.req .grow { flex: 1 1 20em; display: flex; flex-direction: column; gap: 3px; }
	.req .grow p { margin: 2px 0 0; }
	.req.done { opacity: 0.7; }
	.acts { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
	.acts input { width: 11em; }
	.quest { display: grid; grid-template-columns: minmax(0, 1fr) 7em; gap: 10px 12px; padding: 14px 0; border-bottom: 1px solid var(--line); }
	.quest .full { grid-column: 1 / -1; }
	.quest .field { margin: 0; }
</style>
