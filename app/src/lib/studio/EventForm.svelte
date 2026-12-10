<script lang="ts">
	import { untrack } from 'svelte';
	// Create and edit form for an event. There is no price field: every event on UWL Events is free.
	import * as api from '$lib/api';
	import { canPublishFor, isAdmin, myHostIds } from '$lib/auth.svelte';
	import { MODES, TYPES, TYPE_KEYS, isCompetition } from '$lib/eventTypes';
	import { isoToLondonInput, londonInputToISO } from '$lib/format';
	import type { AgendaItem, EventMode, EventType, Faq, Host, Speaker, UwlEvent } from '$lib/types';
	import { dayCount } from '$lib/ticketDesign';
	import { isUniversityMode, organisationName } from '$lib/siteConfig';

	type Mode = 'create' | 'edit';
	let {
		initial = null,
		mode = 'create',
		onsave
	}: {
		initial?: UwlEvent | null;
		mode?: Mode;
		onsave: (input: api.EventInput, intent: 'draft' | 'publish' | 'save') => Promise<void>;
	} = $props();

	const i = untrack(() => initial);
	let title = $state(i?.title ?? '');
	let summary = $state(i?.summary ?? '');
	let about = $state(i?.about ?? '');
	let type = $state<EventType>(i?.type ?? 'workshop');
	let host_id = $state(i?.host_id ?? '');
	let cohost_id = $state(i?.cohost_id ?? '');
	let starts = $state(isoToLondonInput(i?.starts_at));
	let ends = $state(isoToLondonInput(i?.ends_at));
	let venue = $state(i?.venue ?? '');
	let evMode = $state<EventMode>(i?.mode ?? 'in_person');
	let capacity = $state(i?.capacity ?? 50);
	let requires_approval = $state(i?.requires_approval ?? false);
	let auto_approve_uwl = $state(isUniversityMode && (i?.auto_approve_uwl ?? true));
	let skills = $state((i?.skills ?? []).join(', '));
	let agenda = $state<AgendaItem[]>($state.snapshot(i?.agenda ?? []));
	let speakers = $state<Speaker[]>($state.snapshot(i?.speakers ?? []));
	let faqs = $state<Faq[]>($state.snapshot(i?.faqs ?? []));
	// Multi-day events let each agenda item say which day it's on.
	const days = $derived.by(() => {
		const s = londonInputToISO(starts), e = londonInputToISO(ends);
		return s && e && Date.parse(e) > Date.parse(s) ? Math.min(dayCount(s, e), 14) : 1;
	});

	let hostList = $state<Host[]>([]);
	let busy = $state(false);
	let error = $state('');

	$effect(() => {
		api.hosts().then((h) => {
			hostList = h;
			const mine = isAdmin() ? h : h.filter((x) => myHostIds().includes(x.id));
			if (!host_id) {
				host_id = (!isUniversityMode ? mine.find((host) => host.name === organisationName)?.id : undefined)
					?? mine[0]?.id
					?? h.find((host) => host.name === 'Independent')?.id
					?? '';
			}
		});
	});

	const myHosts = $derived(isAdmin() ? hostList : hostList.filter((h) => h.name === 'Independent' || myHostIds().includes(h.id) || h.id === initial?.host_id));
	const canPublish = $derived(canPublishFor(host_id));

	function build(): api.EventInput | null {
		error = '';
		const s = londonInputToISO(starts);
		const e = londonInputToISO(ends);
		if (title.trim().length < 3) { error = 'Give the event a title of at least 3 characters.'; return null; }
		if (!host_id) { error = 'Choose who is hosting the event.'; return null; }
		if (!s || !e) { error = 'Set a start and end time.'; return null; }
		if (Date.parse(e) <= Date.parse(s)) { error = 'The end time must be after the start time.'; return null; }
		if (evMode !== 'online' && !venue.trim()) { error = 'Add a venue, or set the format to online.'; return null; }
		if (!(capacity >= 1 && capacity <= 20000)) { error = 'Capacity must be between 1 and 20,000.'; return null; }
		return {
			title: title.trim(),
			summary: summary.trim(),
			about: about.trim(),
			type,
			host_id,
			cohost_id: cohost_id && cohost_id !== host_id ? cohost_id : null,
			starts_at: s,
			ends_at: e,
			venue: evMode === 'online' ? venue.trim() || 'Online' : venue.trim(),
			mode: evMode,
			capacity: Math.round(capacity),
			requires_approval,
			auto_approve_uwl,
			skills: skills.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12),
			agenda: agenda.filter((a) => a.title.trim()).map((a) => ({
				time: a.time.trim(),
				title: a.title.trim(),
				...(days > 1 && a.day && a.day > 1 ? { day: Math.min(a.day, days) } : {})
			})),
			speakers: speakers.filter((p) => p.name.trim()).map((p) => ({ name: p.name.trim(), role: p.role.trim() })),
			// Only sent once the database has the column (supabase/27_event_faqs.sql) or the organiser adds one.
			...(i?.faqs !== undefined || faqs.some((f) => f.q.trim())
				? { faqs: faqs.filter((f) => f.q.trim() && f.a.trim()).map((f) => ({ q: f.q.trim(), a: f.a.trim() })) }
				: {})
		};
	}

	async function submit(intent: 'draft' | 'publish' | 'save') {
		const input = build();
		if (!input) return;
		busy = true;
		try {
			await onsave(input, intent);
		} catch (x) {
			error = (x as Error).message;
		} finally {
			busy = false;
		}
	}

	function onStart() {
		// Keep the end after the start when the organiser moves the start.
		const s = londonInputToISO(starts), e = londonInputToISO(ends);
		if (s && (!e || Date.parse(e) <= Date.parse(s))) ends = isoToLondonInput(new Date(Date.parse(s) + 2 * 36e5).toISOString());
	}
