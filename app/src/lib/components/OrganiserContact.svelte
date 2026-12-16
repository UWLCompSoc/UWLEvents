<script lang="ts">
	// A named person to ask, with a private question box. Answers come back here and by email.
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { safeUrl } from '$lib/competition';
	import { ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { contactEmail } from '$lib/siteConfig';
	import { toast } from '$lib/toast.svelte';
	import type { EventQuestion, UwlEvent } from '$lib/types';
	import Avatar from './Avatar.svelte';

	type Person = { name: string; role: string; email: string };
	// `people` (HackUWL's organisers from lib/hackathon.ts) replaces the event's single contact.
	let { e, heading = 'Your organiser', id = 'contact', next = '', people }: { e: UwlEvent; heading?: string; id?: string; next?: string; people?: Person[] } = $props();

	let mine = $state<EventQuestion[]>([]);
	let text = $state('');
	let busy = $state(false);
	let available = $state(true);

	$effect(() => {
		const uid = auth.user?.id;
		if (!uid || e.contact_name === undefined) return;
		api.myEventQuestions(e.id, uid).then((q) => (mine = q)).catch(() => (available = false));
	});

	const email = $derived(e.contact_email || contactEmail);
	const discord = $derived(safeUrl(e.discord_invite));
	const name = $derived(e.contact_name || e.host?.name || 'The organisers');
	const canAsk = $derived(e.contact_name !== undefined && available);

	async function ask(ev: SubmitEvent) {
		ev.preventDefault();
		const q = text.trim();
		if (q.length < 5) { toast('Write a little more so the organiser can help', true); return; }
		busy = true;
		try {
			await api.askEventQuestion(e.id, q);
			text = '';
			mine = await api.myEventQuestions(e.id, auth.user!.id);
			toast('Question sent. You’ll get the answer here and by email.');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

<section class="sec" {id} aria-labelledby="{id}-h">
	<h2 class="h3" id="{id}-h">{heading}</h2>
	<div class="card contact">
		{#if people?.length}
			<ul class="people">
				{#each people as p (p.email)}
					<li class="who">
						<Avatar name={p.name} />
						<div>
							<b>{p.name}</b>
							<span class="note">{p.role}</span>
							<a href="mailto:{p.email}?subject={encodeURIComponent(e.title)}">{p.email}</a>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
		<div class="who">
			<Avatar name={name} />
			<div>
				<b>{name}</b>
				<span class="note">{e.contact_name ? `Organiser${e.host?.name ? `, ${e.host.name}` : ''}` : 'Event organisers'}</span>
			</div>
		</div>
		<ul class="ways">
			{#if email}<li><span class="k">Email</span><a href="mailto:{email}?subject={encodeURIComponent(e.title)}">{email}</a></li>{/if}
			{#if e.discord_handle}<li><span class="k">Discord</span><span>@{e.discord_handle.replace(/^@/, '')}</span></li>{/if}
			{#if discord}<li><span class="k">Community</span><a href={discord} target="_blank" rel="noopener noreferrer">Join the Discord server<span class="sr"> (opens in a new tab)</span></a></li>{/if}
		</ul>
		{/if}

		{#if canAsk}
			{#if auth.user}
				<form class="ask" onsubmit={ask}>
					<label for="{id}-q">Ask {people?.length ? 'the organisers' : e.contact_name ? e.contact_name.split(' ')[0] : 'the organiser'} a question <span class="hint">Only the organisers see it. The answer comes back here and by email.</span></label>
					<textarea id="{id}-q" rows="3" maxlength="1000" bind:value={text} placeholder="Is there step-free access to the venue?"></textarea>
					<div><button class="btn sm pri" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send question'}</button></div>
				</form>
			{:else}
				<p class="small"><a href="/signin?next={encodeURIComponent(next || `/events/${e.slug}`)}">Sign in</a> to ask the organiser a question privately.</p>
			{/if}
			{#if mine.length}
				<div class="mine">
					<h3 class="h5">Your questions</h3>
					<ul>
						{#each mine as q (q.id)}
							<li>
								<p class="q">{q.question}</p>
								{#if q.answer}<p class="a"><b>{e.contact_name?.split(' ')[0] || 'Organiser'}:</b> {q.answer}</p>
								{:else}<span class="tag grey">Waiting for an answer</span>{/if}
								<span class="note">Asked {ago(q.created_at)}</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		{/if}
	</div>
</section>

<style>
	.contact { display: flex; flex-direction: column; gap: 14px; }
	.who { display: flex; gap: 12px; align-items: center; }
	.who div { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
	.who a { overflow-wrap: anywhere; font-size: 14.5px; }
	.people { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; }
	.ways { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.ways li { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; font-size: 15px; }
	.ways .k { color: var(--mute); font-size: 14px; }
	.ways a { overflow-wrap: anywhere; }
	.ask { display: grid; gap: 8px; padding-top: 14px; border-top: 1px solid var(--line); }
	.ask label { font-weight: 600; }
	.ask .hint { display: block; }
	.mine { border-top: 1px solid var(--line); padding-top: 12px; }
	.h5 { font-size: 15px; font-weight: 600; margin: 0 0 6px; }
	.mine ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.mine li { display: grid; gap: 6px; justify-items: start; padding: 12px 14px; border-radius: var(--r-sm); background: var(--surf); }
	.mine p { margin: 0; white-space: pre-line; }
	.q { font-weight: 500; }
	.a { color: var(--ink); }
	@media (max-width: 420px) { .ways li { grid-template-columns: 1fr; gap: 0; } }
</style>
