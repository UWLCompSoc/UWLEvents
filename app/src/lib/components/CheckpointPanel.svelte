<script lang="ts">
	// One checkpoint at a time, with a live countdown. Opens on the next one that is still open.
	import { untrack } from 'svelte';
	import { fDate, fTime } from '$lib/format';
	import type { CheckpointStep as Step } from '$lib/types';

	let { steps }: { steps: Step[] } = $props();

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
				{#if left > 0}<span class="note">Time left</span><b class="num">{countdown(left)}</b>{:else}<span class="tag grey">Deadline passed</span>{/if}
			</div>
		</div>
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
	@media (max-width: 480px) { .clock { text-align: left; } }
</style>
