<script lang="ts" module>
	// The London skyline, ported from the prototype's skyline().
	// Seeded, so it draws the same every time. Decorative only, and nothing moves.
	// Drawn 16:1 wide (the prototype was 6:1) so a short strip never crops the tops of the
	// buildings: with xMidYMax slice, narrower screens just show the middle of it.
	type R = { x: number; y: number; w: number; h: number; o?: number };
	type Art = { back: R[]; mid: R[]; win: R[]; front: R[] };
	const W = 3840;
	const H = 240;

	/** scale shortens the buildings; withFront adds the low front row the buildings stand on. */
	function build(scale: number, withFront: boolean): Art {
		let s = 11;
		const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
		const art: Art = { back: [], mid: [], win: [], front: [] };
		const winFloor = withFront ? H - 30 : H - 12;
		for (let x = -20; x < W; ) {
			const w = 40 + r() * 70, h = (70 + r() * 120) * scale, lift = 40 * scale;
			art.back.push({ x, y: H - h - lift, w, h: h + lift });
			x += w + 4;
		}
		for (let x = -10; x < W; ) {
			const w = 46 + r() * 80, h = (60 + r() * 110) * scale, y = H - h;
			art.mid.push({ x, y, w, h });
			for (let wy = y + 12; wy < winFloor; wy += 16)
				for (let wx = x + 9; wx < x + w - 12; wx += 14) if (r() < 0.32) art.win.push({ x: wx, y: wy, w: 6, h: 8, o: 0.45 + r() * 0.55 });
			if (r() < 0.12) art.mid.push({ x: x + w / 2 - 2, y: y - 26 * scale, w: 4, h: 26 * scale });
			x += w + 6;
		}
		if (withFront)
			for (let x = -30; x < W; ) {
				const w = 80 + r() * 140, h = 18 + r() * 46;
				art.front.push({ x, y: H - h, w, h });
				x += w - 10;
			}
		return art;
	}
	const ART = { hero: build(1, true), footer: build(0.55, false) };
	const n = (v: number) => Math.round(v);
</script>

<script lang="ts">
	// hero: on the hero gradient, standing on --hero-ground. footer: on the page background, sitting
	// directly on the footer's ground (--foot-ground), so the page shows between the buildings.
	let { variant = 'hero' }: { variant?: 'hero' | 'footer' } = $props();
	const art = $derived(ART[variant]);
	// The footer's viewBox is cropped to its tallest building so the strip has no empty top band.
	const top = $derived(variant === 'footer' ? Math.floor(Math.min(...ART.footer.back.map((b) => b.y), ...ART.footer.mid.map((b) => b.y))) - 2 : 0);
</script>

<svg class="skyline {variant}" viewBox="0 {top} {W} {H - top}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
	{#if variant === 'hero'}
		<g class="hb">{#each art.back as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
		<g class="hm">{#each art.mid as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
	{:else}
		<g class="g fb">{#each art.back as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
		<g class="g">{#each art.mid as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} />{/each}</g>
	{/if}
	<g class="w">{#each art.win as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width="6" height="8" opacity={b.o?.toFixed(2)} />{/each}</g>
	{#if art.front.length}<g class="front">{#each art.front as b, i (i)}<rect x={n(b.x)} y={n(b.y)} width={n(b.w)} height={n(b.h)} rx="2" />{/each}</g>{/if}
</svg>

<style>
	/* bottom: -1px overlaps the ground below by a pixel so no seam can show. */
	.skyline { display: block; width: 100%; pointer-events: none; }
	.skyline.hero { position: absolute; left: 0; right: 0; bottom: -1px; height: clamp(96px, 10vw, 140px); z-index: 0; }
	.skyline.footer { position: relative; height: clamp(70px, 8vw, 110px); margin-bottom: -1px; }
	/* The front row stands on the hero's ground (same colour, no seam); the page colour elsewhere. */
	.front { fill: var(--hero-ground, var(--bg)); }
	.g { fill: var(--foot-ground, #00264d); }
	.fb { opacity: var(--foot-back-o, 0.35); }
	/* Hero colours come from the page per theme (--sky-*); the fallbacks are the night look. */
	.hb { fill: var(--sky-back, #73a8c8); opacity: var(--sky-back-o, 0.18); }
	.hm { fill: var(--sky-mid, #03203c); opacity: var(--sky-mid-o, 0.85); }
	.w { fill: var(--sky-win, #cfe4f3); }
</style>
