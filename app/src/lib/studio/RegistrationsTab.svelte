<script lang="ts">
	import * as api from '$lib/api';
	import { REG_STATUS } from '$lib/eventTypes';
	import { ago, download, fDate, fTime, toCsv } from '$lib/format';
	import { errText } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { EventRegistrationRow, RegStatus, UwlEvent } from '$lib/types';
	import Avatar from '$lib/components/Avatar.svelte';
	import { photoUrl, removePersonAvatar } from '$lib/photos';
	import Modal from '$lib/components/Modal.svelte';
	import { parseLumaCsv } from '$lib/lumaCsv';
	import { isUniversityMode } from '$lib/siteConfig';

	let { e, onchange }: { e: UwlEvent; onchange?: () => void } = $props();

	let rows = $state<EventRegistrationRow[]>([]);
	let loading = $state(true);
	let error = $state('');
	let show = $state<'all' | RegStatus>('all');
	let q = $state('');
	let busyId = $state('');
	let importOpen = $state(false);
	let importCsv = $state('');
	let importBusy = $state(false);
	let importError = $state('');
	let importResult = $state<api.GuestImportResult | null>(null);
	const parsedCsv = $derived(parseLumaCsv(importCsv));

	async function removePhoto(r: EventRegistrationRow) {
		if (!confirm(`Remove ${r.full_name || 'this person'}’s profile picture?`)) return;
		busyId = r.id;
		try {
			await removePersonAvatar(r.user_id);
			r.avatar_path = null;
			toast('Profile picture removed');
		} catch (x) { toast(errText(x), true); }
		finally { busyId = ''; }
	}

	async function load() {
		try {
			rows = await api.eventRegistrations(e.id);
		} catch (x) {
			error = errText(x);
		} finally {
			loading = false;
		}
	}
	$effect(() => { load(); });

	const counts = $derived(Object.fromEntries((['approved', 'pending', 'waitlist', 'declined', 'cancelled'] as RegStatus[]).map((s) => [s, rows.filter((r) => r.status === s).length])) as Record<RegStatus, number>);
	const list = $derived.by(() => {
		const w = q.trim().toLowerCase();
		return rows.filter((r) => {
			if (show === 'all' ? r.status === 'cancelled' : r.status !== show) return false;
			if (w && !`${r.full_name} ${r.email} ${r.university} ${r.course} ${r.ticket_code}`.toLowerCase().includes(w)) return false;
			return true;
		});
	});

	async function setStatus(r: EventRegistrationRow, status: RegStatus) {
		if (status === 'approved' && r.status !== 'approved' && counts.approved >= e.capacity &&
			!confirm(`The event is full (${counts.approved} of ${e.capacity}). Confirm ${r.full_name || 'this person'} anyway?`)) return;
		busyId = r.id;
		try {
			await api.setRegistrationStatus(r.id, status);
			await load();
			onchange?.();
			toast(`${r.full_name || 'Guest'}: ${REG_STATUS[status].toLowerCase()}`);
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busyId = '';
		}
	}

	async function confirmAllPending() {
		const pend = rows.filter((r) => r.status === 'pending');
		const room = Math.max(0, e.capacity - counts.approved);
		const take = pend.slice(0, room);
		if (!take.length) { toast('No places left. Increase the capacity first.', true); return; }
		if (!confirm(`Confirm ${take.length} of ${pend.length} requests, in the order they arrived?`)) return;
		for (const r of take) {
			try { await api.setRegistrationStatus(r.id, 'approved'); } catch (x) { toast(errText(x), true); break; }
		}
		await load();
		onchange?.();
		toast(`Confirmed ${take.length}`);
	}

	function exportCsv() {
		const head = ['Name', 'Email', 'University', 'Course', ...(isUniversityMode ? ['University account'] : []), 'Status', 'Ticket', 'Checked in', 'Access or dietary needs', 'Partner sharing', 'Registered'];
		const body = rows.filter((r) => r.status !== 'cancelled').map((r) => [
			r.full_name, r.email, r.university, r.course, ...(isUniversityMode ? [r.is_uwl ? 'Yes' : 'No'] : []), REG_STATUS[r.status], r.ticket_code,
			r.checked_in_at ? `${fDate(r.checked_in_at)} ${fTime(r.checked_in_at)}` : '', r.needs, r.partner_consent ? 'Yes' : 'No',
			`${fDate(r.created_at)} ${fTime(r.created_at)}`
		]);
		download(`${e.slug}-registrations.csv`, toCsv([head, ...body]));
	}

	function openImport() {
		importCsv = '';
		importError = '';
		importResult = null;
		importOpen = true;
	}

	async function readImportFile(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		importCsv = '';
		importResult = null;
		importError = '';
		if (file.size > 1_000_000) { importError = 'The CSV is over 1 MB. Please split it into smaller files.'; return; }
		try {
			importCsv = await file.text();
			importError = '';
			importResult = null;
		} catch {
			importError = 'The CSV file could not be read. Try choosing it again.';
		}
	}

	async function importLumaGuests() {
		if (parsedCsv.error || !parsedCsv.rows.length) return;
		importBusy = true;
		importError = '';
		try {
			const result = await api.importGuests(e.id, parsedCsv.rows);
			importResult = { ...result, skipped: result.skipped + parsedCsv.skipped };
			await load();
			onchange?.();
		} catch (x) {
			importError = errText(x);
		} finally {
			importBusy = false;
		}
	}
