<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import type { TeamSubmission, UwlEvent } from '$lib/types';

	let { e, onchange }: { e: UwlEvent; onchange?: () => void } = $props();
	let current = $state<TeamSubmission | null>(null);
	let title = $state('');
	let tagline = $state('');
	let description = $state('');
	let repository = $state('');
	let demo = $state('');
	let technologies = $state('');
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let message = $state('');
	const open = $derived(Date.now() < Date.parse(e.submission_deadline ?? e.ends_at));

	onMount(async () => {
		try { await load(); }
		catch (x) { error = errText(x); }
		finally { loading = false; }
	});

	async function load() {
		current = await api.myTeamSubmission(e.id);
		if (current) {
			title = current.title;
			tagline = current.tagline;
			description = current.description;
			repository = current.repository_url;
			demo = current.demo_url;
			technologies = current.technologies.join(', ');
		}
	}

	async function save(submit: boolean) {
		busy = true;
		error = '';
		message = '';
		try {
			await api.saveTeamSubmission(e.id, {
				title: title.trim(), tagline: tagline.trim(), description: description.trim(),
				repository_url: repository.trim(), demo_url: demo.trim(),
				technologies: technologies.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 12)
			}, submit);
			await load();
			onchange?.();
			message = submit ? 'Project submitted to the event showcase.' : 'Draft saved.';
		} catch (x) { error = errText(x); }
		finally { busy = false; }
	}
</script>

<section class="card stack" aria-labelledby="project-heading">
	<div>
		<div class="row"><h3 class="h3 grow" id="project-heading">Project submission</h3>
			{#if current}<span class="tag {current.status === 'submitted' ? 'ok' : 'grey'}">{current.status === 'submitted' ? 'Submitted' : 'Draft'}</span>{/if}
		</div>
		<p class="small muted">Share your project title, pitch, links and technologies. Submitted projects appear in the public showcase.</p>
	</div>
	{#if loading}
		<p class="muted small" role="status">Loading project…</p>
	{:else if open}
		<form class="stack" onsubmit={(event) => { event.preventDefault(); save(true); }}>
			<div class="grid g2">
				<div class="field"><label for="project-title">Project title</label><input id="project-title" required minlength="2" maxlength="100" bind:value={title} /></div>
				<div class="field"><label for="project-tagline">Short pitch</label><input id="project-tagline" required minlength="5" maxlength="180" bind:value={tagline} placeholder="What does it do?" /></div>
			</div>
			<div class="field"><label for="project-description">About the project <span class="hint">Optional</span></label><textarea id="project-description" rows="4" maxlength="3000" bind:value={description}></textarea></div>
			<div class="grid g2">
				<div class="field"><label for="project-repository">Repository link <span class="hint">Optional, HTTPS</span></label><input id="project-repository" type="url" inputmode="url" placeholder="https://github.com/…" bind:value={repository} /></div>
				<div class="field"><label for="project-demo">Demo link <span class="hint">Optional, HTTPS</span></label><input id="project-demo" type="url" inputmode="url" placeholder="https://…" bind:value={demo} /></div>
			</div>
			<div class="field"><label for="project-tech">Technologies <span class="hint">Comma separated, up to 12</span></label><input id="project-tech" maxlength="600" bind:value={technologies} placeholder="Svelte, Supabase, TypeScript" /></div>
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
