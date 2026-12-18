<script lang="ts">
	// "Meet the judges": the judges who chose to be shown on the site. No emails.
	import Avatar from '$lib/components/Avatar.svelte';
	import LinkIcons from '$lib/components/LinkIcons.svelte';
	import { photoUrl } from '$lib/photos';
	import type { PublicJudge } from '$lib/types';

	let { judges, label }: { judges: PublicJudge[]; label: string } = $props();
</script>

<ul class="jcards" aria-label={label}>
	{#each judges as j, i (i)}
		<li>
			<Avatar name={j.full_name} size="lg" src={photoUrl('avatars', j.avatar_path)} />
			<div class="txt">
				<h3>{j.full_name}</h3>
				<p class="role">{j.job_title}, {j.organisation}</p>
				{#if j.role === 'lecturer'}<span class="tag grey">Lecturer</span>{/if}
				{#if j.bio}<p class="bio">{j.bio}</p>{/if}
			</div>
			<LinkIcons person={j} name={j.full_name} />
		</li>
	{/each}
</ul>

<style>
	.jcards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
	.jcards li { display: grid; align-content: start; justify-items: start; gap: 12px; padding: 20px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
	.txt { display: grid; gap: 4px; justify-items: start; }
	h3 { font-size: 18px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.01em; margin: 0; }
	.role { margin: 0; color: var(--ink); }
	.bio { margin: 4px 0 0; color: var(--mute); font-size: 15px; }
</style>
