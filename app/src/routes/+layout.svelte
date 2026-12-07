<script lang="ts">
	import '@fontsource-variable/instrument-sans/standard.css';
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { initAuth } from '$lib/auth.svelte';
	import { initTheme } from '$lib/theme.svelte';
	import { configured } from '$lib/supabase';
	import Toast from '$lib/components/Toast.svelte';
	import Setup from '$lib/components/Setup.svelte';

	let { children }: { children: Snippet } = $props();
	onMount(() => {
		initTheme();
		initAuth();
	});
</script>

<a class="skip" href="#main">Skip to content</a>
{#if configured}
	{@render children()}
{:else}
	<Setup />
{/if}
<Toast />
