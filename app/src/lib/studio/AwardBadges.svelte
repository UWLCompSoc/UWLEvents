<script lang="ts">
	// Organiser-awarded badges (Secure by design, Bug hunter). The database checks that the caller
	// manages this event, that nobody awards themselves, and that the person attended.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { fDate } from '$lib/format';
	import { AWARDABLE, badge } from '$lib/achievements.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import type { AchievementAward, AwardCandidate, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let people = $state<AwardCandidate[]>([]);
	let awards = $state<AchievementAward[]>([]);
	let loading = $state(true);
	let error = $state('');
	let who = $state('');
	let key = $state(AWARDABLE[0].key);
	let note = $state('');
	let busy = $state(false);

	async function load() {
		try {
			[people, awards] = await Promise.all([api.eventAwardCandidates(e.id), api.eventAchievementAwards(e.id)]);
			error = '';
		} catch (x) {
			error = errText(x);
		} finally {
			loading = false;
		}
	}
	onMount(load);

	const label = (p: { full_name: string; team_name: string | null }) => (p.team_name ? `${p.full_name || 'Attendee'} (${p.team_name})` : p.full_name || 'Attendee');

	async function award(ev: SubmitEvent) {
		ev.preventDefault();
		if (!who || busy) return;
		busy = true;
		const person = people.find((p) => p.user_id === who);
		const name = badge(key)?.name ?? key;
		try {
			const r = await api.awardAchievement(e.id, who, key, note.trim());
			toast(r === 'already' ? `${person?.full_name || 'They'} already ${person ? 'has' : 'have'} ${name}` : `${name} awarded to ${person?.full_name || 'attendee'}`);
			note = '';
			awards = await api.eventAchievementAwards(e.id);
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = false;
		}
	}

	async function revoke(a: AchievementAward) {
		const name = badge(a.badge_key)?.name ?? a.badge_key;
		if (!confirm(`Take back ${name} from ${a.full_name || 'this attendee'}?`)) return;
		try {
			await api.revokeAchievement(e.id, a.user_id, a.badge_key);
			awards = awards.filter((x) => !(x.user_id === a.user_id && x.badge_key === a.badge_key));
			toast(`${name} taken back`);
		} catch (x) {
			toast(errText(x), true);
		}
	}
</script>

<section class="card stack" aria-labelledby="ab-h">
	<div>
		<h2 class="h3" id="ab-h">Award badge</h2>
		<p class="small muted">Give Secure by design or Bug hunter to someone at this event. They see it on their profile.</p>
	</div>
	{#if error}<p class="notice bad" role="alert">{error}</p>
	{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading attendees</p>
	{:else}
		<div class="cols">
			<form class="stack" onsubmit={award}>
				{#if !people.length}
					<p class="empty">No approved attendees to award yet.</p>
				{:else}
					<div class="field">
						<label for="ab-who">Person</label>
						<select id="ab-who" bind:value={who} required>
							<option value="" disabled>Choose someone</option>
							{#each people as p (p.user_id)}<option value={p.user_id}>{label(p)}</option>{/each}
						</select>
					</div>
					<fieldset class="field">
						<legend>Badge</legend>
						<div class="pick">
							{#each AWARDABLE as b (b.key)}
								<label class="opt" class:on={key === b.key}>
									<input type="radio" name="ab-key" value={b.key} bind:group={key} />
									<Badge key={b.key} size={32} decorative />
									<span><b>{b.name}</b><span class="note">{b.rule}</span></span>
								</label>
							{/each}
						</div>
					</fieldset>
					<div class="field">
						<label for="ab-note">Note <span class="muted">(optional)</span></label>
						<input id="ab-note" maxlength="300" bind:value={note} placeholder="For example: found the login bypass in the API" />
					</div>
					<div><button class="btn pri" type="submit" disabled={busy || !who}>{busy ? 'Awarding…' : 'Award badge'}</button></div>
				{/if}
			</form>
			<div class="stack">
				<h3 class="small"><b>Awarded at this event</b></h3>
				{#if awards.length}
					<ul class="list">
						{#each awards as a (`${a.user_id}-${a.badge_key}`)}
							<li class="aw">
								<Badge key={a.badge_key} size={32} />
								<div class="grow">
									<p><b>{a.full_name || 'Attendee'}</b>{#if a.team_name}<span class="muted">{' · '}{a.team_name}</span>{/if}</p>
									<p class="note">{badge(a.badge_key)?.name ?? a.badge_key} · {fDate(a.earned_at)}{#if a.awarded_by_name}{' · by '}{a.awarded_by_name}{/if}</p>
									{#if a.note}<p class="small">{a.note}</p>{/if}
								</div>
								<button class="btn xs ghost" type="button" onclick={() => revoke(a)}>Revoke<span class="sr"> {badge(a.badge_key)?.name} from {a.full_name}</span></button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="muted small">None yet.</p>
				{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; }
	@media (max-width: 760px) { .cols { grid-template-columns: 1fr; } }
	fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
	legend { font-weight: 600; font-size: 14px; margin-bottom: 6px; padding: 0; }
	.pick { display: grid; gap: 8px; }
	.opt { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); cursor: pointer; }
	.opt.on { border-color: var(--blue); box-shadow: inset 0 0 0 1px var(--blue); }
	.opt input { margin-top: 8px; flex: none; }
	.opt > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
	.aw { display: flex; gap: 10px; align-items: flex-start; }
	.aw .grow { min-width: 0; }
</style>
