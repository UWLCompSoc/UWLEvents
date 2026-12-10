<script lang="ts">
	// Public results once the organiser publishes them: winners and shortlisted teams, by track.
	import { outcomeLabel } from '$lib/competition';
	import type { PublicResult } from '$lib/types';

	let { results, id = 'results' }: { results: PublicResult[]; id?: string } = $props();
	const groups = $derived.by(() => {
		const m = new Map<string, { name: string; kind: string; rows: PublicResult[] }>();
		for (const r of results) {
			const k = r.track_id ?? '';
			if (!m.has(k)) m.set(k, { name: r.track_name, kind: r.track_kind, rows: [] });
			m.get(k)!.rows.push(r);
		}
		return [...m.entries()].map(([k, g]) => ({ k, ...g }));
	});
</script>

{#if results.length}
	<section class="sec" {id} aria-labelledby="{id}-h">
		<h2 class="h3" id="{id}-h">Results</h2>
		<div class="groups">
			{#each groups as g (g.k)}
				<div class="group">
					<h3 class="h4">{g.k ? g.name : 'Overall'}{#if g.kind === 'partner'} <span class="note">Partner challenge</span>{/if}</h3>
					<ol>
						{#each g.rows as r (r.team_name + r.outcome)}
							<li class:win={r.outcome === 'winner'}>
								<span class="badge">{r.outcome === 'winner' ? (r.placement ?? '★') : ''}</span>
								<div>
									<b>{r.team_name}</b>
									{#if r.title}<span class="small">{r.title}{#if r.tagline} · <span class="muted">{r.tagline}</span>{/if}</span>{/if}
								</div>
								<span class="tag {r.outcome === 'winner' ? 'wine' : 'grey'}">{outcomeLabel(r.outcome, r.placement)}</span>
							</li>
						{/each}
					</ol>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.groups { display: grid; gap: 18px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
	.group .h4 { font-size: 16px; margin: 0 0 8px; }
	.group .note { font-weight: 400; margin-left: 4px; }
	ol { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
	li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); }
	li div { display: flex; flex-direction: column; gap: 2px; }
	.badge { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 14px; color: var(--mute); border: 1px solid var(--line2); }
	li.win .badge { background: var(--wine); color: #fff; border-color: var(--wine); }
	@media (max-width: 420px) { li { grid-template-columns: 32px minmax(0, 1fr); } li .tag { grid-column: 2; justify-self: start; } }
</style>
