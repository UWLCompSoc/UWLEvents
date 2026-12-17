<script lang="ts">
	// Door check-in. Works with patchy Wi-Fi: scans made offline are kept on this device
	// and sent, with the time they were scanned, as soon as the connection is back.
	import { onDestroy, onMount, untrack } from 'svelte';
	import * as api from '$lib/api';
	import { fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import type { UwlEvent } from '$lib/types';
	import Scanner from '$lib/components/Scanner.svelte';

	// preview: Studio's "View as" check-in preview. Read-only: no scanning, checking in or syncing.
	let { e, preview = false }: { e: UwlEvent; preview?: boolean } = $props();

	type Result = { ok: boolean; title: string; detail: string; at: number; offline?: boolean };
	type Queued = { token: string; at: string };

	const id = untrack(() => e.id);
	const QKEY = `uwl-checkin-queue-${id}`;
	const RKEY = `uwl-roster-${id}`;

	let roster = $state<api.RosterRow[]>(JSON.parse(localStorage.getItem(RKEY) ?? '[]'));
	let queue = $state<Queued[]>(JSON.parse(localStorage.getItem(QKEY) ?? '[]'));
	let results = $state<Result[]>([]);
	let code = $state('');
	let find = $state('');
	let online = $state(navigator.onLine);
	let syncing = false;

	const saveQueue = () => localStorage.setItem(QKEY, JSON.stringify(queue));
	const inCount = $derived(roster.filter((r) => r.checked_in_at).length);
	const matches = $derived.by(() => {
		const w = find.trim().toLowerCase();
		if (w.length < 2) return [];
		return roster.filter((r) => `${r.full_name} ${r.ticket_code}`.toLowerCase().includes(w)).slice(0, 8);
	});

	async function loadRoster() {
		try {
			roster = await api.checkinRoster(id);
			localStorage.setItem(RKEY, JSON.stringify(roster));
		} catch { /* keep the cached roster when offline */ }
	}

	const codeOf = (token: string) => {
		const c = token.toUpperCase().replace(/\s/g, '').split('.')[0];
		if (/^(UWL|EVT)-/.test(c)) return c;
		return roster.find((row) => row.ticket_code.endsWith(`-${c}`))?.ticket_code ?? `EVT-${c}`;
	};

	function push(r: Omit<Result, 'at'>) {
		results = [{ ...r, at: Date.now() }, ...results].slice(0, 12);
	}

	function markLocal(c: string, at: string) {
		const row = roster.find((x) => x.ticket_code === c);
		if (row && !row.checked_in_at) row.checked_in_at = at;
	}

	async function handle(token: string): Promise<boolean> {
		token = token.trim();
		if (!token || preview) return false;
		const at = new Date().toISOString();
		if (!navigator.onLine) return queueIt(token, at);
		try {
			const r = await api.checkIn(id, token, at);
			if (r.ok || r.already) {
				markLocal(codeOf(token), at);
				push({ ok: r.ok, title: r.already ? `${r.name}: already checked in` : `Welcome, ${r.name}`, detail: r.message || r.university || '' });
				return true;
			} else {
				push({ ok: false, title: 'Not checked in', detail: r.message });
				return false;
			}
		} catch (x) {
			const m = errText(x);
			if (/connection/i.test(m)) return queueIt(token, at);
			push({ ok: false, title: 'Not checked in', detail: m });
			return false;
		}
	}

	function queueIt(token: string, at: string): boolean {
		const c = codeOf(token);
		const row = roster.find((x) => x.ticket_code === c);
		queue = [...queue, { token, at }];
		saveQueue();
		markLocal(c, at);
		push({
			ok: !!row,
			offline: true,
			title: row ? `Saved offline: ${row.full_name}` : 'Saved offline: ticket not on the downloaded list',
			detail: row ? 'It will sync when you’re back online.' : 'Check their ticket by eye. It will be verified when you’re back online.'
		});
		return !!row;
	}

	async function sync() {
		if (preview || syncing || !queue.length || !navigator.onLine) return;
		syncing = true;
		let sent = 0;
		while (queue.length) {
			const item = queue[0];
			try {
				const r = await api.checkIn(id, item.token, item.at);
				if (!r.ok) push({ ok: false, title: 'An offline scan was rejected', detail: r.message });
			} catch (x) {
				if (/connection/i.test(errText(x))) break;
			}
			queue = queue.slice(1);
			saveQueue();
			sent++;
		}
		syncing = false;
		if (sent) {
			push({ ok: true, title: `Synced ${sent} offline ${sent === 1 ? 'scan' : 'scans'}`, detail: '' });
			loadRoster();
		}
	}

	function submitCode(ev: SubmitEvent) {
		ev.preventDefault();
		handle(code);
		code = '';
	}

	const goOnline = () => { online = true; sync(); };
	const goOffline = () => (online = false);
	let timer: ReturnType<typeof setInterval>;

	onMount(() => {
		loadRoster().then(sync);
		addEventListener('online', goOnline);
		addEventListener('offline', goOffline);
		timer = setInterval(() => { if (navigator.onLine) { sync(); loadRoster(); } }, 30000);
	});
	onDestroy(() => {
		removeEventListener('online', goOnline);
		removeEventListener('offline', goOffline);
		clearInterval(timer);
	});
</script>

<div class="dash">
	<div class="c7 stack">
		<div class="card stack">
			<div class="row">
				<h2 class="h3 grow">Scan tickets</h2>
				<span class="tag {online ? 'ok' : 'warn'}">{online ? 'Online' : 'Offline'}</span>
			</div>
			{#if preview}<p class="notice">The camera scanner is off in preview. Volunteers scan tickets here, or type a code below.</p>{:else}<Scanner onscan={handle} />{/if}
			<form class="row" onsubmit={submitCode}>
				<label for="code" class="sr">Ticket code</label>
				<input id="code" class="grow mono" placeholder="Type a ticket code, e.g. EVT-7K2M9QXA" autocomplete="off" autocapitalize="characters" bind:value={code} />
				<button class="btn" type="submit">Check in</button>
			</form>
			{#if queue.length}<p class="notice warn">{queue.length} {queue.length === 1 ? 'scan is' : 'scans are'} saved on this device and will sync when you’re back online.</p>{/if}
		</div>

		{#if results.length}
			<div class="results" aria-live="assertive">
				{#each results as r, n (r.at)}
					<div class="res" class:ok={r.ok} class:bad={!r.ok} class:old={n > 0}>
						<b>{r.title}</b>
						{#if r.detail}<span>{r.detail}</span>{/if}
						<small>{fTime(r.at)}</small>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<div class="c5 stack">
		<div class="card">
			<div class="kpi"><span>Checked in</span><b>{inCount} <small class="muted">of {roster.length}</small></b></div>
			<div class="bar"><i style="width:{roster.length ? (inCount / roster.length) * 100 : 0}%"></i></div>
		</div>
		<div class="card stack">
			<h2 class="h4">Find a guest</h2>
			<input type="search" placeholder="Name or ticket code" aria-label="Find a guest" bind:value={find} />
			{#if matches.length}
				<ul class="list">
					{#each matches as m (m.ticket_code)}
						<li class="row">
							<span class="grow"><b>{m.full_name}</b><small class="mono">{m.ticket_code}</small></span>
							{#if m.checked_in_at}<span class="tag ok">In {fTime(m.checked_in_at)}</span>
							{:else}<button class="btn xs pri" type="button" data-write onclick={() => handle(m.ticket_code)}>Check in</button>{/if}
						</li>
					{/each}
				</ul>
			{:else if find.trim().length >= 2}
				<p class="small muted">No confirmed guest matches. They may be on the waitlist or not registered.</p>
			{/if}
			<p class="hint">The guest list is saved on this device, so search works offline too.</p>
		</div>
	</div>
</div>

<style>
	.results { display: flex; flex-direction: column; gap: 8px; }
	.res { padding: 14px 18px; border-radius: var(--r-lg); display: flex; flex-direction: column; border: 1px solid var(--line); }
	.res.ok { background: var(--okl); color: var(--ok); border-color: transparent; }
	.res.bad { background: var(--badl); color: var(--bad); border-color: transparent; }
	.res span { color: var(--ink); }
	.res small { opacity: 0.7; }
	.res.old { opacity: 0.6; padding: 8px 14px; }
	.res:not(.old) b { font-size: 20px; font-stretch: 88%; }
	.list li span { display: flex; flex-direction: column; }
	.list small { color: var(--mute); }
	.kpi small { font-size: 16px; letter-spacing: 0; }
	.kpi { margin-bottom: 10px; }
</style>
