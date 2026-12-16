<script lang="ts">
	// A person's or team's picture, with their initials when there is none (or it fails to load).
	// Sizes: sm 32px (lists), default 40px, lg 64px, xl 96px (profile and team pages).
	import { avatarColour, initials } from '$lib/format';
	let { name, size = '', src = null, square = false }: { name: string; size?: '' | 'sm' | 'lg' | 'xl'; src?: string | null; square?: boolean } = $props();
	let failed = $state<string | null>(null);
</script>

{#if src && failed !== src}
	<img class="av {size}" class:sq={square} {src} alt={name} loading="lazy" decoding="async" onerror={() => (failed = src)} />
{:else}
	<span class="av {size}" class:sq={square} style="background:{avatarColour(name)}" aria-hidden="true">{initials(name)}</span>
{/if}
