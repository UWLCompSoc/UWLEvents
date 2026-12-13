<script lang="ts">
	// Partners grouped by tier, largest first. Logos sit on white tiles so they read in both themes.
	import { TIERS, safeUrl } from '$lib/competition';
	import { mediaUrl } from '$lib/supabase';
	import type { EventPartner } from '$lib/types';

	let { partners, heading = 'Partners', id = 'partners' }: { partners: EventPartner[]; heading?: string; id?: string } = $props();
	const groups = $derived(TIERS.map((t) => ({ ...t, list: partners.filter((p) => p.tier === t.key) })).filter((g) => g.list.length));
</script>

{#if partners.length}
	<section class="sec partners" {id} aria-labelledby="{id}-h">
		<h2 class="h3" id="{id}-h">{heading}</h2>
		{#each groups as g (g.key)}
			<div class="tier tier-{g.key}">
				<h3 class="note">{g.label}{g.list.length > 1 && !g.label.endsWith('s') ? 's' : ''}</h3>
				<ul>
					{#each g.list as p (p.partner_id)}
						{@const logo = mediaUrl(p.partner.logo_path)}
						{@const site = safeUrl(p.partner.website)}
						<li>
							<!-- Each partner shows its name as well as its logo, so the row reads without recognising logos. -->
							{#if site}
								<a class="item" href={site} target="_blank" rel="noopener noreferrer" title={p.partner.about || p.partner.name}>
									<span class="tile">{#if logo}<img src={logo} alt="" loading="lazy" />{:else}<span class="nm">{p.partner.name}</span>{/if}</span>
									{#if logo}<span class="pn">{p.partner.name}</span>{/if}
									<span class="sr"> (opens in a new tab)</span>
								</a>
							{:else}
								<div class="item" title={p.partner.about || p.partner.name}>
									<span class="tile">{#if logo}<img src={logo} alt="" loading="lazy" />{:else}<span class="nm">{p.partner.name}</span>{/if}</span>
									{#if logo}<span class="pn">{p.partner.name}</span>{/if}
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</section>
{/if}

<style>
	.tier { margin-top: 14px; }
	.tier h3 { margin: 0 0 8px; font-weight: 500; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
	.tier-headline ul { grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); }
	.tier-gold ul { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
	.tier-community ul, .tier-guest ul { grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); }
	.tile { display: grid; place-items: center; height: 76px; padding: 12px 16px; border: 1px solid var(--line); border-radius: var(--r); background: #fff; text-decoration: none; transition: border-color 0.15s; }
	.tier-headline .tile { height: 110px; }
	.tier-community .tile, .tier-guest .tile { height: 60px; }
	.item { display: flex; flex-direction: column; gap: 6px; text-decoration: none; color: var(--ink); }
	a.item:hover .tile { border-color: var(--line2); }
	a.item:hover .pn { text-decoration: underline; }
	.pn { font-size: 13.5px; font-weight: 500; text-align: center; }
	.tile img { max-width: 100%; max-height: 100%; object-fit: contain; }
	.tile .nm { color: #04223f; font-weight: 600; text-align: center; font-size: 15px; }
	@media (max-width: 480px) {
		ul, .tier-gold ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.tier-headline ul { grid-template-columns: 1fr; }
	}
</style>
