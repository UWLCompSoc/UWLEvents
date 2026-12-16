<script lang="ts">
	import { untrack } from 'svelte';
	// Create and edit form for an event. There is no price field: every event on UWL Events is free.
	import * as api from '$lib/api';
	import { canPublishFor, isAdmin, myHostIds } from '$lib/auth.svelte';
	import { MODES, TYPES, TYPE_KEYS, isCompetition } from '$lib/eventTypes';
	import { isoToLondonInput, londonInputToISO } from '$lib/format';
	import type { AgendaItem, EventMode, EventPartner, EventType, Faq, Host, Perk, Speaker, UwlEvent } from '$lib/types';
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
	// Saved with the dates in one update, so moving the end earlier and the deadline with it passes the database check.
	let deadline = $state(isoToLondonInput(i?.submission_deadline));
	const showDeadline = $derived(isCompetition(type) || !!deadline);
	let venue = $state(i?.venue ?? '');
	let evMode = $state<EventMode>(i?.mode ?? 'in_person');
	let capacity = $state(i?.capacity ?? 50);
	let requires_approval = $state(i?.requires_approval ?? false);
	let auto_approve_uwl = $state(isUniversityMode && (i?.auto_approve_uwl ?? true));
	let skills = $state((i?.skills ?? []).join(', '));
	let agenda = $state<AgendaItem[]>($state.snapshot(i?.agenda ?? []));
	let speakers = $state<Speaker[]>($state.snapshot(i?.speakers ?? []));
	let faqs = $state<Faq[]>($state.snapshot(i?.faqs ?? []));
	let perks = $state<Perk[]>($state.snapshot(i?.perks ?? []).map((p) => ({ title: p.title, description: p.description ?? '', url: p.url ?? '' })));
	let contact_name = $state(i?.contact_name ?? '');
	let contact_email = $state(i?.contact_email ?? '');
	let discord_handle = $state(i?.discord_handle ?? '');
	let discord_invite = $state(i?.discord_invite ?? '');
	let partners = $state<EventPartner[]>([]);
	// Contact, Discord and perks need supabase/30_contact_and_partners.sql; only send them once the columns exist or are used.
	const hasContactCols = i?.contact_name !== undefined;
	// Multi-day events let each agenda item say which day it's on.
	const days = $derived.by(() => {
		const s = londonInputToISO(starts), e = londonInputToISO(ends);
		return s && e && Date.parse(e) > Date.parse(s) ? Math.min(dayCount(s, e), 14) : 1;
	});

	let hostList = $state<Host[]>([]);
	let busy = $state(false);
	let error = $state('');
	let errorEl = $state<HTMLElement | null>(null);
	// Bring the message into view: the save bar sticks to the bottom, so it can sit off screen.
	$effect(() => { if (error && errorEl) errorEl.scrollIntoView({ block: 'center' }); });

	$effect(() => {
		if (i?.id) api.eventPartners(i.id).then((p) => (partners = p)).catch(() => {});
	});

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
		const d = deadline ? londonInputToISO(deadline) : null;
		if (d && Date.parse(d) > Date.parse(e)) { error = 'Submissions close after the event ends. Move the submission deadline to the end time or earlier.'; return null; }
		if (evMode !== 'online' && !venue.trim()) { error = 'Add a venue, or set the format to online.'; return null; }
		if (!(capacity >= 1 && capacity <= 20000)) { error = 'Capacity must be between 1 and 20,000.'; return null; }
		const ce = contact_email.trim(), di = discord_invite.trim();
		if (ce && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ce)) { error = 'Enter a valid contact email address.'; return null; }
		if (di && !/^https:\/\/(www\.)?(discord\.gg|discord\.com)\/\S+$/i.test(di)) { error = 'The Discord invite should be a discord.gg or discord.com link.'; return null; }
		if (agenda.some((a) => a.replay_url?.trim() && !/^https:\/\/\S+$/i.test(a.replay_url.trim()))) { error = 'Replay links must start with https://'; return null; }
		if (perks.some((p) => p.url?.trim() && !/^https:\/\/\S+$/i.test(p.url.trim()))) { error = 'Perk links must start with https://'; return null; }
		const useContact = hasContactCols || !!(contact_name.trim() || ce || discord_handle.trim() || di || perks.some((p) => p.title.trim()));
		return {
			title: title.trim(),
			summary: summary.trim(),
			about: about.trim(),
			type,
			host_id,
			cohost_id: cohost_id && cohost_id !== host_id ? cohost_id : null,
			starts_at: s,
			ends_at: e,
			...(showDeadline || i?.submission_deadline ? { submission_deadline: d } : {}),
			venue: evMode === 'online' ? venue.trim() || 'Online' : venue.trim(),
			mode: evMode,
			capacity: Math.round(capacity),
			requires_approval,
			auto_approve_uwl,
			skills: skills.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12),
			agenda: agenda.filter((a) => a.title.trim()).map((a) => ({
				time: a.time.trim(),
				title: a.title.trim(),
				...(days > 1 && a.day && a.day > 1 ? { day: Math.min(a.day, days) } : {}),
				...(a.speaker?.trim() ? { speaker: a.speaker.trim() } : {}),
				...(a.partner_id ? { partner_id: a.partner_id } : {}),
				...(a.replay_url?.trim() ? { replay_url: a.replay_url.trim() } : {})
			})),
			...(useContact ? {
				contact_name: contact_name.trim() || null,
				contact_email: ce || null,
				discord_handle: discord_handle.trim() || null,
				discord_invite: di || null,
				perks: perks.filter((p) => p.title.trim()).slice(0, 12).map((p) => ({
					title: p.title.trim(),
					...(p.description?.trim() ? { description: p.description.trim() } : {}),
					...(p.url?.trim() ? { url: p.url.trim() } : {})
				}))
			} : {}),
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
		{#if showDeadline}
			<div class="grid g2">
				<div class="field"><label for="sdl">Submissions close <span class="hint">UK time. Optional. Must be no later than the end</span></label><input id="sdl" type="datetime-local" bind:value={deadline} /></div>
			</div>
		{/if}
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
				<div class="session">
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
					<details class="more" open={!!(a.speaker || a.partner_id || a.replay_url)}>
						<summary>Session details <span class="hint">Speaker, partner and replay. Optional</span></summary>
						<div class="grid g3">
							<input aria-label="Session {n + 1} speaker" placeholder="Speaker" maxlength="120" bind:value={a.speaker} />
							<select aria-label="Session {n + 1} partner" bind:value={a.partner_id} disabled={!partners.length}>
								<option value={undefined}>{partners.length ? 'No partner' : mode === 'edit' ? 'Add partners in the Partners tab' : 'Partners can be added after saving'}</option>
								{#each partners as p (p.partner_id)}<option value={p.partner_id}>{p.partner.name}</option>{/each}
							</select>
							<input aria-label="Session {n + 1} replay link" type="url" placeholder="Replay link (after the session)" maxlength="300" bind:value={a.replay_url} />
						</div>
					</details>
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

	<section class="card stack">
		<div>
			<h2 class="h3">Contact and community</h2>
			<p class="muted small">A named person people can ask, shown on the event page. Questions arrive privately in the Questions tab.</p>
		</div>
		<div class="grid g2">
			<div class="field"><label for="cn">Organiser contact name <span class="hint">e.g. Sam Patel, Events lead</span></label><input id="cn" maxlength="80" bind:value={contact_name} /></div>
			<div class="field"><label for="cem">Contact email <span class="hint">Optional. Shown publicly</span></label><input id="cem" type="email" maxlength="200" bind:value={contact_email} /></div>
		</div>
		<div class="grid g2">
			<div class="field"><label for="dinv">Discord invite link <span class="hint">Optional. discord.gg/… link for the event server</span></label><input id="dinv" type="url" maxlength="200" placeholder="https://discord.gg/" bind:value={discord_invite} /></div>
			<div class="field"><label for="dh">Organiser’s Discord name <span class="hint">Optional</span></label><input id="dh" maxlength="60" placeholder="e.g. sam.events" bind:value={discord_handle} /></div>
		</div>
		<div class="field">
			<span class="lbl">Perks for participants <span class="hint">Optional. Credits, tools or offers from partners. Shown on the hackathon home</span></span>
			{#each perks as p, n}
				<div class="perk">
					<input aria-label="Perk {n + 1} title" placeholder="£100 cloud credits" maxlength="100" bind:value={p.title} />
					<input aria-label="Perk {n + 1} link" type="url" placeholder="https:// link to claim (optional)" maxlength="300" bind:value={p.url} />
					<button class="icon-btn" type="button" aria-label="Remove perk {n + 1}" onclick={() => perks.splice(n, 1)}>✕</button>
					<input aria-label="Perk {n + 1} details" placeholder="How to claim it (optional)" maxlength="300" bind:value={p.description} class="wide" />
				</div>
			{/each}
			{#if perks.length < 12}<div><button class="btn sm" type="button" onclick={() => perks.push({ title: '', description: '', url: '' })}>Add a perk</button></div>{/if}
		</div>
	</section>

	{#if error}<p class="notice bad" role="alert" bind:this={errorEl}>{error}</p>{/if}

	<div class="actions savebar">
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
	.session { padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid var(--line); }
	.session .pair { margin-bottom: 6px; }
	.more summary { cursor: pointer; font-size: 13.5px; font-weight: 600; color: var(--link); padding: 4px 0; }
	.more summary .hint { display: inline; margin-left: 6px; font-weight: 400; }
	.more .grid { margin-top: 8px; gap: 8px; }
	.perk { display: grid; grid-template-columns: 1fr 1fr auto; gap: 8px; margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
	.perk .wide { grid-column: 1 / 3; }
	.faq { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
	.faq textarea { grid-column: 1; }
	.faq .icon-btn { grid-column: 2; grid-row: 1; }
	.actions { display: flex; gap: 10px; justify-content: flex-end; position: sticky; bottom: 0; padding: 14px 0; background: linear-gradient(transparent, var(--bg) 30%); pointer-events: none; }
	.actions > :global(*) { pointer-events: auto; }
	/* Keep a focused field clear of the sticky save bar (WCAG 2.4.11). */
	:global(html:has(.savebar)) { scroll-padding-bottom: 96px; }
	/* On phones the bar would cover a large share of the screen, so it sits at the end of the form instead. */
	@media (max-width: 640px) {
		.actions { position: static; background: none; }
		.actions > :global(.btn) { flex: 1; }
		:global(html:has(.savebar)) { scroll-padding-bottom: 0; }
	}
	.switch span { display: flex; flex-direction: column; }
	.switch small { color: var(--mute); }
	@media (max-width: 560px) {
		.perk { grid-template-columns: 1fr auto; }
		.perk input[type='url'] { grid-column: 1; grid-row: 2; }
		.perk .wide { grid-column: 1; }
		.actions { justify-content: stretch; }
		.actions .btn { flex: 1; white-space: normal; }
	}
</style>
