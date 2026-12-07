<script lang="ts">
	// "This term at a glance": every event of the coming months on one hairline. The signature element.
	import { TYPES, typeColour } from '$lib/eventTypes';
	import { fDate, fWhen, isPast } from '$lib/format';
	import type { EventType, UwlEvent } from '$lib/types';

	let { events }: { events: UwlEvent[] } = $props();

	const now = Date.now();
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
		let lastX = -9, lane = 0;
		const dots = inRange.map((x) => {
			const px = pos(Date.parse(x.starts_at));
			lane = px - lastX < 2.2 ? (lane + 1) % 3 : 0;
			lastX = px;
			return { e: x, x: px, lane, past: isPast(x, now), next: x === next };
		});
		const types = [...new Set(inRange.map((x) => x.type))] as EventType[];
		return { pos, months, dots, next, types, today: pos(now) };
	});
</script>

<div class="term">
	<div class="term-h">
		<h2 class="h4">This term at a glance</h2>
		<div class="key">
			{#each data.types as k}<span><i style="background:{typeColour(k)}"></i>{TYPES[k].name}</span>{/each}
		</div>
	</div>
	<div class="track">
		<div class="line"></div>
		<span class="today" style="left:{data.today.toFixed(2)}%"><span>Today</span></span>
		{#each data.dots as d (d.e.id)}
			<a
				class="dot"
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
		{#each data.months as m}<span style="left:{data.pos(m).toFixed(2)}%">{fDate(m, { month: 'long' })}</span>{/each}
	</div>
</div>

<style>
	.term { padding: clamp(32px, 5vw, 56px) 0 clamp(24px, 4vw, 44px); }
	.term-h { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 28px; }
	.term-h h2 { color: var(--mute); font-weight: 500; font-stretch: 100%; letter-spacing: 0; }
	.key { display: flex; gap: 6px 16px; flex-wrap: wrap; font-size: 13px; color: var(--mute); }
	.key span { display: inline-flex; align-items: center; gap: 6px; }
	.key i { width: 8px; height: 8px; border-radius: 50%; }
	.track { position: relative; height: 150px; }
	.line { position: absolute; left: 0; right: 0; top: 40px; height: 1px; background: var(--line2); transform-origin: left; }
	.today { position: absolute; top: 20px; height: 41px; width: 0; border-left: 1.5px solid var(--blue); }
	.today span { position: absolute; top: -22px; left: 0; transform: translateX(-50%); font-size: 12px; font-weight: 600; color: var(--link); white-space: nowrap; }
	.dot { position: absolute; top: calc(40px - 7px - var(--lane) * 16px); width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--c); border: 2.5px solid var(--bg); box-shadow: 0 0 0 1px var(--c); z-index: 2; transition: transform 0.15s; }
	.dot.past { background: var(--bg); box-shadow: 0 0 0 1px var(--line2); }
	.dot.next { width: 18px; height: 18px; margin-left: -9px; top: calc(40px - 9px); }
	.dot:hover, .dot:focus-visible { transform: scale(1.25); z-index: 4; }
	.tip { position: absolute; bottom: calc(100% + 10px); left: 50%; transform: translateX(-50%); background: var(--ink); color: var(--bg); padding: 8px 12px; border-radius: 10px; white-space: nowrap; font-size: 13px; opacity: 0; pointer-events: none; transition: opacity 0.12s; }
	.tip b { display: block; font-weight: 600; }
	.tip small { opacity: 0.75; }
	.dot:hover .tip, .dot:focus-visible .tip { opacity: 1; }
	.nextup { position: absolute; top: 66px; display: flex; flex-direction: column; padding-left: 14px; border-left: 1px solid var(--line2); text-decoration: none; color: var(--ink); max-width: 22em; }
	.nextup small { color: var(--link); font-weight: 600; font-size: 12.5px; }
	.nextup b { font-size: 18px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.015em; line-height: 1.25; }
	.nextup:hover b { text-decoration: underline; }
	.axis { position: relative; height: 20px; border-top: 1px solid var(--line); }
	.axis span { position: absolute; top: 6px; font-size: 12.5px; color: var(--mute); padding-left: 6px; border-left: 1px solid var(--line); line-height: 1; white-space: nowrap; }
	@media (prefers-reduced-motion: no-preference) {
		.line { animation: draw 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
		.dot, .today, .nextup { animation: fadein 0.4s 0.6s both; }
	}
	@keyframes draw { from { transform: scaleX(0); } }
	@keyframes fadein { from { opacity: 0; } }
	@media (max-width: 900px) { .nextup { display: none; } .track { height: 72px; } }
	@media (max-width: 600px) { .key { display: none; } .axis span:nth-child(even) { display: none; } }
</style>
