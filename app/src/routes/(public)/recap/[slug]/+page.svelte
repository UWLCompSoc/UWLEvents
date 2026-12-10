<script lang="ts">
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { fDate, fTime } from '$lib/format';
	import type { EventRecap } from '$lib/types';
	import { platformName } from '$lib/siteConfig';
	let recap = $state<EventRecap | null>(null);
	let loading = $state(true);
	let error = $state('');
	$effect(() => {
		const slug = page.params.slug;
		loading = true; error = '';
		if (!slug) { error = 'This event recap is unavailable.'; loading = false; return; }
		api.publicEventRecap(slug).then((r) => recap = r).catch((x) => error = errText(x)).finally(() => loading = false);
	});
</script>

<svelte:head><title>{recap ? `${recap.title} recap · ${platformName}` : `Event recap · ${platformName}`}</title></svelte:head>

<div class="wrap band">
	{#if loading}<div class="loading"><span class="spinner"></span> Loading recap</div>
	{:else if error}<p class="notice bad" role="alert">{error}</p>
	{:else if !recap}<section class="card"><h1 class="h2">Recap not available</h1><p class="muted" style="margin-top:8px">This event has no public recap yet.</p><a class="btn" href="/events/{page.params.slug}" style="margin-top:16px">View event</a></section>
	{:else}
		<a href="/events/{recap.slug}" class="small">← Event page</a>
		<div class="recap">
			<p class="eyebrow">Event recap</p>
			<h1 class="h1">{recap.title}</h1>
			<p class="lead">{recap.summary}</p>
			<p class="muted">{fDate(recap.starts_at)} · {fTime(recap.starts_at)}{#if recap.venue} · {recap.venue}{/if}</p>
			<div class="stats">
				<div class="card"><b>{recap.checked_in}</b><span>Attended</span></div>
				<div class="card"><b>{recap.feedback_count}</b><span>Feedback responses</span></div>
				<div class="card"><b>{recap.average_rating ?? '—'}{#if recap.average_rating}<small>/5</small>{/if}</b><span>Average rating</span></div>
			</div>
			<article class="card body">{recap.body}</article>
			{#if recap.skills.length}<section><h2 class="h3">Skills explored</h2><div class="tags">{#each recap.skills as skill}<span class="tag">{skill}</span>{/each}</div></section>{/if}
			<p class="hint">Published {fDate(recap.published_at)}</p>
		</div>
	{/if}
</div>

<style>
	.recap { max-width:850px; margin:28px auto 0; }
	.eyebrow { color:var(--link); font-weight:600; margin-bottom:10px; }
	.recap h1 { margin-bottom:10px; }
	.stats { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin:28px 0; }
	.stats .card { display:grid; gap:5px; }
	.stats b { font-size:1.55rem; }
	.stats small { font-size:.9rem; color:var(--mute); }
	.stats span { color:var(--mute); font-size:.85rem; }
	.body { white-space:pre-wrap; line-height:1.7; }
	.recap section { margin-top:28px; }
	@media(max-width:620px) { .stats { grid-template-columns:1fr; } }
</style>
