<script lang="ts">
	// Each hackathon or competition sets its own rules here: nothing is hard-coded.
	import { untrack } from 'svelte';
	import * as api from '$lib/api';
	import { REQUIREMENTS } from '$lib/competition';
	import { fDate, fTime, isoToLondonInput, londonInputToISO } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { isHackathon } from '$lib/hackathonEvent';
	import type { Checkpoint, CheckpointRequirement, Criterion, EventPartner, JudgingMethod, RequirementKey, Track, UwlEvent } from '$lib/types';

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

	// ---- judging method ----
	const METHODS: { k: JudgingMethod; name: string; hint: string }[] = $derived([
		{ k: 'rubric', name: 'Rubric scores', hint: `Judges score each project from 1 to ${e.score_max ?? 10} on every criterion. Scores are normalised per judge, so a harsh judge counts the same as a generous one.` },
		{ k: 'pairwise', name: 'Head-to-head', hint: 'Judges see two projects at a time and pick the stronger one. Quick for judges, and good with many teams. Ranked with the Bradley-Terry model.' },
		{ k: 'both', name: 'Both, combined', hint: 'Judges do both. The two rankings are standardised and averaged.' }
	]);
	let method = $state<JudgingMethod>(untrack(() => e.judging_method ?? 'rubric'));
	async function saveMethod(m: JudgingMethod) {
		const before = method;
		method = m;
		try { onchange(await api.updateEvent(e.id, { judging_method: m })); toast('Judging method saved'); }
		catch (x) { method = before; toast(errText(x), true); }
	}

	type Level = 'off' | 'optional' | 'required';
	type TrDraft = { id?: string; kind: 'main' | 'partner'; name: string; brief: string; prize: string; partner_id: string; live_url_optional?: boolean };
	type CpDraft = { id?: string; title: string; description: string; due: string; allow_late: boolean; req: Record<RequirementKey, Level> };
	type CrDraft = { id?: string; name: string; description: string; weight: number; track: string };

	let trs = $state<TrDraft[]>([]);
	let cps = $state<CpDraft[]>([]);
	let crs = $state<CrDraft[]>([]);
	let partners = $state<EventPartner[]>([]);
	let loading = $state(true);

	const emptyReq = (): Record<RequirementKey, Level> =>
		Object.fromEntries(REQUIREMENTS.map((r) => [r.key, 'off'])) as Record<RequirementKey, Level>;
	function toReq(list: CheckpointRequirement[] = []) {
		const r = emptyReq();
		for (const x of list) if (x.key in r) r[x.key] = x.required ? 'required' : 'optional';
		return r;
	}
	const fromReq = (r: Record<RequirementKey, Level>): CheckpointRequirement[] =>
		REQUIREMENTS.filter((x) => r[x.key] !== 'off').map((x) => ({ key: x.key, required: r[x.key] === 'required' }));
	const asked = (c: CpDraft) => REQUIREMENTS.filter((x) => c.req[x.key] !== 'off').length;

	async function load() {
		try {
			const [c, k, t, p] = await Promise.all([api.checkpoints(e.id), api.criteria(e.id), api.tracks(e.id), api.eventPartners(e.id)]);
			cps = c.map((x: Checkpoint) => ({ id: x.id, title: x.title, description: x.description, due: isoToLondonInput(x.due_at), allow_late: !!x.allow_late, req: toReq(x.requirements) }));
			crs = k.map((x: Criterion) => ({ id: x.id, name: x.name, description: x.description, weight: Number(x.weight), track: x.track_id ?? '' }));
			trs = t.map((x: Track) => ({ id: x.id, kind: x.kind, name: x.name, brief: x.brief, prize: x.prize, partner_id: x.partner_id ?? '', live_url_optional: !!x.live_url_optional }));
			partners = p;
		} catch (x) {
			toast(errText(x), true);
		} finally {
			loading = false;
		}
	}
	$effect(() => { load(); });

	// ---- tracks ----
	const savedPartnerTracks = $derived(trs.filter((t) => t.id && t.kind === 'partner'));

	async function saveTrack(t: TrDraft, n: number) {
		if (t.name.trim().length < 2) { toast('Give the track a name', true); return; }
		try {
			await api.saveTrack({ id: t.id, event_id: e.id, kind: t.kind, name: t.name.trim(), brief: t.brief.trim(), prize: t.prize.trim(), partner_id: t.partner_id || null, live_url_optional: t.kind === 'main' && !!t.live_url_optional, position: n });
			await load();
			toast('Track saved');
		} catch (x) { toast(errText(x), true); }
	}
	async function removeTrack(t: TrDraft, n: number) {
		if (t.id) {
			if (!confirm(`Delete the track “${t.name}”? Its judging criteria are deleted too.`)) return;
			try { await api.deleteTrack(t.id); await load(); return; } catch (x) { toast(errText(x), true); return; }
		}
		trs.splice(n, 1);
	}

	// ---- checkpoints ----
	function addCheckpoint() {
		const last = cps.at(-1)?.due;
		const base = last ? londonInputToISO(last) : e.starts_at;
		cps.push({ title: '', description: '', due: isoToLondonInput(new Date(Date.parse(base ?? e.starts_at) + 3 * 36e5).toISOString()), allow_late: false, req: emptyReq() });
	}

	async function saveCheckpoint(c: CpDraft, n: number) {
		const due = londonInputToISO(c.due);
		if (!c.title.trim() || !due) { toast('Give the checkpoint a title and a time', true); return; }
		try {
			await api.saveCheckpoint({ id: c.id, event_id: e.id, title: c.title.trim(), description: c.description.trim(), due_at: due, position: n, allow_late: c.allow_late, requirements: fromReq(c.req) });
			await load();
			toast('Checkpoint saved');
		} catch (x) { toast(errText(x), true); }
	}

	async function removeCheckpoint(c: CpDraft, n: number) {
		if (c.id) {
			if (!confirm(`Delete the checkpoint “${c.title}”? Anything teams submitted for it is deleted too.`)) return;
			try { await api.deleteCheckpoint(c.id); } catch (x) { toast(errText(x), true); return; }
		}
		cps.splice(n, 1);
	}

	// ---- criteria (grouped: main competition, then each partner challenge) ----
	const groups = $derived([
		{ id: '', name: 'Main competition' },
		...savedPartnerTracks.map((t) => ({ id: t.id!, name: t.name }))
	]);
	const totalFor = (track: string) => crs.filter((c) => c.track === track).reduce((s, c) => s + (Number(c.weight) || 0), 0);

	async function saveCriterion(c: CrDraft, n: number) {
		if (!c.name.trim()) { toast('Give the criterion a name', true); return; }
		if (!(c.weight > 0 && c.weight <= 100)) { toast('Weight must be between 1 and 100', true); return; }
		try {
			await api.saveCriterion({ id: c.id, event_id: e.id, name: c.name.trim(), description: c.description.trim(), weight: c.weight, position: n, track_id: c.track || null });
			await load();
			toast('Criterion saved');
		} catch (x) { toast(errText(x), true); }
	}

	async function removeCriterion(c: CrDraft) {
		if (c.id) {
			if (!confirm(`Delete the criterion “${c.name}”?`)) return;
			try { await api.deleteCriterion(c.id); } catch (x) { toast(errText(x), true); return; }
		}
		crs.splice(crs.indexOf(c), 1);
	}

	// HackUWL: the criteria and the 1–5 scale from lib/hackathon.ts.
	async function useHackathonCriteria() {
		try {
			for (const [n, s] of HACKATHON.judging.criteria.entries()) await api.saveCriterion({ event_id: e.id, ...s, position: n });
			if (e.score_max !== HACKATHON.judging.scale) onchange(await api.updateEvent(e.id, { score_max: HACKATHON.judging.scale }));
			await load();
			toast(`Added the ${HACKATHON.name} criteria, each scored 1 to ${HACKATHON.judging.scale}.`);
		} catch (x) { toast(errText(x), true); }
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

	<section class="card stack" aria-labelledby="tracks-h">
		<div>
			<h2 class="h3" id="tracks-h">Tracks and partner challenges</h2>
			<p class="muted small">A main track is the overall competition (teams enter one). Partner challenges are extra briefs, often set by a partner, with their own prize and criteria. Teams can enter any number.</p>
		</div>
		{#if loading}<span class="spinner"></span>{/if}
		{#each trs as t, n (t.id ?? `new-${n}`)}
			<div class="item">
				<span class="num" class:partner={t.kind === 'partner'}>{t.kind === 'main' ? 'Main' : 'Partner'}</span>
				<div class="grow stack tight">
					<div class="grid g2">
						<input aria-label="Track {n + 1} name" placeholder="Name, e.g. Open innovation" maxlength="80" bind:value={t.name} />
						<select aria-label="Track {n + 1} type" bind:value={t.kind}>
							<option value="main">Main track</option>
							<option value="partner">Partner challenge</option>
						</select>
					</div>
					<div class="grid g2">
						<input aria-label="Track {n + 1} prize" placeholder="Prize (optional), e.g. £500 and mentoring" maxlength="300" bind:value={t.prize} />
						<select aria-label="Track {n + 1} partner" bind:value={t.partner_id} disabled={!partners.length}>
							<option value="">{partners.length ? 'No partner' : 'Add partners in the Partners tab'}</option>
							{#each partners as p (p.partner_id)}<option value={p.partner_id}>{p.partner.name}</option>{/each}
						</select>
					</div>
					<textarea aria-label="Track {n + 1} brief" rows="2" placeholder="The brief: what teams should build for this track" maxlength="2000" bind:value={t.brief}></textarea>
					{#if t.kind === 'main'}<label class="check small"><input type="checkbox" bind:checked={t.live_url_optional} /> Live link optional (for example hardware: teams show it working in their video)</label>{/if}
				</div>
				<div class="acts">
					<button class="btn xs pri" type="button" aria-label="{t.id ? 'Save' : 'Add'} track {n + 1}" onclick={() => saveTrack(t, n)}>{t.id ? 'Save' : 'Add'}</button>
					<button class="btn xs ghost" type="button" aria-label="{t.id ? 'Delete' : 'Discard'} track {n + 1}" onclick={() => removeTrack(t, n)}>{t.id ? 'Delete' : 'Discard'}</button>
				</div>
			</div>
		{/each}
		{#if !loading && !trs.length}<p class="empty">No tracks yet. Without tracks, every team is judged in one competition.</p>{/if}
		<div class="row">
			<button class="btn sm" type="button" onclick={() => trs.push({ kind: 'main', name: '', brief: '', prize: '', partner_id: '' })}>Add a main track</button>
			<button class="btn sm" type="button" onclick={() => trs.push({ kind: 'partner', name: '', brief: '', prize: '', partner_id: '' })}>Add a partner challenge</button>
		</div>
	</section>

	<section class="card stack" aria-labelledby="cp-h">
		<div>
			<h2 class="h3" id="cp-h">Checkpoints</h2>
			<p class="muted small">Milestones teams work towards, such as “Team formed”, “Idea locked” or “Demo ready”. Choose what each one asks for and teams get a checklist on their hackathon home. Event runs {fDate(e.starts_at)} {fTime(e.starts_at)} to {fDate(e.ends_at)} {fTime(e.ends_at)}.</p>
		</div>
		{#each cps as c, n (c.id ?? `new-${n}`)}
			<div class="item">
				<span class="num">{n + 1}</span>
				<div class="grow stack tight">
					<div class="grid g2">
						<input aria-label="Checkpoint {n + 1} title" placeholder="Title" maxlength="80" bind:value={c.title} />
						<input aria-label="Checkpoint {n + 1} due date and time" type="datetime-local" bind:value={c.due} />
					</div>
					<input aria-label="Checkpoint {n + 1}: what teams should have done" placeholder="What teams should have done by then (optional)" maxlength="400" bind:value={c.description} />
					<details class="reqs">
						<summary>What teams submit <span class="muted">({asked(c) ? `${asked(c)} item${asked(c) === 1 ? '' : 's'}` : 'nothing yet'})</span></summary>
						<div class="req-grid" role="group" aria-label="Checkpoint {n + 1} checklist">
							{#each REQUIREMENTS as r (r.key)}
								<label class="req" for="req-{n}-{r.key}">
									<span><strong>{r.label}</strong><span class="hint">{r.hint}</span></span>
									<select id="req-{n}-{r.key}" bind:value={c.req[r.key]}>
										<option value="off">Not asked</option>
										<option value="optional">Optional</option>
										<option value="required">Required</option>
									</select>
								</label>
							{/each}
						</div>
						<label class="check"><input type="checkbox" bind:checked={c.allow_late} /> Accept late submissions (they are marked late)</label>
					</details>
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

	<section class="card stack" aria-labelledby="method-h">
		<div>
			<h2 class="h3" id="method-h">How judges decide</h2>
			<p class="muted small">For the main competition. Partner challenges always use their own rubric. You can change this while judging is under way; nothing judges have entered is lost.</p>
		</div>
		<fieldset class="methods">
			<legend class="sr">Judging method</legend>
			{#each METHODS as m (m.k)}
				<label class="method" class:on={method === m.k}>
					<input type="radio" name="judging-method" value={m.k} checked={method === m.k} onchange={() => saveMethod(m.k)} />
					<span><b>{m.name}</b><span class="note">{m.hint}</span></span>
				</label>
			{/each}
		</fieldset>
	</section>

	<section class="card stack" aria-labelledby="crit-h">
		<div>
			<h2 class="h3" id="crit-h">Judging criteria</h2>
			<p class="muted small">What judges score each project on. Weights are relative within each group. Partner challenges have their own criteria, and judges only see them for teams that entered.</p>
		</div>
		{#each groups as g (g.id)}
			{@const list = crs.filter((c) => c.track === g.id)}
			{@const total = totalFor(g.id)}
			<div class="group">
				<div class="row">
					<h3 class="h4 grow">{g.name}</h3>
					{#if total}<span class="tag {total === 100 ? 'ok' : ''}">Total weight {total}</span>{/if}
				</div>
				{#each list as c, n (c.id ?? `new-${g.id}-${n}`)}
					<div class="item">
						<span class="num">{total ? Math.round(((Number(c.weight) || 0) / total) * 100) : 0}%</span>
						<div class="grow stack tight">
							<div class="crit-row">
								<input aria-label="{g.name} criterion {n + 1} name" placeholder="Name, e.g. Impact" maxlength="60" bind:value={c.name} />
								<input aria-label="{g.name} criterion {n + 1} weight" type="number" min="1" max="100" bind:value={c.weight} />
							</div>
							<input aria-label="{g.name} criterion {n + 1}: what judges look for" placeholder="What judges look for (optional)" maxlength="300" bind:value={c.description} />
						</div>
						<div class="acts">
							<button class="btn xs pri" type="button" aria-label="{c.id ? 'Save' : 'Add'} {g.name} criterion {n + 1}" onclick={() => saveCriterion(c, crs.indexOf(c))}>{c.id ? 'Save' : 'Add'}</button>
							<button class="btn xs ghost" type="button" aria-label="{c.id ? 'Delete' : 'Discard'} {g.name} criterion {n + 1}" onclick={() => removeCriterion(c)}>{c.id ? 'Delete' : 'Discard'}</button>
						</div>
					</div>
				{/each}
				{#if !loading && !list.length && g.id === ''}
					<div class="empty">
						No criteria yet.
						{#if isHackathon(e)}<button class="btn sm pri" type="button" onclick={useHackathonCriteria} style="margin-left:8px">Use the {HACKATHON.name} criteria</button>{/if}
						<button class="btn sm" type="button" onclick={useStarter} style="margin-left:8px">Start from a common set</button>
					</div>
				{:else if !loading && !list.length}
					<p class="muted small">No criteria for this challenge yet. Without any, judges score it on the main criteria only.</p>
				{/if}
				<div><button class="btn sm long" type="button" onclick={() => crs.push({ name: '', description: '', weight: 25, track: g.id })}>Add a criterion{g.id ? ` to ${g.name}` : ''}</button></div>
			</div>
		{/each}
	</section>

	<p class="notice">Team formation is on the event page and the hackathon home. Confirmed team members submit checkpoints and their final project there; you can review everything in the Submissions tab.</p>
</div>

<style>
	.methods { border: 0; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
	.method { display: flex; gap: 10px; align-items: flex-start; padding: 14px; border: 1px solid var(--line2); border-radius: var(--r); cursor: pointer; }
	.method.on { border-color: var(--blue); box-shadow: inset 0 0 0 1px var(--blue); }
	.method input { margin-top: 3px; accent-color: var(--blue); width: 18px; height: 18px; flex: none; }
	.method > span { display: flex; flex-direction: column; gap: 4px; }
	.method .note { font-weight: 400; }
	/* Long track names: let the label wrap on narrow screens instead of overflowing. */
	.long { white-space: normal; max-width: 100%; text-align: left; padding-block: 8px; }
	@media (max-width: 760px) { .methods { grid-template-columns: minmax(0, 1fr); } }
	.wide { max-width: 900px; }
	.item { display: flex; gap: 14px; align-items: flex-start; padding: 14px 0; border-top: 1px solid var(--line); }
	.num { flex: none; min-width: 44px; height: 32px; padding: 0 8px; border-radius: 8px; background: var(--skyl); color: var(--link); font-weight: 600; display: flex; align-items: center; justify-content: center; font-size: 13px; font-variant-numeric: tabular-nums; }
	.num.partner { background: var(--surf); color: var(--ink); border: 1px solid var(--line2); }
	.tight { gap: 8px; }
	.crit-row { display: grid; grid-template-columns: 1fr 100px; gap: 8px; }
	.acts { display: flex; flex-direction: column; gap: 6px; }
	.group { display: grid; gap: 4px; padding-top: 8px; }
	.group + .group { border-top: 1px solid var(--line2); padding-top: 18px; margin-top: 6px; }
	.h4 { font-size: 16px; margin: 0; }
	.reqs { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 0 14px; }
	.reqs summary { cursor: pointer; padding: 10px 0; font-weight: 600; font-size: 14px; }
	.reqs[open] summary { border-bottom: 1px solid var(--line); margin-bottom: 4px; }
	.req-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); column-gap: 20px; }
	.req { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--line); font-weight: 400; }
	.req strong { display: block; font-size: 14px; font-weight: 600; }
	.req .hint { display: block; margin: 0; }
	.req select { width: auto; flex: none; min-width: 120px; }
	.check { display: flex; gap: 10px; align-items: center; padding: 12px 0; font-weight: 500; font-size: 14px; }
	@media (max-width: 640px) { .item { flex-wrap: wrap; } .acts { flex-direction: row; } }
</style>