</script>

<form class="form" onsubmit={(e) => { e.preventDefault(); submit(mode === 'edit' ? 'save' : 'draft'); }}>
	<section class="card stack">
		<h2 class="h3">The basics</h2>
		<div class="field">
			<label for="t">Title</label>
			<input id="t" required minlength="3" maxlength="120" bind:value={title} placeholder="Intro to machine learning with Python" />
		</div>
		<div class="field">
			<label for="sum">Short summary <span class="hint">One line for cards and search. {200 - summary.length} characters left</span></label>
			<input id="sum" maxlength="200" bind:value={summary} />
		</div>
		<div class="field">
			<span class="lbl" id="type-l">Kind of event</span>
			<div class="chips" role="group" aria-labelledby="type-l">
				{#each TYPE_KEYS as k}
					<button class="chip" type="button" aria-pressed={type === k} onclick={() => (type = k)}>
						<i style="background:{TYPES[k].colour}"></i>{TYPES[k].name}
					</button>
				{/each}
			</div>
			{#if isCompetition(type) && mode === 'create'}
				<p class="hint">After you save, set the team size, checkpoints and judging criteria in the event’s <b>Competition setup</b> tab.</p>
			{/if}
		</div>
		<div class="grid g2">
			<div class="field">
				<label for="h">Hosted by <span class="hint">Choose Independent for an event not run by an organisation. It will need approval before publication.</span></label>
				<select id="h" bind:value={host_id} required>
					{#if !myHosts.length}<option value="">No hosts available</option>{/if}
					{#each myHosts as h}<option value={h.id}>{h.name}</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="ch">Co-host <span class="hint">Optional</span></label>
				<select id="ch" bind:value={cohost_id}>
					<option value="">None</option>
					{#each hostList.filter((h) => h.id !== host_id) as h}<option value={h.id}>{h.name}</option>{/each}
				</select>
			</div>
		</div>
	</section>

	<p class="hint">After saving, add an event banner or logo from the Images tab.</p>

	<section class="card stack">
		<h2 class="h3">When and where</h2>
		<div class="grid g2">
			<div class="field"><label for="s">Starts <span class="hint">UK time</span></label><input id="s" type="datetime-local" required bind:value={starts} onchange={onStart} /></div>
			<div class="field"><label for="e">Ends <span class="hint">UK time</span></label><input id="e" type="datetime-local" required bind:value={ends} /></div>
		</div>
		<div class="field">
			<span class="lbl">Format</span>
			<div class="seg" role="group" aria-label="Format">
				{#each Object.entries(MODES) as [k, v]}<button type="button" aria-pressed={evMode === k} onclick={() => (evMode = k as EventMode)}>{v}</button>{/each}
			</div>
		</div>
		<div class="field">
			<label for="v">{evMode === 'online' ? 'Joining details' : 'Venue'} <span class="hint">{evMode === 'online' ? 'Shown on the event page. Send private links by announcement instead.' : 'Room, building and campus'}</span></label>
			<input id="v" maxlength="200" bind:value={venue} placeholder={evMode === 'online' ? 'Online (link sent before the event)' : 'Room 2.14, St Mary’s Road, Ealing'} />
		</div>
	</section>

	<section class="card stack">
		<h2 class="h3">Tickets</h2>
		<p class="muted small">Every ticket is free.</p>
		<div class="field" style="max-width:220px">
			<label for="cap">Capacity</label>
			<input id="cap" type="number" min="1" max="20000" required bind:value={capacity} />
			<span class="hint">When it’s full, people join a waitlist and move up automatically.</span>
		</div>
		<label class="switch"><span><b>Confirm each place myself</b><small>People request a place and you confirm them.</small></span><input class="toggle" type="checkbox" bind:checked={requires_approval} /></label>
		{#if requires_approval && isUniversityMode}
			<label class="switch"><span><b>Confirm university students straight away</b><small>Other guests wait for organiser approval.</small></span><input class="toggle" type="checkbox" bind:checked={auto_approve_uwl} /></label>
		{/if}
	</section>

	<section class="card stack">
		<h2 class="h3">Details</h2>
		<div class="field">
			<label for="a">About this event <span class="hint">Leave a blank line between paragraphs</span></label>
			<textarea id="a" rows="7" maxlength="8000" bind:value={about}></textarea>
		</div>
		<div class="field">
			<label for="sk">Skills attendees will practise <span class="hint">Separate with commas. They appear on attendees’ skills records</span></label>
			<input id="sk" bind:value={skills} placeholder="Python, data analysis" />
		</div>

		<div class="field">
			<span class="lbl">Agenda <span class="hint">Optional</span></span>
			{#each agenda as a, n}
				<div class="pair" class:withday={days > 1}>
					{#if days > 1}
						<select aria-label="Day" value={a.day ?? 1} onchange={(ev) => (a.day = Number(ev.currentTarget.value))} class="d">
							{#each Array.from({ length: days }, (_, k) => k + 1) as d}<option value={d}>Day {d}</option>{/each}
						</select>
					{/if}
					<input aria-label="Time" placeholder="10:00" maxlength="20" bind:value={a.time} class="t" />
					<input aria-label="What happens" placeholder="Welcome and intros" maxlength="160" bind:value={a.title} />
					<button class="icon-btn" type="button" aria-label="Remove agenda item" onclick={() => agenda.splice(n, 1)}>✕</button>
				</div>
			{/each}
			<div><button class="btn sm" type="button" onclick={() => agenda.push({ time: '', title: '' })}>Add agenda item</button></div>
		</div>

		<div class="field">
			<span class="lbl">Speakers <span class="hint">Optional</span></span>
			{#each speakers as p, n}
				<div class="pair">
					<input aria-label="Name" placeholder="Name" maxlength="80" bind:value={p.name} />
					<input aria-label="Role" placeholder="Role and organisation" maxlength="120" bind:value={p.role} />
					<button class="icon-btn" type="button" aria-label="Remove speaker" onclick={() => speakers.splice(n, 1)}>✕</button>
				</div>
			{/each}
			<div><button class="btn sm" type="button" onclick={() => speakers.push({ name: '', role: '' })}>Add speaker</button></div>
		</div>

		<div class="field">
			<span class="lbl">Questions and answers <span class="hint">Optional. Shown to people with a ticket on the event’s home page</span></span>
			{#each faqs as f, n}
				<div class="faq">
					<input aria-label="Question {n + 1}" placeholder="Do I need to bring a laptop?" maxlength="200" bind:value={f.q} />
					<textarea aria-label="Answer {n + 1}" rows="2" maxlength="1000" placeholder="Yes. Bring a charger too." bind:value={f.a}></textarea>
					<button class="icon-btn" type="button" aria-label="Remove question {n + 1}" onclick={() => faqs.splice(n, 1)}>✕</button>
				</div>
			{/each}
			{#if faqs.length < 30}<div><button class="btn sm" type="button" onclick={() => faqs.push({ q: '', a: '' })}>Add a question</button></div>{/if}
		</div>
	</section>

	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}

	<div class="actions">
		{#if mode === 'create'}
			<button class="btn" type="submit" disabled={busy}>Save as draft</button>
			<button class="btn pri" type="button" disabled={busy} onclick={() => submit('publish')}>
				{canPublish ? 'Publish now' : 'Submit for approval'}
			</button>
		{:else}
			<button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
		{/if}
	</div>
</form>

<style>
	.form { display: flex; flex-direction: column; gap: 16px; max-width: 820px; }
	.chip i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
	.pair { display: grid; grid-template-columns: 1fr 2fr auto; gap: 8px; margin-bottom: 8px; }
	.pair .t { max-width: 140px; }
	.pair.withday { grid-template-columns: auto 1fr 2fr auto; }
	.faq { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
	.faq textarea { grid-column: 1; }
	.faq .icon-btn { grid-column: 2; grid-row: 1; }
	.actions { display: flex; gap: 10px; justify-content: flex-end; position: sticky; bottom: 0; padding: 14px 0; background: linear-gradient(transparent, var(--bg) 30%); }
	.switch span { display: flex; flex-direction: column; }
	.switch small { color: var(--mute); }
	@media (max-width: 560px) {
		.actions { justify-content: stretch; }
		.actions .btn { flex: 1; white-space: normal; }
	}
</style>
