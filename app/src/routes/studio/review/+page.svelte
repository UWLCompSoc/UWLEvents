<script lang="ts">
	import * as api from '$lib/api';
	import { isAdmin } from '$lib/auth.svelte';
	import { fWhen, ago } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { UwlEvent } from '$lib/types';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import Modal from '$lib/components/Modal.svelte';

	let list = $state<UwlEvent[]>([]);
	let loading = $state(true);
	let error = $state('');
	let asking = $state<UwlEvent | null>(null);
	let askOpen = $state(false);
	let note = $state('');

	const load = () => api.pendingReview().then((l) => (list = l)).catch((x) => (error = errText(x))).finally(() => (loading = false));
	$effect(() => { if (isAdmin()) load(); else loading = false; });

	async function approve(e: UwlEvent) {
		try {
			await api.updateEvent(e.id, { status: 'published', review_note: null });
			list = list.filter((x) => x.id !== e.id);
			toast(`Published “${e.title}”`);
		} catch (x) { toast(errText(x), true); }
	}

	function ask(e: UwlEvent) {
		asking = e;
		note = '';
		askOpen = true;
	}

	async function sendBack(ev: SubmitEvent) {
		ev.preventDefault();
		if (!asking) return;
		try {
			await api.updateEvent(asking.id, { status: 'draft', review_note: note.trim() });
			list = list.filter((x) => x.id !== asking!.id);
			askOpen = false;
			toast('Sent back with your notes');
		} catch (x) { toast(errText(x), true); }
	}
</script>

<div class="page-h">
	<h1 class="h2">Approvals</h1>
	<p>Events from student organisers wait here until an admin publishes them.</p>
</div>

{#if !isAdmin()}
	<p class="notice">Only admins can approve events.</p>
{:else if loading}
	<div class="loading"><span class="spinner"></span> Loading</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else if !list.length}
	<div class="empty">Nothing waiting. You’re all caught up.</div>
{:else}
	<div class="stack">
		{#each list as e (e.id)}
			<article class="card item">
				<div class="grow">
					<div class="row tags"><TypeTag type={e.type} /><span class="note">Submitted {ago(e.updated_at)}</span></div>
					<h2 class="h3">{e.title}</h2>
					<p class="muted small">{fWhen(e.starts_at, e.ends_at)} · {e.mode === 'online' ? 'Online' : e.venue} · {e.host?.name} · {e.capacity} places</p>
					{#if e.summary}<p>{e.summary}</p>{/if}
				</div>
				<div class="acts">
					<a class="btn sm" href="/events/{e.slug}" target="_blank" rel="noopener">Preview ↗</a>
					<button class="btn sm" type="button" onclick={() => ask(e)}>Ask for changes</button>
					<button class="btn sm pri" type="button" onclick={() => approve(e)}>Approve and publish</button>
				</div>
			</article>
		{/each}
	</div>
{/if}

<Modal bind:open={askOpen} title="Ask for changes">
	<form class="stack" onsubmit={sendBack}>
		<p class="muted">The event goes back to the organiser as a draft, with your note at the top of its settings.</p>
		<div class="field"><label for="rn">What needs to change</label><textarea id="rn" rows="4" maxlength="1000" required bind:value={note}></textarea></div>
		<div class="row" style="justify-content:flex-end">
			<button class="btn" type="button" onclick={() => (askOpen = false)}>Cancel</button>
			<button class="btn pri" type="submit" disabled={!note.trim()}>Send back</button>
		</div>
	</form>
</Modal>

<style>
	.item { display: flex; gap: 20px; align-items: flex-start; }
	.item h2 { margin: 8px 0 4px; }
	.tags { gap: 8px; }
	.acts { display: flex; flex-direction: column; gap: 8px; flex: none; }
	@media (max-width: 700px) { .item { flex-direction: column; } .acts { flex-direction: row; flex-wrap: wrap; } }
</style>
