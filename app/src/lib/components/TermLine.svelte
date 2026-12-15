<script lang="ts">
	// "This term at a glance": every event of the coming months on one hairline. The signature element.
	import { TYPES, typeColour } from '$lib/eventTypes';
	import { fDate, fWhen, isPast } from '$lib/format';
	import type { EventType, UwlEvent } from '$lib/types';

	// tone="hero" draws it on the home hero's ground, coloured by the hero for each theme (--tl-*);
	// "light" (default) is the original look.
	let { events, tone = 'light' }: { events: UwlEvent[]; tone?: 'light' | 'hero' } = $props();

	const now = Date.now();
	// Width of the track in pixels, so dots closer than one touch target (24px) stack into lanes.
	let width = $state(1000);
	const data = $derived.by(() => {
		const evs = events.slice().sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
		const s = new Date(now);
		s.setUTCDate(1);
		s.setUTCHours(0, 0, 0, 0);
		const a = s.getTime();
		const lastUp = evs.filter((e) => !isPast(e, now)).at(-1);
		const e = new Date(lastUp ? Date.parse(lastUp.starts_at) : now + 90 * 864e5);
		e.setUTCMonth(e.getUTCMonth() + 1, 1);
		e.setUTCHours(0, 0, 0, 0);
		const b = Math.max(e.getTime(), a + 60 * 864e5);
		const pos = (t: number) => Math.max(0, Math.min(100, ((t - a) / (b - a)) * 100));
		const inRange = evs.filter((x) => Date.parse(x.starts_at) >= a && Date.parse(x.starts_at) < b);
		const months: number[] = [];
		for (const d = new Date(a); d.getTime() < b; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.getTime());
		const next = inRange.find((x) => !isPast(x, now));
		// Each dot is a 24px touch target (WCAG 2.5.8). Put it in the lowest of three lanes where it keeps 24px
		// clear of every other dot; the next event goes first so it always shows. Dots that cannot fit on a
		// crowded day are left off, and the header points to Explore for them.
		const gap = (24 / Math.max(width, 1)) * 100;
		const lanes: number[][] = [[], [], []];
		const order = next ? [next, ...inRange.filter((x) => x !== next)] : inRange;
		const placed = new Map<string, { e: UwlEvent; x: number; lane: number; past: boolean; next: boolean }>();
		for (const x of order) {
			const px = pos(Date.parse(x.starts_at));
			const lane = lanes.findIndex((xs) => xs.every((o) => Math.abs(px - o) >= gap));
			if (lane === -1) continue;
			lanes[lane].push(px);
			placed.set(x.id, { e: x, x: px, lane, past: isPast(x, now), next: x === next });
		}
		const dots = inRange.filter((x) => placed.has(x.id)).map((x) => placed.get(x.id)!);
		const hidden = inRange.length - dots.length;
		const types = [...new Set(inRange.map((x) => x.type))] as EventType[];
		return { pos, months, dots, hidden, next, types, today: pos(now) };
	});
</script>

