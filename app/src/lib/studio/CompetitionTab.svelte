<script lang="ts">
	// Each hackathon or competition sets its own rules here: nothing is hard-coded.
	import { untrack } from 'svelte';
	import * as api from '$lib/api';
	import { fDate, fTime, isoToLondonInput, londonInputToISO } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Checkpoint, Criterion, UwlEvent } from '$lib/types';

	let { e, onchange }: { e: UwlEvent; onchange: (ev: UwlEvent) => void } = $props();

	// ---- team size and deadline ----
	let teamSize = $state<number | null>(untrack(() => e.max_team_size));
	let deadline = $state(untrack(() => isoToLondonInput(e.submission_deadline)));
	let savingRules = $state(false);

	async function saveRules(ev: SubmitEvent) {
		ev.preventDefault();
		const d = deadline ? londonInputToISO(deadline) : null;
		if (teamSize != null && !(teamSize >= 1 && teamSize <= 20)) { toast('Team size must be between 1 and 20', true); return; }
		if (d && Date.parse(d) > Date.parse(e.ends_at)) { toast('The submission deadline must be before the event ends', true); return; }
		savingRules = true;
		try {
			onchange(await api.updateEvent(e.id, { max_team_size: teamSize || null, submission_deadline: d }));
			toast('Rules saved');
		} catch (x) {
			toast(errText(x), true);
		} finally {
			savingRules = false;
		}
	}

	// ---- checkpoints ----
	type CpDraft = { id?: string; title: string; description: string; due: string };
	let cps = $state<CpDraft[]>([]);
	// ---- criteria ----
	type CrDraft = { id?: string; name: string; description: string; weight: number };
	let crs = $state<CrDraft[]>([]);
	let loading = $state(true);

	async function load() {
		try {
			const [c, k] = await Promise.all([api.checkpoints(e.id), api.criteria(e.id)]);
			cps = c.map((x: Checkpoint) => ({ id: x.id, title: x.title, description: x.description, due: isoToLondonInput(x.due_at) }));
			crs = k.map((x: Criterion) => ({ id: x.id, name: x.name, description: x.description, weight: Number(x.weight) }));
		} catch (x) {
			toast(errText(x), true);
		} finally {
			loading = false;
		}
	}
	$effect(() => { load(); });

	function addCheckpoint() {
		const last = cps.at(-1)?.due;
		const base = last ? londonInputToISO(last) : e.starts_at;
		cps.push({ title: '', description: '', due: isoToLondonInput(new Date(Date.parse(base ?? e.starts_at) + 3 * 36e5).toISOString()) });
	}

	async function saveCheckpoint(c: CpDraft, n: number) {
		const due = londonInputToISO(c.due);
		if (!c.title.trim() || !due) { toast('Give the checkpoint a title and a time', true); return; }
		try {
			await api.saveCheckpoint({ id: c.id, event_id: e.id, title: c.title.trim(), description: c.description.trim(), due_at: due, position: n });
			await load();
			toast('Checkpoint saved');
		} catch (x) { toast(errText(x), true); }
	}

	async function removeCheckpoint(c: CpDraft, n: number) {
		if (c.id) {
			if (!confirm(`Delete the checkpoint “${c.title}”?`)) return;
			try { await api.deleteCheckpoint(c.id); } catch (x) { toast(errText(x), true); return; }
		}
		cps.splice(n, 1);
	}

	const total = $derived(crs.reduce((s, c) => s + (Number(c.weight) || 0), 0));

	async function saveCriterion(c: CrDraft, n: number) {
		if (!c.name.trim()) { toast('Give the criterion a name', true); return; }
		if (!(c.weight > 0 && c.weight <= 100)) { toast('Weight must be between 1 and 100', true); return; }
		try {
			await api.saveCriterion({ id: c.id, event_id: e.id, name: c.name.trim(), description: c.description.trim(), weight: c.weight, position: n });
			await load();
			toast('Criterion saved');
		} catch (x) { toast(errText(x), true); }
	}

	async function removeCriterion(c: CrDraft, n: number) {
		if (c.id) {
			if (!confirm(`Delete the criterion “${c.name}”?`)) return;
			try { await api.deleteCriterion(c.id); } catch (x) { toast(errText(x), true); return; }
		}
		crs.splice(n, 1);
	}

	async function useStarter() {
		const starter = [
			{ name: 'Impact', description: 'How well does it solve a real problem for real people?', weight: 30 },
			{ name: 'Technical execution', description: 'Does it work? How well is it built?', weight: 30 },
			{ name: 'Creativity', description: 'How original is the idea or approach?', weight: 20 },
			{ name: 'Presentation', description: 'How clearly did the team explain and demo it?', weight: 20 }
		];
		try {
			for (const [n, s] of starter.entries()) await api.saveCriterion({ event_id: e.id, ...s, position: n });
			await load();
			toast('Added four starter criteria. Edit them to suit your event.');
		} catch (x) { toast(errText(x), true); }
	}
</script>

