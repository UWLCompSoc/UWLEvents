<script lang="ts">
	// Team members as teammates and judges see them: photo, name, "what you do" and links. No emails.
	import Avatar from '$lib/components/Avatar.svelte';
	import LinkIcons from '$lib/components/LinkIcons.svelte';
	import { photoUrl } from '$lib/photos';
	import type { MemberCard } from '$lib/types';
	import type { Snippet } from 'svelte';

	let { members, label = 'Team members', extra }: {
		members: MemberCard[];
		label?: string;
		/** Anything to add after a member's name, such as "You" or "Captain". */
		extra?: Snippet<[MemberCard]>;
	} = $props();
</script>

<ul class="mcards" aria-label={label}>
	{#each members as m (m.user_id)}
		<li>
			<Avatar name={m.full_name || 'Team member'} size="sm" src={photoUrl('avatars', m.avatar_path)} />
			<div class="who">
				<b>{m.full_name || 'Team member'}</b>{#if extra}{@render extra(m)}{/if}
				{#if m.headline}<span class="note">{m.headline}</span>{/if}
			</div>
			<LinkIcons person={m} name={m.full_name || 'this team member'} />
		</li>
	{/each}
</ul>

<style>
	.mcards { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
	.mcards li { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); }
	.mcards li:first-child { border-top: 0; padding-top: 2px; }
	.who { flex: 1 1 160px; min-width: 0; display: grid; gap: 2px; }
	.who b { overflow-wrap: anywhere; }
	.note { color: var(--mute); font-size: 14px; }
</style>
