<script lang="ts">
	// A person's profile links as small icon buttons. Each has a text label for screen readers.
	import { filledLinks } from '$lib/profileLinks';
	import type { ProfileLinks } from '$lib/types';

	let { person, name }: { person: Partial<ProfileLinks>; name: string } = $props();
	const links = $derived(filledLinks(person));
</script>

{#if links.length}
	<ul class="links" aria-label="{name}’s links">
		{#each links as l (l.key)}
			<li>
				<a href={l.href} target="_blank" rel="noopener noreferrer nofollow" title={l.label}>
					<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
						{#if l.key === 'linkedin_url'}
							<path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V21h-4v-5.5c0-1.31-.02-3-1.83-3-1.83 0-2.11 1.43-2.11 2.9V21H9z" />
						{:else if l.key === 'github_url'}
							<path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5Z" />
						{:else if l.key === 'social_url' && l.label === 'Instagram'}
							<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></g>
						{:else if l.key === 'social_url'}
							<path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77zm-1.08 16.2h1.7L7.4 4.73H5.58z" />
						{:else}
							<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" /></g>
						{/if}
					</svg>
					<span class="sr">{l.label} for {name} (opens in a new tab)</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.links { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px; }
	.links a { display: inline-grid; place-items: center; width: 32px; height: 32px; border: 1px solid var(--line); border-radius: 8px; color: var(--ink); background: var(--card); }
	.links a:hover { color: var(--blue); border-color: currentColor; }
	.links a:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
</style>
