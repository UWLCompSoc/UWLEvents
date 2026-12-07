<script lang="ts">
	import { theme } from '$lib/theme.svelte';
	let { mark = false, height = 34 }: { mark?: boolean; height?: number } = $props();
	const src = $derived(`/brand/uwl-${mark ? 'mark' : 'logo'}${theme.dark ? '-reversed' : ''}.svg`);
</script>

<img {src} alt="University of West London" style="height:{height}px;width:auto;display:block" />
