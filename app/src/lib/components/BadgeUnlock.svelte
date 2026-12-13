<script lang="ts">
	// Two jobs, one card:
	// 1. Celebrates badges earned since the person last looked. One at a time, queued, then marked seen.
	//    Non-modal: it never takes focus. Dismiss by click, Escape or the close button.
	// 2. Replays a badge someone clicked (viewBadge). View-only: no writes, no seen flag, no queue.
	//    Takes focus; closes on Escape, a click outside or the close button, and focus returns to the badge.
	// A new unlock that is already showing finishes first; a replay waits for it.
	import { onMount, tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { mine, refreshMine, resetMine, badge, viewer, FAMILY_COLOUR, type BadgeDef, type BadgeView } from '$lib/achievements.svelte';
	import { fDate } from '$lib/format';
	import Badge from './Badge.svelte';

	const COLOURS = ['#0055A3', '#73A8C8', '#652E43', '#00264D', '#C4CDD5'];
	// 14 pieces spread round the badge; fixed so every unlock looks the same.
	const BITS = Array.from({ length: 14 }, (_, i) => {
		const a = (i / 14) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1);
		const d = 46 + (i % 3) * 14;
		return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d), r: (i * 47) % 360, c: COLOURS[i % COLOURS.length], round: i % 3 === 0 };
	});
	const longDate = (ts: string) => fDate(ts, { day: 'numeric', month: 'long', year: 'numeric' });

	let queue = $state<BadgeDef[]>([]);
	let open = $state(false);
	let announce = $state('');
	let userId: string | null = null;
	let lastFetch = 0;
	const handled = new Set<string>();

	let pending = $state<BadgeView | null>(null);
	let replay = $state<BadgeView | null>(null);
	let play = $state(0);
	let replayEl = $state<HTMLElement | null>(null);
	let seenN = 0;

	const current = $derived(queue[0]);
	const onLive = $derived(page.url.pathname.startsWith('/live'));
	const rdef = $derived(replay ? badge(replay.key) : undefined);

	function refresh(force = false) {
		if (!auth.user) return;
		if (!force && Date.now() - lastFetch < 20_000) return;
		lastFetch = Date.now();
		void refreshMine();
	}

	// New person signed in, or signed out: start again.
	$effect(() => {
		const id = auth.user?.id ?? null;
		if (id === userId) return;
		userId = id;
		handled.clear();
		queue = [];
		open = false;
		resetMine();
		if (id) refresh(true);
	});

	// Queue anything earned but not yet seen.
	$effect(() => {
		const fresh = mine.list.filter((a) => !a.seen && !handled.has(a.badge_key));
		if (!fresh.length) return;
		const add: BadgeDef[] = [];
		for (const a of fresh) {
			handled.add(a.badge_key);
			const def = badge(a.badge_key);
			if (def) add.push(def);
		}
		queue = [...queue, ...add];
	});

	// Show the next new unlock (not on the big live screen, not while a replay is up).
	$effect(() => {
		if (!current || onLive || open || replay || pending) return;
		const def = current;
		const t = setTimeout(() => {
			open = true;
			announce = `New badge unlocked: ${def.name}. ${def.rule}`;
			for (const a of mine.list) if (a.badge_key === def.key) a.seen = true;
			api.markAchievementsSeen([def.key]).catch(() => {});
		}, 400);
		return () => clearTimeout(t);
	});

	function dismiss() {
		if (!open) return;
		open = false;
		queue = queue.slice(1);
	}

	// A badge was clicked: wait for any new unlock on screen, then replay.
	$effect(() => {
		const n = viewer.n;
		const req = viewer.req;
		if (n === seenN || !req) return;
		seenN = n;
		if (onLive) return;
		pending = req;
	});
	$effect(() => {
		if (!pending || open) return;
		const v = pending;
		pending = null;
		replay = v;
		play++;
		const def = badge(v.key);
		if (def) announce = v.locked ? `${def.name}, locked. How to earn it: ${def.rule}` : `${def.name} badge.${v.earnedAt ? ` Earned ${longDate(v.earnedAt)}.` : ''}`;
		void tick().then(() => replayEl?.focus());
	});

	function closeReplay(restore = true) {
		if (!replay) return;
		const t = replay.trigger;
		replay = null;
		if (restore && t?.isConnected) t.focus();
	}

	function onKey(ev: KeyboardEvent) {
		if (ev.key !== 'Escape') return;
		if (replay) closeReplay();
		else if (open) dismiss();
	}
	function onPointer(ev: PointerEvent) {
		if (!replay || !replayEl || replayEl.contains(ev.target as Node)) return;
		// The browser moves focus after pointerdown, so return focus to the badge once the click
		// has settled, unless the click landed on something that takes focus itself.
		const t = replay.trigger;
		closeReplay(false);
		setTimeout(() => {
			const a = document.activeElement;
			if (t?.isConnected && (!a || a === document.body)) t.focus();
		}, 0);
	}

	afterNavigate(() => {
		closeReplay(false);
		refresh();
	});
	onMount(() => {
		const onFocus = () => refresh();
		window.addEventListener('focus', onFocus);
		return () => window.removeEventListener('focus', onFocus);
	});
</script>

<svelte:window onkeydown={onKey} />
<svelte:document onpointerdown={onPointer} />

<div class="sr" role="status" aria-live="polite">{announce}</div>

