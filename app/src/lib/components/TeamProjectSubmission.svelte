<script lang="ts">
	// The team's project. Drafts can be incomplete; submitting needs every required field, which the database
	// checks too (44_leaderboard_phases_and_submissions.sql). The repository is checked with GitHub's or
	// GitLab's public API: if it can't be opened, the team is warned and can still submit, and judges see the warning.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { HTTPS_RE, REPO_RE, repoIsPublic } from '$lib/projectLinks';
	import type { TeamSubmission, Track, UwlEvent } from '$lib/types';

	let { e, onchange }: { e: UwlEvent; onchange?: () => void } = $props();
	let current = $state<TeamSubmission | null>(null);
	let tracks = $state<Track[]>([]);
	let trackId = $state('');
	let title = $state('');
	let tagline = $state('');
	let description = $state('');
	let repository = $state('');
	let demo = $state('');
	let live = $state('');
	let technologies = $state('');
	let repoWarn = $state(false);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');
	// Errors show once someone tries to save or submit, then update as they type.
	let tried = $state<'draft' | 'submit' | null>(null);
	const open = $derived(Date.now() < Date.parse(e.submission_deadline ?? e.ends_at));
	const mainTracks = $derived(tracks.filter((t) => t.kind === 'main'));
	const liveOptional = $derived(!!mainTracks.find((t) => t.id === trackId)?.live_url_optional);

	type Field = 'track' | 'title' | 'tagline' | 'description' | 'repository' | 'demo' | 'live';
	const FIELDS: { key: Field; id: string; label: string }[] = [
		{ key: 'track', id: 'project-track', label: 'Track' },
		{ key: 'title', id: 'project-title', label: 'Project title' },
		{ key: 'tagline', id: 'project-tagline', label: 'One-line pitch' },
		{ key: 'description', id: 'project-description', label: 'Description' },
		{ key: 'repository', id: 'project-repository', label: 'Public repository link' },
		{ key: 'demo', id: 'project-demo', label: 'Demo video' },
		{ key: 'live', id: 'project-live', label: 'Live link' }
	];
	const MIN_DESC = 100;
	const MAX_PITCH = 120;

	function problems(full: boolean): Partial<Record<Field, string>> {
		const p: Partial<Record<Field, string>> = {};
		const d = description.trim().length;
		if (full) {
			if (mainTracks.length && !trackId) p.track = 'Choose your track.';
			if (title.trim().length < 2) p.title = 'Add a project title.';
			if (tagline.trim().length < 5) p.tagline = 'Add a one-line pitch of at least 5 characters.';
			if (d < MIN_DESC) p.description = d ? `Write at least ${MIN_DESC} characters: ${MIN_DESC - d} to go.` : `Add a description of at least ${MIN_DESC} characters.`;
			if (!repository.trim()) p.repository = 'Add a link to your public repository.';
			if (!demo.trim()) p.demo = 'Add a link to your demo video.';
			if (!liveOptional && !live.trim()) p.live = 'Add a link where judges can try your project.';
		}
		if (tagline.trim().length > MAX_PITCH) p.tagline = `Keep the pitch to ${MAX_PITCH} characters.`;
		if (repository.trim() && !REPO_RE.test(repository.trim())) p.repository = 'Use a link to a GitHub or GitLab repository, like https://github.com/team/project.';
		if (demo.trim() && !HTTPS_RE.test(demo.trim())) p.demo = 'Use a full link starting with https://.';
		if (live.trim() && !HTTPS_RE.test(live.trim())) p.live = 'Use a full link starting with https://.';
		return p;
	}
	const errs = $derived(tried ? problems(tried === 'submit') : {});
	const errList = $derived(FIELDS.filter((f) => errs[f.key]));

	onMount(async () => {
		try { await load(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function load() {
		const [sub, trs, state] = await Promise.all([
			api.myTeamSubmission(e.id), api.tracks(e.id).catch(() => [] as Track[]), api.myTeamState(e.id).catch(() => null)
		]);
		current = sub;
		tracks = trs;
		const mains = trs.filter((t) => t.kind === 'main');
		// The team's track, if its leader chose one.
		trackId = sub?.track_id ?? mains.find((t) => state?.tracks.includes(t.id))?.id ?? (mains.length === 1 ? mains[0].id : '');
		if (sub) {
			title = sub.title;
			tagline = sub.tagline;
			description = sub.description;
			repository = sub.repository_url;
			demo = sub.demo_url;
			live = sub.live_url ?? '';
			technologies = sub.technologies.join(', ');
			repoWarn = !!sub.repo_unreachable;
		}
	}

	async function save(submit: boolean) {
		error = '';
		message = '';
		tried = submit ? 'submit' : 'draft';
		if (Object.keys(problems(submit)).length) return;
		busy = true;
		try {
			const repo = repository.trim();
			if (repo) repoWarn = (await repoIsPublic(repo)) === false;
			await api.saveTeamSubmission(e.id, {
				track_id: trackId || null, title: title.trim(), tagline: tagline.trim(), description: description.trim(),
				repository_url: repo, demo_url: demo.trim(), live_url: live.trim(), repo_unreachable: repoWarn,
				technologies: technologies.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 12)
			}, submit);
			await load();
			tried = null;
			onchange?.();
			message = submit ? 'Project submitted. Judges will see it when judging opens.' : 'Draft saved.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}

	// aria-describedby for a field: its hint plus its error, if any.
	const describe = (key: Field, hint = true) => [hint ? `${key}-hint` : '', errs[key] ? `${key}-err` : ''].filter(Boolean).join(' ') || undefined;
</script>

<section class="card stack" aria-labelledby="project-heading">
	<div>
		<div class="row"><h3 class="h3 grow" id="project-heading">Project submission</h3>
			{#if current}<span class="tag {current.status === 'submitted' ? 'ok' : 'grey'}">{current.status === 'submitted' ? 'Submitted' : 'Draft'}</span>{/if}
		</div>
		<p class="small muted">Everything marked required is needed to submit. Save a draft at any time. Submitted projects go to the judges and the public showcase.</p>
	</div>
	{#if loading}
		<p class="muted small" role="status">Loading project…</p>
	{:else if open}
		<form class="stack" novalidate onsubmit={(event) => { event.preventDefault(); save(true); }}>
			{#if errList.length}
				<div class="notice bad summary" role="alert">
					<b>{tried === 'submit' ? 'Before you submit, fix these:' : 'Fix these to save:'}</b>
					<ul>{#each errList as f (f.key)}<li><a href="#{f.id}">{f.label}</a>: {errs[f.key]}</li>{/each}</ul>
				</div>
			{/if}

			{#if mainTracks.length}
				<div class="field">
					<label for="project-track">Track <span class="req">Required</span></label>
					<select id="project-track" bind:value={trackId} aria-invalid={!!errs.track} aria-describedby={describe('track', false)}>
						<option value="">Choose a track</option>
						{#each mainTracks as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
					</select>
					{#if errs.track}<p class="err" id="track-err">{errs.track}</p>{/if}
				</div>
			{/if}

			<div class="field">
				<label for="project-title">Project title <span class="req">Required</span></label>
				<input id="project-title" maxlength="100" bind:value={title} aria-invalid={!!errs.title} aria-describedby={describe('title', false)} />
				{#if errs.title}<p class="err" id="title-err">{errs.title}</p>{/if}
			</div>

			<div class="field">
				<label for="project-tagline">One-line pitch <span class="req">Required</span></label>
				<input id="project-tagline" maxlength={MAX_PITCH} bind:value={tagline} placeholder="What does it do, and for whom?" aria-invalid={!!errs.tagline} aria-describedby={describe('tagline')} />
				<p class="hint-line" id="tagline-hint">{tagline.trim().length} of {MAX_PITCH} characters</p>
				{#if errs.tagline}<p class="err" id="tagline-err">{errs.tagline}</p>{/if}
			</div>

			<div class="field">
				<label for="project-description">Description <span class="req">Required</span></label>
				<textarea id="project-description" rows="7" maxlength="3000" bind:value={description} aria-invalid={!!errs.description} aria-describedby={describe('description')}
					placeholder={'The problem: who has it, and why it matters.\nYour solution: what it does.\nHow it’s built: tools, data and services.\nHow it protects people’s data.'}></textarea>
				<p class="hint-line" id="description-hint">{description.trim().length < MIN_DESC ? `${description.trim().length} characters, at least ${MIN_DESC} needed` : `${description.trim().length} characters`}</p>
				{#if errs.description}<p class="err" id="description-err">{errs.description}</p>{/if}
			</div>

			<div class="field">
				<label for="project-repository">Public repository link <span class="req">Required</span></label>
				<input id="project-repository" type="url" inputmode="url" placeholder="https://github.com/your-team/project" bind:value={repository} oninput={() => (repoWarn = false)} aria-invalid={!!errs.repository} aria-describedby={describe('repository')} />
				<p class="hint-line" id="repository-hint">Must be public: judges will open it. GitHub or GitLab.</p>
				{#if errs.repository}<p class="err" id="repository-err">{errs.repository}</p>{/if}
				{#if repoWarn && !errs.repository}<p class="notice warn small" role="status">We can’t open this repo. Is it public? You can still submit, but judges need to see your code.</p>{/if}
			</div>

			<div class="field">
				<label for="project-demo">Demo video <span class="req">Required</span></label>
				<input id="project-demo" type="url" inputmode="url" placeholder="https://youtu.be/…" bind:value={demo} aria-invalid={!!errs.demo} aria-describedby={describe('demo')} />
				<p class="hint-line" id="demo-hint">A YouTube link (unlisted is fine), or a Loom, Google Drive or Vimeo link anyone can open.</p>
				{#if errs.demo}<p class="err" id="demo-err">{errs.demo}</p>{/if}
			</div>

			<div class="field">
				<label for="project-live">Live link {#if liveOptional}<span class="hint">Optional</span>{:else}<span class="req">Required</span>{/if}</label>
				<input id="project-live" type="url" inputmode="url" placeholder="https://…" bind:value={live} aria-invalid={!!errs.live} aria-describedby={describe('live')} />
				<p class="hint-line" id="live-hint">{liveOptional ? 'Optional for hardware: show it working in your video.' : 'Where judges can try your project, for example a deployed site.'}</p>
				{#if errs.live}<p class="err" id="live-err">{errs.live}</p>{/if}
			</div>

			<div class="field"><label for="project-tech">Technologies <span class="hint">Optional. Comma separated, up to 12</span></label><input id="project-tech" maxlength="600" bind:value={technologies} placeholder="Svelte, Supabase, TypeScript" /></div>
			<div class="row">
				<button class="btn" type="button" disabled={busy} onclick={() => save(false)}>Save draft</button>
				<button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : current?.status === 'submitted' ? 'Update submission' : 'Submit project'}</button>
			</div>
		</form>
	{:else}
		<p class="notice">The submission deadline has passed. Your {current?.status === 'submitted' ? 'submitted project is in the showcase.' : 'draft is saved but was not submitted.'}</p>
	{/if}
	{#if error}<p class="notice bad" role="alert">{error}</p>{/if}
	{#if message}<p class="notice ok" role="status">{message}</p>{/if}
</section>

<style>
	.req { font-weight: 400; font-size: 13px; color: var(--mute); margin-left: 4px; }
	.hint-line { margin: 4px 0 0; font-size: 13px; color: var(--mute); }
	.err { margin: 4px 0 0; font-size: 14px; color: var(--bad, #b42318); font-weight: 600; }
	.summary { display: block; }
	.summary ul { margin: 6px 0 0; padding-left: 18px; }
	.summary a { color: inherit; font-weight: 600; }
	[aria-invalid='true'] { border-color: var(--bad, #b42318); }
	.field .notice { margin-top: 8px; }
</style>
