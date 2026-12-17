<script lang="ts">
	// The judges' briefing and "How scoring works", from lib/hackathon.ts. Shown above the scorecards on the judge
	// home and, read-only, on a lecturer's overview.
	import { HACKATHON } from '$lib/hackathon';

	let { audience = 'judge' }: { audience?: 'judge' | 'lecturer' } = $props();

	const H = HACKATHON;
	const dayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
	const slots = H.agenda.flatMap((d) => d.items.filter((a) => a.judges).map((a) => ({ day: `${d.label}, ${dayName(d.date)}`, time: a.end ? `${a.time}–${a.end}` : a.time, title: a.title })));
	const crit = H.judging.criteria;
	const total = crit.reduce((s, c) => s + c.weight, 0);
	const pct = (w: number) => Math.round((w / total) * 100);
</script>

<div class="brief">
	<section class="card stack" aria-labelledby="brief-h">
		<h2 class="h3" id="brief-h">{audience === 'judge' ? 'Your briefing' : 'Judging briefing'}</h2>
		<dl class="facts">
			<div><dt>When</dt><dd>{H.datesLabel}</dd></div>
			<div><dt>Where</dt><dd>{H.venue}</dd></div>
		</dl>
		<div>
			<h3 class="h4">{audience === 'judge' ? 'When we need you' : 'When judges are on the floor'}</h3>
			<ul class="list slots">
				{#each slots as s (s.day + s.time)}
					<li><span class="t">{s.time}</span><span class="grow"><b>{s.title}</b><small>{s.day}</small></span></li>
				{/each}
			</ul>
		</div>
		<div>
			<h3 class="h4">Questions on the day</h3>
			<ul class="list contacts">
				{#each H.organisers as o (o.email)}
					<li><span class="grow"><b>{o.name}</b><small>{o.role}</small></span><a href="mailto:{o.email}">{o.email}</a></li>
				{/each}
			</ul>
		</div>
	</section>

	<section class="card stack" aria-labelledby="how-h">
		<h2 class="h3" id="how-h">How scoring works</h2>
		<p class="small">Score each project from <b>1 to {H.judging.scale}</b> on every criterion, where 1 is weak and {H.judging.scale} is outstanding. A team’s score is the weighted average across judges.</p>
		<ul class="list crit">
			{#each crit as c (c.name)}
				<li>
					<span class="w" aria-label="{pct(c.weight)} percent">{pct(c.weight)}%</span>
					<span class="grow"><b>{c.name}</b><small>{c.description}</small></span>
				</li>
			{/each}
		</ul>
		<ul class="rules small">
			<li>Ties go to the team with the higher <b>{H.judging.tieBreak}</b> score.</li>
			<li>Written feedback is shown to the team when results are published, without the judge’s name. Organisers see who wrote it.</li>
			<li>If you know a team well, declare a conflict on their scorecard and you won’t score them.</li>
		</ul>
	</section>
</div>

<style>
	.brief { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 16px; align-items: start; }
	.h4 { font-size: 15px; margin: 0 0 6px; }
	.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px 20px; margin: 0; }
	.facts dt { font-size: 13px; color: var(--mute); }
	.facts dd { margin: 2px 0 0; font-weight: 600; }
	.list li { display: flex; gap: 14px; align-items: baseline; }
	.list .grow { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
	.list small { color: var(--mute); font-size: 13px; }
	.t { min-width: 92px; font-variant-numeric: tabular-nums; color: var(--mute); }
	.contacts a { font-size: 14px; overflow-wrap: anywhere; }
	@media (max-width: 480px) { .contacts li { flex-direction: column; gap: 2px; } }
	.w { flex: none; min-width: 48px; padding: 3px 0; border-radius: 8px; background: var(--skyl); color: var(--link); font-weight: 600; font-size: 13px; text-align: center; font-variant-numeric: tabular-nums; }
	.rules { margin: 0; padding-left: 18px; display: grid; gap: 6px; color: var(--ink); }
</style>
