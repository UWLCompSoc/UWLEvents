<script lang="ts">
	// One checkpoint at a time, with a live countdown and, when the organiser asked for anything,
	// a checklist the team fills in and submits. Opens on the next checkpoint that is still open.
	import { untrack } from 'svelte';
	import * as api from '$lib/api';
	import { REQUIREMENTS, safeUrl } from '$lib/competition';
	import { ago, fDate, fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { CheckpointStep as Step, TeamState } from '$lib/types';

	let {
		steps,
		eventId = '',
		team = null,
		me = '',
		mode = 'view',
		projectSubmitted = false,
		onchange
	}: {
		steps: Step[];
		eventId?: string;
		/** The viewer's team state, when they are in a team. */
		team?: TeamState | null;
		me?: string;
		/** 'team': can submit. 'solo': attendee without a team. 'view': organiser, judge or crew. */
		mode?: 'team' | 'solo' | 'view';
		projectSubmitted?: boolean;
		onchange?: () => void | Promise<void>;
	} = $props();

	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	const firstOpen = () => {
		const k = steps.findIndex((s) => Date.parse(s.due_at) > Date.now());
		return k === -1 ? steps.length - 1 : k;
	};
	let index = $state(untrack(firstOpen));

	const step = $derived(steps[index]);
	const left = $derived(step ? Date.parse(step.due_at) - now : 0);
	const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	const elsewhere = viewerZone && viewerZone !== 'Europe/London';
	const local = (ts: string) => new Date(ts).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

	function countdown(ms: number): string {
		const s = Math.floor(ms / 1000);
		const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
		if (d) return `${d} d ${h} h ${m} min`;
		if (h) return `${h} h ${m} min`;
		return `${m} min ${String(sec).padStart(2, '0')} s`;
	}

	// ---------- checklist ----------
	const reqs = $derived((step?.requirements ?? []).map((r) => ({ ...r, def: REQUIREMENTS.find((x) => x.key === r.key)! })).filter((r) => r.def));
	const sub = $derived(team?.submissions.find((s) => s.checkpoint_id === step?.id) ?? null);
	const open = $derived(left > 0 || !!step?.allow_late);
	const confirmed = $derived(team ? team.members.filter((m) => m.confirmed).length : 0);
	const meConfirmed = $derived(!!team?.members.find((m) => m.user_id === me)?.confirmed);

	// Values typed into the form, per checkpoint. Starts from what the team last submitted.
	let values = $state<Record<string, Record<string, string | boolean>>>({});
	$effect(() => {
		const id = step?.id;
		if (!id || values[id]) return;
		const base: Record<string, string | boolean> = {};
		for (const r of untrack(() => reqs)) base[r.key] = (untrack(() => sub)?.data?.[r.key] as string | boolean | undefined) ?? (r.def.kind === 'check' ? false : '');
		values[id] = base;
	});
	const v = $derived(step ? values[step.id] ?? {} : {});

	function done(key: string): boolean {
		if (key === 'tracks_selected') return !!team?.tracks.length;
		if (key === 'team_confirmed') return !!team && confirmed === team.members.length;
		if (key === 'pitch_opt_in') return sub ? typeof sub.data.pitch_opt_in === 'boolean' : true;
		const val = (sub?.data?.[key] ?? '') as string;
		return !!String(val).trim();
	}
	const blockers = $derived(reqs.filter((r) => r.required && r.def.kind === 'auto' && !done(r.key)));
	const itemsDone = $derived(reqs.filter((r) => done(r.key)).length);
	let busy = $state(false);

	async function submit(ev: SubmitEvent) {
		ev.preventDefault();
		if (!step) return;
		const data: Record<string, string | boolean> = {};
		for (const r of reqs) {
			if (r.def.kind === 'auto') continue;
			const val = v[r.key];
			if (r.def.kind === 'check') { data[r.key] = !!val; continue; }
			const text = String(val ?? '').trim();
			if (!text) { if (r.required) { toast(`Add ${r.def.label.toLowerCase()}`, true); return; } continue; }
			if (r.def.kind === 'url' && !/^https?:\/\/\S+$/i.test(text)) { toast(`${r.def.label}: use a full web address starting with https://`, true); return; }
			data[r.key] = text;
		}
		busy = true;
		try {
			await api.submitCheckpoint(step.id, data);
			await onchange?.();
			toast(sub ? 'Submission updated' : 'Checkpoint submitted');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}

	async function confirmMe(on: boolean) {
		if (!eventId) return;
		busy = true;
		try {
			await api.confirmTeamMembership(eventId, on);
			await onchange?.();
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

{#if step}
	<section class="cp card" aria-labelledby="cp-heading">
		<div class="nav">
			<h2 class="h4" id="cp-heading">{step.final ? 'Final submission' : `Checkpoint ${index + 1 - steps.slice(0, index).filter((s) => s.final).length} of ${steps.filter((s) => !s.final).length}`}</h2>
			{#if steps.length > 1}
				<div class="arrows">
					<button class="icon-btn" type="button" aria-label="Previous checkpoint" disabled={index === 0} onclick={() => index--}>‹</button>
					<span class="note">{index + 1} / {steps.length}</span>
					<button class="icon-btn" type="button" aria-label="Next checkpoint" disabled={index === steps.length - 1} onclick={() => index++}>›</button>
				</div>
			{/if}
		</div>
		<h3 class="title">{step.title}</h3>
		{#if step.description}<p class="desc">{step.description}</p>{/if}
		<div class="due" class:closed={left <= 0} class:soon={left > 0 && left < 3 * 3600e3}>
			<div>
				<span class="note">{left > 0 ? 'Due' : 'Closed'}</span>
				<b><time datetime={step.due_at}>{fDate(step.due_at)}, {fTime(step.due_at)}</time></b>
				<span class="note">UK time{#if elsewhere} · {local(step.due_at)} where you are{/if}</span>
			</div>
			<div class="clock">
				{#if left > 0}<span class="note">Time left</span><b class="num">{countdown(left)}</b>
				{:else if step.allow_late}<span class="tag warn">Late submissions accepted</span>
				{:else}<span class="tag grey">Deadline passed</span>{/if}
			</div>
		</div>

		{#if step.final}
			{#if mode === 'team'}
				<div class="final">
					{#if projectSubmitted}<span class="tag ok">Submitted</span><span class="small">Your project is in. You can keep improving it until the deadline.</span>
					{:else}<span class="tag warn">Not submitted</span><span class="small">Add your project’s name, pitch and links, then submit it.</span>{/if}
					<a class="btn sm" href="#team">{projectSubmitted ? 'Review your project' : 'Go to your project'}</a>
				</div>
			{/if}
		{:else if reqs.length}
			<div class="check">
				<div class="row head">
					<h4 class="h5 grow">{mode === 'view' ? 'Teams are asked for' : 'Checklist'}</h4>
					{#if mode === 'team'}
						{#if sub}<span class="tag {sub.late ? 'warn' : 'ok'}">{sub.late ? 'Submitted late' : 'Submitted, in review'}</span>
						{:else}<span class="tag grey">{itemsDone} of {reqs.length} done</span>{/if}
					{/if}
				</div>

				{#if mode === 'solo'}
					<p class="notice warn small">Join or form a team to submit this checkpoint. <a href="#team">Find a team</a></p>
				{/if}

				<form onsubmit={submit} class="list">
					{#each reqs as r (r.key)}
						{@const ok = mode === 'team' && done(r.key)}
						<div class="item" class:ok>
							<span class="mark" aria-hidden="true">{ok ? '✓' : ''}</span>
							<div class="body">
								<div class="lbl">
									{#if mode === 'team' && open && (r.def.kind === 'url' || r.def.kind === 'text')}
										<label for="cp-{step.id}-{r.key}">{r.def.label}</label>
									{:else}<span>{r.def.label}</span>{/if}
									<span class="note">{r.required ? 'Required' : 'Optional'}</span>
									{#if ok}<span class="sr">(done)</span>{/if}
								</div>
								{#if mode !== 'team'}
									<span class="hint">{r.def.hint}</span>
								{:else if r.key === 'tracks_selected'}
									<span class="hint">{team?.tracks.length ? `${team.tracks.length} chosen` : 'Your team leader chooses tracks.'} <a href="#tracks">{team?.tracks.length ? 'View tracks' : 'Choose tracks'}</a></span>
								{:else if r.key === 'team_confirmed'}
									<span class="hint">{confirmed} of {team?.members.length ?? 0} members confirmed.</span>
									{#if !meConfirmed}<button class="btn xs pri" type="button" disabled={busy} onclick={() => confirmMe(true)}>Confirm I’m in this team</button>{/if}
								{:else if !open}
									{@const val = sub?.data?.[r.key]}
									{#if typeof val === 'boolean'}<span class="hint">{val ? 'Yes' : 'No'}</span>
									{:else if val && safeUrl(String(val))}<a class="hint" href={safeUrl(String(val))} target="_blank" rel="noopener noreferrer">{String(val)}</a>
									{:else if val}<span class="hint pre">{val}</span>
									{:else}<span class="hint">Not submitted</span>{/if}
								{:else if r.def.kind === 'check'}
									<label class="opt"><input type="checkbox" checked={!!v[r.key]} onchange={(ev) => (values[step.id][r.key] = ev.currentTarget.checked)} /> {r.def.hint}</label>
								{:else if r.def.kind === 'text'}
									<textarea id="cp-{step.id}-{r.key}" rows="3" maxlength="3000" placeholder={r.def.hint} value={String(v[r.key] ?? '')} oninput={(ev) => (values[step.id][r.key] = ev.currentTarget.value)}></textarea>
								{:else}
									<input id="cp-{step.id}-{r.key}" type="url" inputmode="url" maxlength="500" placeholder={r.def.hint} value={String(v[r.key] ?? '')} oninput={(ev) => (values[step.id][r.key] = ev.currentTarget.value)} />
								{/if}
							</div>
						</div>
					{/each}

					{#if mode === 'team' && open}
						{#if blockers.length}
							<p class="notice warn small" role="status">Before you can submit: {blockers.map((b) => b.def.label.toLowerCase()).join(' and ')}.</p>
						{/if}
						<div class="row foot">
							{#if sub}<span class="note grow">Last submitted {ago(sub.submitted_at)}. Anyone in your team can update it{left > 0 ? ' until the deadline' : ''}.</span>{:else}<span class="grow"></span>{/if}
							<button class="btn pri" type="submit" disabled={busy || blockers.length > 0}>{busy ? 'Submitting…' : sub ? 'Update submission' : left > 0 ? 'Submit checkpoint' : 'Submit late'}</button>
						</div>
					{:else if mode === 'team' && !open && !sub}
						<p class="notice small">This checkpoint closed without a submission from your team.</p>
					{/if}
				</form>
			</div>
		{/if}
	</section>
{/if}

<style>
	.cp { display: flex; flex-direction: column; gap: 10px; }
	.nav { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.nav h2 { color: var(--link); font-size: 15px; font-stretch: 100%; letter-spacing: 0; }
	.arrows { display: flex; align-items: center; gap: 6px; }
	.arrows .icon-btn { width: 36px; height: 36px; font-size: 20px; line-height: 1; }
	.title { font-size: clamp(22px, 3vw, 28px); }
	.desc { color: var(--mute); margin: 0; max-width: 46em; white-space: pre-line; }
	.due { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 14px 24px; margin-top: 6px; padding: 14px 16px; border-radius: var(--r); background: var(--skyl); }
	.due > div { display: flex; flex-direction: column; gap: 2px; }
	.due.soon { background: var(--warnl); }
	.due.closed { background: var(--surf); }
	.clock { text-align: right; }
	.clock b { font-size: 22px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.01em; }
	.num { font-variant-numeric: tabular-nums; }

	.final { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding-top: 6px; }
	.final .small { flex: 1 1 16em; }
	.check { margin-top: 6px; }
	.check .head { margin-bottom: 4px; }
	.h5 { font-size: 15px; margin: 0; font-weight: 600; }
	.list { display: flex; flex-direction: column; }
	.item { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 12px; padding: 12px 0; border-top: 1px solid var(--line); }
	.mark { width: 24px; height: 24px; border-radius: 50%; border: 1.5px solid var(--line2); display: grid; place-items: center; font-size: 13px; font-weight: 700; color: #fff; margin-top: 1px; }
	.item.ok .mark { background: var(--ok); border-color: var(--ok); }
	:global([data-theme='dark']) .item.ok .mark { color: #0d141d; }
	.body { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
	.body input, .body textarea { width: 100%; }
	.lbl { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; font-weight: 600; }
	.lbl label { font-weight: 600; margin: 0; }
	.body .hint { margin: 0; }
	.pre { white-space: pre-line; }
	.opt { display: flex; gap: 10px; align-items: center; font-weight: 400; font-size: 14.5px; }
	.foot { padding-top: 12px; border-top: 1px solid var(--line); gap: 10px; }
	.notice.small { font-size: 14px; margin: 8px 0 0; }
	@media (max-width: 480px) {
		.clock { text-align: left; }
		.foot .btn { width: 100%; }
	}
</style>