{#snippet art(key: string, still: boolean, locked = false)}
	<div class="art" class:still aria-hidden="true">
		{#if !still}
			<span class="ring"></span>
			{#each BITS as b, i (i)}<i class="bit" class:round={b.round} style="--x:{b.x}px;--y:{b.y}px;--r:{b.r}deg;background:{b.c}"></i>{/each}
		{/if}
		<span class="pop"><Badge {key} size={72} {locked} decorative /></span>
	</div>
{/snippet}

{#if replay && rdef}
	<div class="unlock replay" role="dialog" aria-labelledby="bu-name" tabindex="-1" bind:this={replayEl} style="--glow:{FAMILY_COLOUR[rdef.family]}">
		{#key play}{@render art(rdef.key, replay.locked, replay.locked)}{/key}
		<div class="txt">
			<p class="kicker">{replay.locked ? 'Locked badge' : 'Badge earned'}</p>
			<p class="name" id="bu-name">{rdef.name}</p>
			{#if replay.locked}
				<p class="how">How to earn it</p>
				<p class="rule">{rdef.rule}</p>
			{:else}
				<p class="rule">{rdef.rule}</p>
				{#if replay.earnedAt}
					<p class="meta">
						Earned {longDate(replay.earnedAt)}{#if replay.eventSlug}{' · '}<a href="/events/{replay.eventSlug}">{replay.eventTitle}</a>{:else if replay.eventTitle}{' · '}{replay.eventTitle}{/if}
					</p>
				{/if}
				{#if replay.note}<p class="note-q"><span class="sr">Organiser’s note: </span>“{replay.note}”</p>{/if}
				{#if replay.own}<button class="btn sm again" type="button" onclick={() => play++}>Play again</button>{/if}
			{/if}
		</div>
		<button class="x" type="button" aria-label="Close" onclick={() => closeReplay()}>
			<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
		</button>
	</div>
{:else if open && current}
	{#key current.key}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="unlock" style="--glow:{FAMILY_COLOUR[current.family]}" onclick={(ev) => { if (!(ev.target as HTMLElement).closest('a')) dismiss(); }}>
			{@render art(current.key, false)}
			<div class="txt">
				<p class="kicker">New badge unlocked</p>
				<p class="name">{current.name}</p>
				<p class="rule">{current.rule}</p>
				<a class="more" href="/profile#badges" onclick={dismiss}>View your badges</a>
			</div>
			<button class="x" type="button" aria-label="Close" onclick={dismiss}>
				<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
			</button>
		</div>
	{/key}
{/if}

<style>
	.unlock {
		position: fixed; left: 50%; bottom: 22px; z-index: 65;
		width: min(400px, calc(100vw - 24px));
		display: flex; gap: 16px; align-items: center;
		padding: 16px 44px 16px 16px;
		background: var(--card); color: var(--ink);
		border: 1px solid var(--line); border-radius: var(--r-lg); box-shadow: var(--pop);
		cursor: pointer;
		animation: card-in 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.unlock.replay { cursor: default; align-items: flex-start; }
	.unlock.replay:focus { outline: none; }
	.unlock.replay:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
	.art { position: relative; flex: none; width: 80px; height: 80px; display: grid; place-items: center; }
	.pop { position: relative; z-index: 1; display: grid; animation: pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.1s both; }
	.art.still .pop { animation: none; }
	.ring {
		position: absolute; inset: 4px; border-radius: 50%;
		box-shadow: 0 0 0 3px var(--glow), 0 0 22px 4px var(--glow);
		opacity: 0; animation: ring 0.9s ease-out 0.25s both;
	}
	.bit {
		position: absolute; left: 50%; top: 50%; width: 7px; height: 4px; margin: -2px 0 0 -3px; border-radius: 1px;
		opacity: 0; animation: burst 0.9s cubic-bezier(0.15, 0.7, 0.3, 1) 0.2s both;
	}
	.bit.round { width: 5px; height: 5px; border-radius: 50%; }
	.txt { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
	.kicker { font-size: 13px; font-weight: 600; color: var(--mute); margin: 0; }
	.name { font-size: 1.2rem; font-weight: 600; font-stretch: 88%; letter-spacing: -0.01em; line-height: 1.2; margin: 0; }
	.rule { font-size: 14px; color: var(--mute); margin: 0; line-height: 1.4; }
	.how { font-size: 14px; font-weight: 600; margin: 4px 0 0; }
	.meta { font-size: 14px; margin: 4px 0 0; line-height: 1.4; }
	.meta a { color: var(--link); font-weight: 600; }
	.note-q { font-size: 14px; margin: 4px 0 0; line-height: 1.4; padding-left: 10px; border-left: 2px solid var(--line2); }
	.again { margin-top: 8px; align-self: flex-start; }
	.more { font-size: 14px; font-weight: 600; color: var(--link); margin-top: 4px; align-self: flex-start; }
	.x {
		position: absolute; top: 8px; right: 8px; width: 32px; height: 32px; display: grid; place-items: center;
		border: 0; border-radius: 8px; background: transparent; color: var(--mute); cursor: pointer;
	}
	.x:hover { background: var(--surf); color: var(--ink); }

	@keyframes card-in { from { opacity: 0; transform: translate(-50%, 16px); } to { opacity: 1; transform: translate(-50%, 0); } }
	@keyframes pop {
		0% { opacity: 0; transform: scale(0.6) rotate(-14deg); }
		60% { opacity: 1; transform: scale(1.1) rotate(4deg); }
		100% { opacity: 1; transform: scale(1) rotate(0); }
	}
	@keyframes ring {
		0% { opacity: 0; transform: scale(0.8); }
		35% { opacity: 0.7; transform: scale(1); }
		100% { opacity: 0; transform: scale(1.35); }
	}
	@keyframes burst {
		0% { opacity: 1; transform: translate(0, 0) rotate(0); }
		70% { opacity: 1; }
		100% { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); }
	}

	@media (prefers-reduced-motion: reduce) {
		.unlock { animation: fade 0.3s ease both; transform: translateX(-50%); }
		.pop { animation: none; }
		.ring, .bit { display: none; }
		@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
	}
</style>
