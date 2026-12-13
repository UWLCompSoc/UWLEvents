<script lang="ts">
	// Profile: all 12 badges. Earned ones in colour with the date; locked ones greyed out with how to earn them.
	import { onMount } from 'svelte';
	import { BADGES, mine, refreshMine } from '$lib/achievements.svelte';
	import { fDate } from '$lib/format';
	import BadgeButton from './BadgeButton.svelte';

	onMount(() => { refreshMine(); });
	const earned = $derived(new Map(mine.list.map((a) => [a.badge_key, a])));
</script>

<section class="card badges" id="badges" aria-labelledby="badges-h">
	<div class="head">
		<h2 class="h3" id="badges-h">Badges</h2>
		{#if mine.loaded}<span class="tag">{earned.size} of {BADGES.length}</span>{/if}
	</div>
	<p class="muted small">Earn badges by taking part. Select one to see it again. They show on the leaderboard and attendee directories only if you’ve chosen to appear there.</p>
	{#if !mine.loaded && mine.error}
		<p class="notice bad" role="alert">Your badges couldn’t be loaded. Reload the page to try again.</p>
	{:else if !mine.loaded}
		<div class="loading"><span class="spinner"></span> Loading your badges</div>
	{:else}
		<ul class="grid-b">
			{#each BADGES as b (b.key)}
				{@const a = earned.get(b.key)}
				<li class:off={!a}>
					<BadgeButton key={b.key} size={64} own locked={!a} earnedAt={a?.earned_at ?? null} />
					<b>{b.name}</b>
					{#if a}
						<span class="when">Earned {fDate(a.earned_at)}{#if a.event_title}{' · '}{a.event_title}{/if}</span>
						{#if a.note}<span class="hint">“{a.note}”</span>{/if}
					{:else}
						<span class="hint"><span class="sr">Not earned yet. </span>{b.rule}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.badges { margin-bottom: 16px; scroll-margin-top: 90px; }
	.head { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
	.grid-b { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 18px 14px; }
	.grid-b li { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; }
	.grid-b b { font-size: 14.5px; margin-top: 6px; }
	.when { font-size: 13px; color: var(--ink2, var(--ink)); }
	.hint { font-size: 12.5px; color: var(--mute); line-height: 1.4; max-width: 22ch; }
	.off b { color: var(--mute); }
	@media (max-width: 420px) { .grid-b { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