</script>

{#if loading}
	<div class="loading"><span class="spinner"></span> Loading registrations</div>
{:else if error}
	<p class="notice bad" role="alert">{error}</p>
{:else}
	<div class="bar2">
		<div class="seg" role="group" aria-label="Show">
			<button type="button" aria-pressed={show === 'all'} onclick={() => (show = 'all')}>All ({rows.length - counts.cancelled})</button>
			<button type="button" aria-pressed={show === 'approved'} onclick={() => (show = 'approved')}>Confirmed ({counts.approved})</button>
			<button type="button" aria-pressed={show === 'pending'} onclick={() => (show = 'pending')}>Requests ({counts.pending})</button>
			<button type="button" aria-pressed={show === 'waitlist'} onclick={() => (show = 'waitlist')}>Waitlist ({counts.waitlist})</button>
			<button type="button" aria-pressed={show === 'declined'} onclick={() => (show = 'declined')}>Declined ({counts.declined})</button>
		</div>
		<input type="search" placeholder="Search name, email or ticket" aria-label="Search registrations" bind:value={q} />
		<span class="grow"></span>
		{#if counts.pending}<button class="btn sm" type="button" onclick={confirmAllPending}>Confirm requests</button>{/if}
		<button class="btn sm" type="button" onclick={openImport}>Import from Luma (CSV)</button>
		<button class="btn sm" type="button" onclick={exportCsv} disabled={!rows.length}>Export CSV</button>
	</div>
	<p class="small muted" style="margin-bottom:12px">{counts.approved} of {e.capacity} places confirmed. The CSV includes personal data: store it securely and delete it after the event.</p>

	{#if !list.length}
		<div class="empty">{rows.length ? 'No one matches.' : 'No registrations yet. Share the event link to get started.'}</div>
	{:else}
		<div class="tablecard">
			<table class="dtable">
				<thead><tr><th class="grow">Person</th><th>Course</th><th>Status</th><th>Needs</th><th>Registered</th><th class="n">Actions</th></tr></thead>
				<tbody>
					{#each list as r (r.id)}
						<tr>
							<td>
								<div class="who">
									<Avatar name={r.full_name || r.email || '?'} size="sm" src={photoUrl('avatars', r.avatar_path)} />
									<span><b>{r.full_name || 'No name yet'}</b>{#if isUniversityMode && r.is_uwl}<span class="tag ok xs">University account</span>{/if}<small>{r.email}</small></span>
								</div>
							</td>
							<td class="small" data-label="Course">{r.course || '—'}<br /><span class="note">{r.is_uwl ? '' : r.university}</span></td>
							<td data-label="Status">
								<span class="tag {r.status === 'approved' ? 'ok' : r.status === 'declined' ? 'bad' : r.status === 'cancelled' ? 'grey' : 'warn'}">{REG_STATUS[r.status]}</span>
								{#if r.checked_in_at}<br /><span class="note">In at {fTime(r.checked_in_at)}</span>{/if}
								{#if r.source === 'luma'}<br /><span class="note">Imported</span>{/if}
							</td>
							<td class="small needs" data-label="Needs">{r.needs || '—'}</td>
							<td class="note nowrap" data-label="Registered">{ago(r.created_at)}</td>
							<td class="n nowrap act">
								{#if r.status !== 'approved' && r.status !== 'cancelled'}<button class="btn xs pri" type="button" disabled={busyId === r.id} onclick={() => setStatus(r, 'approved')}>Confirm</button>{/if}
								{#if r.status === 'pending' || r.status === 'approved'}<button class="btn xs" type="button" disabled={busyId === r.id} onclick={() => setStatus(r, 'waitlist')}>Waitlist</button>{/if}
								{#if r.status !== 'declined' && r.status !== 'cancelled'}<button class="btn xs ghost" type="button" disabled={busyId === r.id} onclick={() => setStatus(r, 'declined')}>Decline</button>{/if}
								{#if r.avatar_path}<button class="btn xs ghost" type="button" disabled={busyId === r.id} onclick={() => removePhoto(r)}>Remove photo</button>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<Modal bind:open={importOpen} title="Import guests from Luma" wide>
	<div class="stack">
		<p class="muted">Choose a Luma guest-list CSV or paste its contents. Guests with verified accounts get a confirmed free ticket. Other email addresses are queued and matched when their owner first signs in and verifies that address.</p>
		<div class="field">
			<label for="luma-file">CSV file</label>
			<input id="luma-file" type="file" accept=".csv,text/csv" onchange={readImportFile} />
		</div>
		<div class="field">
			<label for="luma-csv">Or paste the CSV</label>
			<textarea id="luma-csv" class="mono" rows="9" bind:value={importCsv} placeholder={'name,email\nA Student,student@example.com'}></textarea>
			<p class="hint">The file needs a name (or first_name and last_name) column and an email column. Up to 500 guests per import.</p>
		</div>
		{#if importCsv.trim() && !parsedCsv.error}
			<p class="notice" role="status" aria-live="polite">Found {parsedCsv.rows.length} usable {parsedCsv.rows.length === 1 ? 'guest' : 'guests'}{parsedCsv.skipped ? `; ${parsedCsv.skipped} invalid ${parsedCsv.skipped === 1 ? 'row' : 'rows'} will be skipped` : ''}.</p>
		{/if}
		{#if parsedCsv.error}<p class="notice bad" role="alert">{parsedCsv.error}</p>{/if}
		{#if importError}<p class="notice bad" role="alert">{importError}</p>{/if}
		{#if importResult}
			<p class="notice ok" role="status" aria-live="polite">Import complete: {importResult.added} added, {importResult.matched} queued to match after verified sign-in, {importResult.skipped} skipped.</p>
		{/if}
		<div class="row" style="justify-content:flex-end">
			<button class="btn" type="button" onclick={() => (importOpen = false)}>Close</button>
			{#if !importResult}<button class="btn pri" type="button" disabled={importBusy || !!parsedCsv.error || !parsedCsv.rows.length} onclick={importLumaGuests}>{importBusy ? 'Importing…' : 'Import guests'}</button>{/if}
		</div>
	</div>
</Modal>

<style>
	.bar2 { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
	.bar2 input { max-width: 260px; }
	@media (max-width: 560px) { .bar2 input { max-width: none; } }
	.who { display: flex; gap: 10px; align-items: center; }
	.who span { display: flex; flex-direction: column; line-height: 1.3; align-items: flex-start; }
	.who small { color: var(--mute); }
	.needs { max-width: 220px; }
	.tag.xs { font-size: 11px; padding: 0 6px; margin-top: 2px; }
	td .btn + .btn { margin-left: 4px; }
</style>
