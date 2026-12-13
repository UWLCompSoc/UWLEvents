<script lang="ts">
	// One achievement badge image. Locked badges are shown greyed out.
	import { badge, badgeSrc } from '$lib/achievements.svelte';
	let { key, size = 24, locked = false, decorative = false }: { key: string; size?: number; locked?: boolean; decorative?: boolean } = $props();
	const def = $derived(badge(key));
</script>

{#if def}
	<img
		class="badge-img"
		class:locked
		src={badgeSrc(key)}
		alt={decorative ? '' : `${def.name} badge${locked ? ' (not earned yet)' : ''}`}
		title={decorative ? undefined : def.name}
		width={size}
		height={size}
		loading="lazy"
		decoding="async"
	/>
{/if}

<style>
	.badge-img { display: inline-block; flex: none; vertical-align: middle; }
	.locked { filter: grayscale(1); opacity: 0.35; }
</style>
