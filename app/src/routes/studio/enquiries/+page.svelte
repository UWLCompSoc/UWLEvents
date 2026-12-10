<script lang="ts">
	// Enquiries sent from the public /partners page. Admins only.
	import * as api from '$lib/api';
	import { isAdmin } from '$lib/auth.svelte';
	import { fDate, fTime } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { PartnerEnquiry } from '$lib/types';

	const INTEREST: Record<PartnerEnquiry['interest'], string> = {
		sponsor: 'Sponsoring an event', workshop: 'Running a workshop or talk', challenge: 'Setting a challenge',
		hiring: 'Meeting students to hire', other: 'Something else'
	};
	let list = $state<PartnerEnquiry[]>([]);
	let loading = $state(true);
	let error = $state('');
	let show = $state<'open' | 'all'>('open');

	const load = () => api.partnerEnquiries().then((l) => (list = l)).catch((x) => (error = errText(x))).finally(() => (loading = false));
	$effect(() => { if (isAdmin()) load(); else loading = false; });

	const open = $derived(list.filter((x) => !x.handled_at).length);
	const shown = $derived(show === 'open' ? list.filter((x) => !x.handled_at) : list);

	async function mark(x: PartnerEnquiry, handled: boolean) {
		try { await api.markPartnerEnquiry(x.id, handled); await load(); toast(handled ? 'Marked as handled' : 'Moved back to open'); }
		catch (e) { toast(errText(e), true); }
	}
</script>

<svelte:head><title>Partner enquiries · Studio</title></svelte:head>

<div class="stack" style="max-width:900px">
	<div>
		<h1 class="h2">Partner enquiries</h1>
		<p class="muted">Organisations who asked about working with us through the partners page. Reply from your own email.</p>
	</div>
	{#if !isAdmin()}
		<p class="notice">Only admins can see partner enquiries.</p>
	{:else}
		<div class="seg" role="group" aria-label="Show enquiries">
			<button type="button" aria-pressed={show === 'open'} onclick={() => (show = 'open')}>Open ({open})</button>
			<button type="button" aria-pressed={show === 'all'} onclick={() => (show = 'all')}>All ({list.length})</button>
		</div>
		{#if error}<p class="notice bad" role="alert">{error}</p>
		{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading enquiries</p>
		{:else if !shown.length}<p class="empty">{show === 'open' ? 'No open enquiries.' : 'No enquiries yet. Share the partners page to start conversations.'}</p>
		{:else}
			{#each shown as x (x.id)}
				<article class="card enq" class:done={x.handled_at}>
					<div class="row">
						<div class="grow"><h2 class="h3">{x.organisation}</h2><p class="small">{x.name} · <a href="mailto:{x.email}">{x.email}</a></p></div>
						<span class="tag {x.handled_at ? 'grey' : ''}">{INTEREST[x.interest]}</span>
					</div>
					<p class="msg">{x.message}</p>
					<div class="row">
						<span class="note grow">Sent {fDate(x.created_at)} at {fTime(x.created_at)}{x.handled_at ? ` · Handled ${fDate(x.handled_at)}` : ''}</span>
						<a class="btn sm" href="mailto:{x.email}?subject={encodeURIComponent(`Partnering with us: ${x.organisation}`)}">Reply by email</a>
						<button class="btn sm" type="button" onclick={() => mark(x, !x.handled_at)}>{x.handled_at ? 'Reopen' : 'Mark as handled'}</button>
					</div>
				</article>
			{/each}
		{/if}
	{/if}
</div>

<style>
	.enq { display: grid; gap: 12px; }
	.enq.done { opacity: 0.75; }
	.msg { white-space: pre-line; max-width: 70ch; }
</style>
