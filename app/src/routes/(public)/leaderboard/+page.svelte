<script lang="ts">
	// Multi-event platform: the season leaderboard. Single-event (HackUWL) site: the hackathon ranking.
	import { multiEvent } from '$lib/siteConfig';
	import SeasonLeaderboard from '$lib/components/SeasonLeaderboard.svelte';
	import HackathonLeaderboard from '$lib/components/HackathonLeaderboard.svelte';
</script>

{#if multiEvent}<SeasonLeaderboard />{:else}<HackathonLeaderboard />{/if}
