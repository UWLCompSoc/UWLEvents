<script lang="ts">
	// Anyone signed in can suggest an event. Organisers of the chosen host (or the events team) review it.
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { TYPES, TYPE_KEYS } from '$lib/eventTypes';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { platformName } from '$lib/siteConfig';
	import type { EventType, Host, MyProposal } from '$lib/types';

	let hosts = $state<Host[]>([]);
	let mine = $state<MyProposal[]>([]);
	let title = $state('');
	let type = $state<EventType>('workshop');
	let summary = $state('');
	let host = $state('');
	let when = $state('');
	let help = $state(false);
	let busy = $state(false);
	let sent = $state(false);
	let error = $state('');

	$effect(() => {
		if (!auth.ready) return;
		if (!auth.user) { goto('/signin?next=/propose', { replaceState: true }); return; }
		api.hosts().then((h) => (hosts = h)).catch(() => {});
		api.myProposals().then((m) => (mine = m)).catch(() => {});
	});

	const STATUS: Record<MyProposal['status'], [string, string]> = { new: ['Waiting for review', 'grey'], accepted: ['Accepted', 'ok'], declined: ['Not this time', 'grey'] };

	async function send(ev: SubmitEvent) {
		ev.preventDefault();
		error = '';
		busy = true;
		try {
			await api.submitProposal({ title: title.trim(), type, summary: summary.trim(), host_id: host || null, preferred_when: when.trim(), will_help: help });
			sent = true;
			title = summary = when = '';
			help = false;
			mine = await api.myProposals();
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<svelte:head><title>Propose an event · {platformName}</title></svelte:head>

<div class="wrap band narrow">
	<div class="page-h"><h1>Propose an event</h1><p>Got an idea for a workshop, talk or social? Tell us. Organisers read every idea and reply here.</p></div>

	{#if sent}
		<div class="notice ok" role="status">
			<div><b>Thanks, your idea has been sent.</b> You’ll see the reply below. <button class="btn xs ghost" type="button" onclick={() => (sent = false)}>Suggest another</button></div>
		</div>
	{:else}
		<form class="card stack" onsubmit={send}>
			<div class="field">
				<label for="pt">Event idea</label>
				<input id="pt" required minlength="3" maxlength="120" bind:value={title} placeholder="Intro to Rust for beginners" />
			</div>
			<div class="field">
				<span class="lbl" id="pk-l">Kind of event</span>
				<div class="chips" role="group" aria-labelledby="pk-l">
					{#each TYPE_KEYS as k}
						<button class="chip" type="button" aria-pressed={type === k} onclick={() => (type = k)}><i style="background:{TYPES[k].colour}"></i>{TYPES[k].name}</button>
					{/each}
				</div>
			</div>
			<div class="field">
				<label for="ps">What would happen, and who is it for? <span class="hint">{1500 - summary.length} characters left</span></label>
				<textarea id="ps" required minlength="10" maxlength="1500" rows="5" bind:value={summary}></textarea>
			</div>
			<div class="grid g2">
				<div class="field">
					<label for="ph">Who should run it? <span class="hint">Optional. Leave blank if you’re not sure</span></label>
					<select id="ph" bind:value={host}>
						<option value="">The events team can decide</option>
						{#each hosts as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
					</select>
				</div>
				<div class="field">
					<label for="pw">When would suit? <span class="hint">Optional</span></label>
					<input id="pw" maxlength="120" bind:value={when} placeholder="Spring term, a Wednesday afternoon" />
				</div>
			</div>
			<label class="check"><input type="checkbox" bind:checked={help} /> I’d like to help run it</label>
			{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
			<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send idea'}</button></div>
		</form>
	{/if}

	{#if mine.length}
		<section class="sec" aria-labelledby="mine-h">
			<h2 class="h3" id="mine-h">Your ideas</h2>
			<ul class="ideas">
				{#each mine as p (p.id)}
					<li>
						<div class="grow">
							<b>{p.title}</b>
							<span class="note">{TYPES[p.type]?.name ?? p.type}{p.host_name ? ` · for ${p.host_name}` : ''} · sent {ago(p.created_at)}</span>
							{#if p.reviewer_note}<p class="small reply">“{p.reviewer_note}”</p>{/if}
						</div>
						<span class="tag {STATUS[p.status][1]}">{STATUS[p.status][0]}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.narrow { max-width: 760px; }
	.chip i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
	.check { display: flex; gap: 10px; align-items: center; font-weight: 500; }
	.check input { width: 18px; height: 18px; accent-color: var(--blue); }
	.ideas { list-style: none; margin: 0; padding: 0; }
	.ideas li { display: flex; gap: 12px; align-items: flex-start; padding: 14px 0; border-bottom: 1px solid var(--line); }
	.ideas .grow { flex: 1; display: flex; flex-direction: column; gap: 3px; }
	.reply { margin: 4px 0 0; padding-left: 12px; border-left: 2px solid var(--line2); }
</style>