<div class="stack wide">
	<form class="card stack" onsubmit={saveRules}>
		<div>
			<h2 class="h3">Teams and submissions</h2>
			<p class="muted small">Shown on the public event page so people know what to expect.</p>
		</div>
		<div class="grid g2">
			<div class="field">
				<label for="ts">Maximum team size <span class="hint">1 means solo entries. Leave blank if not decided</span></label>
				<input id="ts" type="number" min="1" max="20" bind:value={teamSize} placeholder="e.g. 4" />
			</div>
			<div class="field">
				<label for="sd">Submissions close <span class="hint">UK time. Optional</span></label>
				<input id="sd" type="datetime-local" bind:value={deadline} />
			</div>
		</div>
		<div><button class="btn pri" type="submit" disabled={savingRules}>{savingRules ? 'Saving…' : 'Save'}</button></div>
	</form>

	<section class="card stack">
		<div>
			<h2 class="h3">Checkpoints</h2>
			<p class="muted small">Milestones teams work towards, such as “Team formed”, “Idea locked” or “Demo ready”. Event runs {fDate(e.starts_at)} {fTime(e.starts_at)} to {fDate(e.ends_at)} {fTime(e.ends_at)}.</p>
		</div>
		{#if loading}<span class="spinner"></span>{/if}
		{#each cps as c, n (c.id ?? `new-${n}`)}
			<div class="item">
				<span class="num">{n + 1}</span>
				<div class="grow stack tight">
					<div class="grid g2">
						<input aria-label="Checkpoint {n + 1} title" placeholder="Title" maxlength="120" bind:value={c.title} />
						<input aria-label="Checkpoint {n + 1} due date and time" type="datetime-local" bind:value={c.due} />
					</div>
					<input aria-label="Checkpoint {n + 1}: what teams should have done" placeholder="What teams should have done by then (optional)" maxlength="500" bind:value={c.description} />
				</div>
				<div class="acts">
					<button class="btn xs pri" type="button" aria-label="{c.id ? 'Save' : 'Add'} checkpoint {n + 1}" onclick={() => saveCheckpoint(c, n)}>{c.id ? 'Save' : 'Add'}</button>
					<button class="btn xs ghost" type="button" aria-label="{c.id ? 'Delete' : 'Discard'} checkpoint {n + 1}" onclick={() => removeCheckpoint(c, n)}>{c.id ? 'Delete' : 'Discard'}</button>
				</div>
			</div>
		{/each}
		{#if !loading && !cps.length}<p class="empty">No checkpoints yet.</p>{/if}
		<div><button class="btn sm" type="button" onclick={addCheckpoint}>Add a checkpoint</button></div>
	</section>

	<section class="card stack">
		<div class="row">
			<div class="grow">
				<h2 class="h3">Judging criteria</h2>
				<p class="muted small">What judges score each project on. Weights are relative: they’re turned into percentages.</p>
			</div>
			{#if total}<span class="tag {total === 100 ? 'ok' : ''}">Total weight {total}</span>{/if}
		</div>
		{#each crs as c, n (c.id ?? `new-${n}`)}
			<div class="item">
				<span class="num">{total ? Math.round(((Number(c.weight) || 0) / total) * 100) : 0}%</span>
				<div class="grow stack tight">
					<div class="crit-row">
						<input aria-label="Criterion {n + 1} name" placeholder="Name, e.g. Impact" maxlength="80" bind:value={c.name} />
						<input aria-label="Criterion {n + 1} weight" type="number" min="1" max="100" bind:value={c.weight} />
					</div>
					<input aria-label="Criterion {n + 1}: what judges look for" placeholder="What judges look for (optional)" maxlength="500" bind:value={c.description} />
				</div>
				<div class="acts">
					<button class="btn xs pri" type="button" aria-label="{c.id ? 'Save' : 'Add'} criterion {n + 1}" onclick={() => saveCriterion(c, n)}>{c.id ? 'Save' : 'Add'}</button>
					<button class="btn xs ghost" type="button" aria-label="{c.id ? 'Delete' : 'Discard'} criterion {n + 1}" onclick={() => removeCriterion(c, n)}>{c.id ? 'Delete' : 'Discard'}</button>
				</div>
			</div>
		{/each}
		{#if !loading && !crs.length}
			<div class="empty">
				No criteria yet.
				<button class="btn sm" type="button" onclick={useStarter} style="margin-left:8px">Start from a common set</button>
			</div>
		{/if}
		<div><button class="btn sm" type="button" onclick={() => crs.push({ name: '', description: '', weight: 25 })}>Add a criterion</button></div>
	</section>

	<p class="notice">Team formation is available on the event page. Confirmed team members can save project drafts and submit them before the deadline; organisers can review entries in the Submissions tab.</p>
</div>

<style>
	.wide { max-width: 860px; }
	.item { display: flex; gap: 14px; align-items: flex-start; padding: 14px 0; border-top: 1px solid var(--line); }
	.num { flex: none; width: 44px; height: 32px; border-radius: 8px; background: var(--skyl); color: var(--link); font-weight: 600; display: flex; align-items: center; justify-content: center; font-size: 14px; font-variant-numeric: tabular-nums; }
	.tight { gap: 8px; }
	.crit-row { display: grid; grid-template-columns: 1fr 100px; gap: 8px; }
	.acts { display: flex; flex-direction: column; gap: 6px; }
	@media (max-width: 640px) { .item { flex-wrap: wrap; } .acts { flex-direction: row; } }
</style>
