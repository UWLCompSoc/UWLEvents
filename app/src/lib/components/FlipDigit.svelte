<script lang="ts">
	// One split-flap (departure board) digit. When the value changes, the top half of the old digit folds down over the hinge
	// and becomes the bottom half of the new one: 150ms down to the hinge, 150ms down to rest. Only a digit whose value changes
	// flips, and nothing flips on the first render. With `still` (reduced motion) the digit just swaps.
	import { untrack } from 'svelte';

	let { value, still = false }: { value: string; still?: boolean } = $props();

	let cur = $state(untrack(() => value));
	let prev = $state(untrack(() => value));
	let flips = $state(0);

	$effect.pre(() => {
		const v = value;
		untrack(() => {
			if (v === cur) return;
			prev = still ? v : cur;
			cur = v;
			if (!still) flips++;
		});
	});
</script>

<!-- Halves are absolutely placed in a fixed-size card and only transforms animate, so nothing around it moves. -->
<span class="fd" data-flips={flips}>
	<span class="h t"><span>{cur}</span></span>
	<span class="h b"><span>{prev}</span></span>
	{#key flips}
		{#if flips && !still}
			<span class="h t fa"><span>{prev}</span></span>
			<span class="h b fb"><span>{cur}</span></span>
		{/if}
	{/key}
</span>

<style>
	.fd { position: relative; display: inline-block; vertical-align: top; width: 0.7em; height: 1.16em; }
	.fd + :global(.fd) { margin-left: 0.06em; }
	.h { position: absolute; left: 0; right: 0; height: 50%; overflow: hidden; background: var(--cd-flap, #eef4fa); backface-visibility: hidden; }
	.h > span { position: absolute; left: 0; right: 0; height: 200%; display: flex; align-items: center; justify-content: center; line-height: 1; }
	.t { top: 0; border-radius: 0.1em 0.1em 0 0; transform-origin: 50% 100%; }
	.t > span { top: 0; }
	.b { bottom: 0; border-radius: 0 0 0.1em 0.1em; transform-origin: 50% 0; }
	.b > span { bottom: 0; }
	/* The hinge: a hairline across the middle of the card, drawn above the flaps. */
	.fd::after { content: ''; position: absolute; z-index: 3; left: 0; right: 0; top: calc(50% - 0.5px); height: 1px; background: var(--cd-hinge, #fff); }
	/* perspective() in the transform rather than a 3D context, so the flaps never z-fight with the halves under them. */
	.fa { z-index: 2; animation: fold-top 150ms cubic-bezier(0.55, 0, 1, 0.45) both; }
	.fb { z-index: 2; animation: fold-bottom 150ms 150ms cubic-bezier(0, 0.55, 0.45, 1) both; }
	@keyframes fold-top {
		from { transform: perspective(6em) rotateX(0deg); }
		to { transform: perspective(6em) rotateX(-90deg); }
	}
	@keyframes fold-bottom {
		from { transform: perspective(6em) rotateX(90deg); }
		to { transform: perspective(6em) rotateX(0deg); }
	}
	@media (prefers-reduced-motion: reduce) { .fa, .fb { display: none; } }
</style>