<div class="term" class:hero={tone === 'hero'}>
	<div class="term-h">
		<h2 class="h4">This term at a glance</h2>
		<div class="key">
			{#each data.types as k}<span><i style="background:{typeColour(k)}"></i>{TYPES[k].name}</span>{/each}
			{#if data.hidden}<a class="more" href="/explore">{data.hidden} more in Explore</a>{/if}
		</div>
	</div>
	<div class="track" bind:clientWidth={width}>
		<div class="line"></div>
		<span class="today" style="left:{data.today.toFixed(2)}%"><span>Today</span></span>
		{#each data.dots as d (d.e.id)}
			<a
				class="dot"
				class:edge-l={d.x < 22}
				class:edge-r={d.x > 78}
				class:past={d.past}
				class:next={d.next}
				href="/events/{d.e.slug}"
				style="left:{d.x.toFixed(2)}%;--c:{typeColour(d.e.type)};--lane:{d.lane}"
				aria-label="{d.e.title}, {fWhen(d.e.starts_at, d.e.ends_at)}"
			>
				<span class="tip"><b>{d.e.title}</b><small>{fWhen(d.e.starts_at, d.e.ends_at)}</small></span>
			</a>
		{/each}
		{#if data.next}
			<a class="nextup" href="/events/{data.next.slug}" style="left:{Math.min(76, data.pos(Date.parse(data.next.starts_at))).toFixed(2)}%">
				<small>Next up</small><b>{data.next.title}</b><span class="note">{fWhen(data.next.starts_at, data.next.ends_at)}</span>
			</a>
		{/if}
	</div>
	<div class="axis">
		{#each data.months as m}<span style="left:{data.pos(m).toFixed(2)}%"><span class="ml">{fDate(m, { month: 'long' })}</span><span class="ms">{fDate(m, { month: 'short' })}</span></span>{/each}
	</div>
	{#if data.next}
		<a class="nextup-m" href="/events/{data.next.slug}"><i style="background:{typeColour(data.next.type)}"></i><span><small>Next up</small> <b>{data.next.title}</b> <span class="note">{fWhen(data.next.starts_at, data.next.ends_at)}</span></span></a>
	{/if}
</div>

<style>
	.term { padding: clamp(32px, 5vw, 56px) 0 clamp(24px, 4vw, 44px); overflow-x: clip; }
	.term-h { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 28px; }
	.term-h h2 { color: var(--mute); font-weight: 500; font-stretch: 100%; letter-spacing: 0; }
	.key { display: flex; gap: 6px 16px; flex-wrap: wrap; font-size: 13px; color: var(--mute); }
	.key span { display: inline-flex; align-items: center; gap: 6px; }
	.more { color: var(--link); font-weight: 600; font-size: 13px; }
	.key i { width: 8px; height: 8px; border-radius: 50%; }
	.track { position: relative; height: 150px; }
	.line { position: absolute; left: 0; right: 0; top: 40px; height: 1px; background: var(--line2); transform-origin: left; }
	:global(:root[data-theme='dark']) .line { background: color-mix(in srgb, var(--mute) 55%, transparent); }
	/* The label sits under the line so stacked dots above it never cover it. */
	.today { position: absolute; top: 28px; height: 26px; width: 0; border-left: 2px solid var(--link); }
	.today span { position: absolute; top: 24px; left: 0; transform: translateX(-50%); font-size: 12px; font-weight: 600; color: var(--link); white-space: nowrap; }
	/* The link is a 24px touch target; the visible dot is drawn inside it. */
	.dot { position: absolute; top: calc(40px - 12px - var(--lane) * 24px); width: 24px; height: 24px; margin-left: -12px; border-radius: 50%; z-index: 2; transition: transform 0.15s; }
	/* --cc is the drawn colour: the type colour, lightened in dark mode so dark blues stay visible. */
	.dot { --cc: var(--c); }
	:global(:root[data-theme='dark']) .dot { --cc: color-mix(in srgb, var(--c) 55%, #fff); }
	.dot::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: var(--cc); border: 2.5px solid var(--bg); box-shadow: 0 0 0 1.5px var(--cc); }
	.dot.past::after { background: var(--bg); box-shadow: 0 0 0 1.5px var(--mute); }
	.dot.next::after { inset: 3px; }
	.dot:hover, .dot:focus-visible { transform: scale(1.25); z-index: 4; }
	.tip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--bg); padding: 8px 12px; border-radius: 10px; width: max-content; max-width: min(280px, 70vw); font-size: 13px; opacity: 0; pointer-events: none; transition: opacity 0.12s; }
	/* Tooltips near either end open inwards so they never stick out past the screen. */
	.dot.edge-l .tip { left: -1px; transform: none; }
	.dot.edge-r .tip { left: auto; right: -1px; transform: none; }
	.tip b { display: block; font-weight: 600; }
	.tip small { opacity: 0.75; }
	.dot:hover .tip, .dot:focus-visible .tip { opacity: 1; }
	.nextup { position: absolute; top: 76px; display: flex; flex-direction: column; padding-left: 14px; border-left: 1px solid var(--line2); text-decoration: none; color: var(--ink); max-width: 22em; }
	.nextup small { color: var(--link); font-weight: 600; font-size: 12.5px; }
	.nextup b { font-size: 18px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.015em; line-height: 1.25; }
	.nextup:hover b { text-decoration: underline; }
	.axis { position: relative; height: 20px; border-top: 1px solid var(--line); }
	.axis > span { position: absolute; top: 6px; font-size: 12.5px; color: var(--mute); padding-left: 6px; border-left: 1px solid var(--line); line-height: 1; white-space: nowrap; }
	@media (prefers-reduced-motion: no-preference) {
		.line { animation: draw 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
		.dot, .today, .nextup { animation: fadein 0.4s 0.6s both; }
	}
	@keyframes draw { from { transform: scaleX(0); } }
	@keyframes fadein { from { opacity: 0; } }
	.ms { display: none; }
	.nextup-m { display: none; align-items: baseline; gap: 10px; margin-top: 18px; color: var(--ink); text-decoration: none; line-height: 1.45; }
	.nextup-m i { flex: none; width: 10px; height: 10px; border-radius: 50%; transform: translateY(1px); }
	:global(:root[data-theme='dark']) .nextup-m i { filter: brightness(1.6); }
	.nextup-m small { color: var(--link); font-weight: 600; font-size: 13px; }
	.nextup-m b { font-weight: 600; }
	.nextup-m:hover b { text-decoration: underline; }
	/* Hero tone: drawn on the home hero's ground. The page sets --tl-* per theme (day or night);
	   the fallbacks here are the night colours. Every text colour is 4.5:1 or better on its ground. */
	.term.hero { --tg: var(--hero-ground, #06223f); padding: 8px 0 0; }
	.term.hero .term-h { margin-bottom: 20px; }
	.term.hero .term-h h2 { color: var(--tl-head, #a9cde2); }
	.term.hero .key { color: var(--tl-key, #c4cdd5); }
	.term.hero .more { color: var(--tl-more, #a9cde2); }
	.term.hero .line { background: var(--tl-line, rgb(255 255 255 / 0.25)); }
	.term.hero .today { border-left-color: var(--tl-today, #73a8c8); }
	.term.hero .today span { color: var(--tl-today, #73a8c8); }
	.term.hero .dot { --cc: color-mix(in srgb, var(--c) var(--tl-dot-mix, 55%), #fff); }
	.term.hero .dot::after { border-color: var(--tg); }
	.term.hero .dot.past::after { background: var(--tg); box-shadow: 0 0 0 1.5px var(--tl-past, rgb(255 255 255 / 0.45)); }
	.term.hero .tip { background: var(--tl-tip-bg, #fff); color: var(--tl-tip-fg, #121b26); }
	.term.hero .nextup { color: var(--tl-next-title, #fff); border-left-color: var(--tl-rule, rgb(255 255 255 / 0.15)); }
	.term.hero .nextup small { color: var(--tl-next-label, #73a8c8); }
	.term.hero .nextup .note { color: var(--tl-next-date, #c4cdd5); }
	.term.hero .axis { border-top-color: var(--tl-rule, rgb(255 255 255 / 0.15)); }
	.term.hero .axis > span { color: var(--tl-axis-label, #a9cde2); border-left-color: var(--tl-rule, rgb(255 255 255 / 0.15)); }
	.term.hero .nextup-m { color: var(--tl-next-title, #fff); }
	.term.hero .nextup-m small { color: var(--tl-next-label, #73a8c8); }
	.term.hero .nextup-m .note { color: var(--tl-next-date, #c4cdd5); }
	.term.hero .nextup-m i { filter: var(--tl-dot-filter, brightness(1.6)); }
	@media (max-width: 900px) { .nextup { display: none; } .nextup-m { display: flex; } .track { height: 72px; } }
	@media (max-width: 600px) { .key > span { display: none; } .ml { display: none; } .ms { display: inline; } }
</style>
