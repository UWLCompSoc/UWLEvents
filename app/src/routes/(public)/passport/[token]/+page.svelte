<script lang="ts">
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { download, fDate } from '$lib/format';
	import type { PublicPassport } from '$lib/types';
	import { multiEvent, platformName } from '$lib/siteConfig';
	let person = $state<PublicPassport | null>(null);
	let loading = $state(true);
	let error = $state('');
	$effect(() => {
		const token = page.params.token;
		loading = true; error = '';
		if (!token) { error = 'This passport link is unavailable.'; loading = false; return; }
		api.publicSkillsPassport(token).then((row) => person = row).catch((x) => error = errText(x)).finally(() => loading = false);
	});
	function exportRecord() {
		if (!person) return;
		download('event-attendance-passport.json', JSON.stringify({
			format:'event-attendance-passport',version:1,person:{name:person.full_name,university:person.university,course:person.course},
			issuer:platformName,statement:'This public record is based on event check-ins and is not a cryptographically signed credential.',events:person.event_records
		},null,2),'application/json');
	}
</script>

<svelte:head><title>{person ? `${person.full_name} · Skills passport` : `Skills passport · ${platformName}`}</title><meta name="robots" content="noindex,nofollow" /></svelte:head>

<div class="wrap band">
	{#if loading}<div class="loading"><span class="spinner"></span> Loading skills passport</div>
	{:else if error}<p class="notice bad" role="alert">This passport link is unavailable.</p>
	{:else if !person}<div class="card"><h1 class="h2">Passport unavailable</h1><p class="muted">The owner may have turned off this public link.</p></div>
	{:else}
		<div class="head"><p class="eyebrow">{platformName} · Attendance passport</p><h1 class="h1">{person.full_name}</h1><p class="lead">{[person.course,person.university].filter(Boolean).join(' · ')}</p>
			<p class="small muted">A personal record of events checked in to and the skills listed for those events. This is not a cryptographically signed certificate.</p>
			<div class="row" style="margin-top:16px"><button class="btn sm" onclick={exportRecord}>Download JSON</button>{#if multiEvent}<a class="btn sm ghost" href="/leaderboard">Season leaderboard</a>{/if}</div>
		</div>
		<section class="sec"><h2 class="h3">Skills</h2>{#if person.skills.length}<div class="tags">{#each person.skills as skill}<span class="tag">{skill}</span>{/each}</div>{:else}<p class="muted">No event skills recorded yet.</p>{/if}</section>
		<section class="sec"><h2 class="h3">Events attended ({person.event_records.length})</h2>
			{#if person.event_records.length}<div class="records">{#each person.event_records as event (`${event.slug}-${event.checked_in_at}`)}<article class="card"><p class="muted small">{fDate(event.starts_at)}</p><h3>{event.title}</h3><p class="small">Attended {fDate(`${event.checked_in_at}T12:00:00Z`)}</p>{#if event.skills?.length}<div class="tags">{#each event.skills as skill}<span class="tag">{skill}</span>{/each}</div>{/if}<a class="small" href="/events/{event.slug}">View event</a></article>{/each}</div>
			{:else}<p class="muted">No attendance records are available.</p>{/if}
		</section>
	{/if}
</div>

<style>
	.head { max-width:760px; }
	.eyebrow { color:var(--link); font-weight:600; margin-bottom:8px; }
	.head h1 { margin-bottom:8px; }
	.sec { margin-top:32px; }
	.sec h2 { margin-bottom:14px; }
	.records { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr)); gap:12px; }
	.records h3 { margin:5px 0; }
	.records .tags { margin:10px 0; }
</style>
