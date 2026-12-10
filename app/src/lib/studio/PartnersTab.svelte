<script lang="ts">
	// Partners backing this event, by tier. Partners are shared across events, so a logo uploaded once is reused.
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { TIERS, safeUrl } from '$lib/competition';
	import { resizeImage } from '$lib/image';
	import { errText, mediaUrl } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventPartner, Partner, PartnerTier, UwlEvent } from '$lib/types';

	let { e }: { e: UwlEvent } = $props();
	let linked = $state<EventPartner[]>([]);
	let all = $state<Partner[]>([]);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');

	// add form
	let pick = $state('');
	let tier = $state<PartnerTier>('gold');
	let name = $state('');
	let website = $state('');
	let about = $state('');
	let logo = $state<File | null>(null);

	async function load() {
		[linked, all] = await Promise.all([api.eventPartners(e.id), api.allPartners()]);
	}
	onMount(async () => {
		try { await load(); } catch (x) { error = errText(x); } finally { loading = false; }
	});

	const available = $derived(all.filter((p) => !linked.some((l) => l.partner_id === p.id)));
	const canEdit = (p: Partner) => p.created_by === auth.user?.id || auth.roles.some((r) => r.role === 'admin');

	async function add(ev: SubmitEvent) {
		ev.preventDefault();
		busy = true;
		try {
			let id = pick;
			if (pick === 'new') {
				const site = website.trim();
				if (name.trim().length < 2) throw new Error('Enter the partner’s name');
				if (site && !/^https:\/\/\S+$/i.test(site)) throw new Error('Use a full https:// web address');
				let p = await api.savePartner({ name: name.trim(), website: site || null, about: about.trim() }, auth.user!.id);
				if (logo) {
					const path = await api.uploadPartnerLogo(p.id, await resizeImage(logo, 600, 300, false), 'webp');
					p = await api.savePartner({ id: p.id, name: p.name, logo_path: path }, auth.user!.id);
				}
				id = p.id;
			}
			if (!id) throw new Error('Choose a partner');
			await api.setEventPartner(e.id, id, tier, linked.length);
			await load();
			pick = ''; name = ''; website = ''; about = ''; logo = null;
			toast('Partner added');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}

	async function changeTier(l: EventPartner, t: PartnerTier) {
		try { await api.setEventPartner(e.id, l.partner_id, t, l.position); await load(); }
		catch (x) { toast(errText(x), true); }
	}
	async function remove(l: EventPartner) {
		if (!confirm(`Remove ${l.partner.name} from this event? The partner stays available for other events.`)) return;
		try { await api.removeEventPartner(e.id, l.partner_id); await load(); }
		catch (x) { toast(errText(x), true); }
	}
	async function replaceLogo(p: Partner, ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('Use a JPG, PNG or WebP image', true); return; }
		try {
			const path = await api.uploadPartnerLogo(p.id, await resizeImage(file, 600, 300, false), 'webp');
			await api.savePartner({ id: p.id, name: p.name, logo_path: path }, auth.user!.id);
			await load();
			toast('Logo updated');
		} catch (x) { toast(errText(x), true); }
	}
	function chooseLogo(ev: Event) {
		const f = (ev.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (f && !/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Use a JPG, PNG or WebP image', true); logo = null; return; }
		logo = f;
	}
</script>

<div class="stack" style="max-width:900px">
	<div class="card">
		<h2 class="h3">Partners</h2>
		<p class="small muted">Partners appear on the event page and hackathon home, grouped by tier. Link a partner to a challenge in Competition setup, or to a session in Details.</p>
	</div>

	{#if error}<p class="notice bad" role="alert">{error}</p>
	{:else if loading}<p class="loading" role="status"><span class="spinner"></span> Loading partners</p>
	{:else}
		{#if linked.length}
			<ul class="plist">
				{#each linked as l (l.partner_id)}
					<li class="card">
						<div class="logo">{#if mediaUrl(l.partner.logo_path)}<img src={mediaUrl(l.partner.logo_path)} alt="" />{:else}<span>{l.partner.name.slice(0, 1)}</span>{/if}</div>
						<div class="info">
							<b>{l.partner.name}</b>
							{#if safeUrl(l.partner.website)}<a class="note" href={safeUrl(l.partner.website)} target="_blank" rel="noopener noreferrer">{l.partner.website?.replace(/^https:\/\//, '')}</a>{/if}
						</div>
						<div class="acts">
							<select aria-label="Tier for {l.partner.name}" value={l.tier} onchange={(ev) => changeTier(l, ev.currentTarget.value as PartnerTier)}>
								{#each TIERS as t (t.key)}<option value={t.key}>{t.label}</option>{/each}
							</select>
							{#if canEdit(l.partner)}
								<label class="btn xs">Logo<input class="sr" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Replace logo for {l.partner.name}" onchange={(ev) => replaceLogo(l.partner, ev)} /></label>
							{/if}
							<button class="btn xs ghost" type="button" aria-label="Remove {l.partner.name}" onclick={() => remove(l)}>Remove</button>
						</div>
					</li>
				{/each}
			</ul>
		{:else}<p class="empty">No partners on this event yet.</p>{/if}

		<form class="card stack" onsubmit={add}>
			<h3 class="h3">Add a partner</h3>
			<div class="grid g2">
				<div class="field">
					<label for="p-pick">Partner</label>
					<select id="p-pick" bind:value={pick} required>
						<option value="" disabled>Choose…</option>
						{#each available as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
						<option value="new">A new partner…</option>
					</select>
				</div>
				<div class="field">
					<label for="p-tier">Tier</label>
					<select id="p-tier" bind:value={tier}>{#each TIERS as t (t.key)}<option value={t.key}>{t.label}</option>{/each}</select>
				</div>
			</div>
			{#if pick === 'new'}
				<div class="grid g2">
					<div class="field"><label for="p-name">Name</label><input id="p-name" maxlength="80" required bind:value={name} /></div>
					<div class="field"><label for="p-site">Website <span class="hint">Optional</span></label><input id="p-site" type="url" placeholder="https://" maxlength="300" bind:value={website} /></div>
				</div>
				<div class="field"><label for="p-about">About <span class="hint">One or two lines. Optional</span></label><textarea id="p-about" rows="2" maxlength="400" bind:value={about}></textarea></div>
				<div class="field"><label for="p-logo">Logo <span class="hint">JPG, PNG or WebP. Resized on your device</span></label><input id="p-logo" type="file" accept="image/jpeg,image/png,image/webp" onchange={chooseLogo} /></div>
			{/if}
			<div><button class="btn pri" type="submit" disabled={busy || !pick}>{busy ? 'Adding…' : 'Add partner'}</button></div>
		</form>
	{/if}
</div>

<style>
	.plist { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.plist li { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; padding: 14px 18px; }
	.logo { width: 88px; height: 48px; flex: none; display: grid; place-items: center; border: 1px solid var(--line); border-radius: var(--r-sm); background: #fff; overflow: hidden; }
	.logo img { max-width: 80px; max-height: 40px; object-fit: contain; }
	.logo span { font-weight: 600; color: #04223f; font-size: 20px; }
	.info { flex: 1 1 12em; display: grid; gap: 2px; }
	.acts { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
	.acts select { width: auto; }
	.acts label.btn { cursor: pointer; position: relative; }
	.acts label.btn:focus-within { outline: 2px solid var(--blue); outline-offset: 2px; }
</style>
