<script lang="ts">
	import { theme } from '$lib/theme.svelte';
	import { brandLogoUrl, initials, isUniversityMode, organisationName } from '$lib/siteConfig';
	let { mark = false, height = 34 }: { mark?: boolean; height?: number } = $props();
	const src = $derived(brandLogoUrl || (isUniversityMode ? `/brand/uwl-${mark ? 'mark' : 'logo'}${theme.dark ? '-reversed' : ''}.svg` : ''));
</script>

{#if src}<img {src} alt={organisationName} style="height:{height}px;width:auto;display:block" />
{:else}<span class="brand-mark" style="--mark-height:{height}px" aria-hidden="true">{initials()}</span><span class="sr">{organisationName}</span>{/if}

<style>
	.brand-mark { display:grid; place-items:center; width:var(--mark-height); height:var(--mark-height); border-radius:10px; background:#0055a3; color:#fff; font-weight:700; font-size:calc(var(--mark-height) * .38); letter-spacing:-.04em; }
</style>
