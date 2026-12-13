<script lang="ts" module>
	// The home hero's London skyline, ported from the prototype's skyline().
	// Seeded, so it draws the same every time. Decorative only, and nothing moves.
	type R = { x: number; y: number; w: number; h: number; o?: number };
	const W = 1440;
	const H = 240;
	let s = 11;
	const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
	const back: R[] = [];
	const mid: R[] = [];
	const win: R[] = [];
	const front: R[] = [];
	for (let x = -20; x < W; ) {
		const w = 40 + r() * 70, h = 70 + r() * 120;
		back.push({ x, y: H - h - 40, w, h: h + 40 });
		x += w + 4;
	}
	for (let x = -10; x < W; ) {
		const w = 46 + r() * 80, h = 60 + r() * 110, y = H - h;
		mid.push({ x, y, w, h });
		for (let wy = y + 12; wy < H - 30; wy += 16)
			for (let wx = x + 9; wx < x + w - 12; wx += 14) if (r() < 0.32) win.push({ x: wx, y: wy, w: 6, h: 8, o: 0.45 + r() * 0.55 });
		if (r() < 0.12) mid.push({ x: x + w / 2 - 2, y: y - 26, w: 4, h: 26 });
		x += w + 6;
	}
	for (let x = -30; x < W; ) {
		const w = 80 + r() * 140, h = 18 + r() * 46;
		front.push({ x, y: H - h, w, h });
		x += w - 10;
	}
	const n = (v: number) => Math.round(v);
</script>

<svg class="skyline" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
	<g fill="#73A8C8" opacity=".18">{#each back as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
	<g fill="#03203c" opacity=".85">{#each mid as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
	<g fill="#cfe4f3">{#each win as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width="6" height="8" opacity={b.o?.toFixed(2)} />{/each}</g>
	<g class="front">{#each front as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} rx="2" />{/each}</g>
</svg>

<style>
	.skyline { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: clamp(140px, 18vw, 240px); display: block; z-index: 0; pointer-events: none; }
	.front { fill: var(--bg); }
</style>
