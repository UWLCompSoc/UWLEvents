<script lang="ts">
	import { HACKATHON } from '$lib/hackathon';
	import { hackPhase, hackTimes, remaining, remainingText } from '$lib/hackathonTime';
	import { MediaQuery } from 'svelte/reactivity';
	import { cubicOut } from 'svelte/easing';

	let { eventId = '' }: { eventId?: string } = $props();

	const reduce = new MediaQuery('(prefers-reduced-motion: reduce)');
	// The app renders on the client only, so there is no server markup to mismatch; `now` starts as the real time.
	let now = $state(Date.now());

	$effect(() => {
		let timer: ReturnType<typeof setTimeout>;
		const tick = () => {
			now = Date.now();
			timer = setTimeout(tick, 1000 - (now % 1000) + 20);
		};
		tick();
		return () => clearTimeout(timer);
	});

	// The new digit slides down into place (280ms, no fade, so every tile keeps the same colour). Only a digit whose value changes is re-created, so only it
	// moves, and Svelte doesn't play it on the first render. With reduced motion the number just swaps.
	function slide(_node: Element) {
		return {
			duration: reduce.current ? 0 : 280,
			easing: cubicOut,
			css: (t: number) => `transform: translateY(${(t - 1) * 100}%)`
		};
	}

	const phase = $derived(hackPhase(now));
	const left = $derived(remaining(hackTimes.checkIn, now));
	// The screen-reader text only changes once a minute, so it isn't read out every second.
	const minute = $derived(Math.floor(now / 60_000));
	const spoken = $derived.by(() => {
		void minute;
		return remainingText(remaining(hackTimes.checkIn, minute * 60_000));
	});
	const pad = (n: number) => String(n).padStart(2, '0');
	const tiles = $derived([
		{ label: left.days === 1 ? 'Day' : 'Days', value: String(left.days) },
		{ label: left.hours === 1 ? 'Hour' : 'Hours', value: pad(left.hours) },
		{ label: left.minutes === 1 ? 'Minute' : 'Minutes', value: pad(left.minutes) },
		{ label: left.seconds === 1 ? 'Second' : 'Seconds', value: pad(left.seconds) }
	]);
</script>

{#if phase === 'before'}
	<div class="cd" role="timer" aria-labelledby="cd-h">
		<p class="cd-h" id="cd-h">Until {HACKATHON.name} begins</p>
		<div class="tiles" aria-hidden="true">
			{#each tiles as t (t.label.replace(/s$/, ''))}
				<div class="tile">
					<b class="num">{#each t.value.split('') as d, i (`${t.value.length}-${i}`)}<span class="dig">{#key d}<span class="d" in:slide>{d}</span>{/key}</span>{/each}</b>
					<span>{t.label}</span>
				</div>
			{/each}
		</div>
		<p class="sr">{spoken}</p>
	</div>
{:else if phase === 'live'}
	<div class="cd done">
		<p class="state"><span class="live-dot" aria-hidden="true"></span> {HACKATHON.name} is live</p>
		<div class="links">
			<a class="btn cd-btn" href="/events/{HACKATHON.slug}/home">Go to your hackathon home</a>
			{#if eventId}<a class="btn cd-btn line" href="/live/{eventId}">Open the live screen</a>{/if}
		</div>
	</div>
{:else}
	<div class="cd done">
		<p class="state">That’s a wrap</p>
		<div class="links">
			<a class="btn cd-btn" href="/recap/{HACKATHON.slug}">See the recap</a>
		</div>
	</div>
{/if}

<style>
	.cd { padding: 22px 0 8px; }
	.cd-h { margin: 0 0 12px; font-size: 15px; font-weight: 600; color: var(--ground-ink, inherit); }
	.tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(8px, 1.4vw, 16px); max-width: 720px; }
	.tile {
		display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
		padding: clamp(12px, 2vw, 20px) 6px; border-radius: 14px;
		background: var(--cd-tile, #fff); border: 1px solid var(--cd-line, #c4cdd5); color: var(--hero-ink, inherit);
	}
	.num {
		display: block; font-weight: 600; font-stretch: 88%; letter-spacing: -0.03em; line-height: 1;
		font-size: clamp(34px, 6vw, 60px); font-variant-numeric: tabular-nums;
	}
	/* Each digit clips its own slide, so the tile and its neighbours never move. */
	.dig { display: inline-block; overflow: hidden; vertical-align: top; padding-block: 0.06em; margin-block: -0.06em; }
	.d { display: inline-block; }
	.tile span { font-size: clamp(12.5px, 1.3vw, 14px); color: var(--ground-ink, inherit); }

	.done { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px 24px; padding: 26px 0 12px; }
	.state { margin: 0; display: inline-flex; align-items: center; gap: 12px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.025em; font-size: clamp(26px, 3.4vw, 40px); color: var(--hero-ink, inherit); }
	.links { display: flex; flex-wrap: wrap; gap: 10px; }
	.cd-btn { background: var(--cta-bg, #0055a3); border-color: var(--cta-bg, #0055a3); color: var(--cta-ink, #fff); }
	.cd-btn:hover { background: var(--cta-bg-h, #00264d); border-color: var(--cta-bg-h, #00264d); }
	.cd-btn.line { background: transparent; border-color: var(--line-btn, currentColor); color: var(--hero-ink, inherit); }
	.cd-btn.line:hover { background: var(--line-btn-h, rgb(0 0 0 / 0.05)); }
</style>
