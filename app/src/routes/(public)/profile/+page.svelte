<script lang="ts">
	import { goto } from '$app/navigation';
	import * as api from '$lib/api';
	import { auth, refreshProfile, roleSummary } from '$lib/auth.svelte';
	import { download } from '$lib/format';
	import { calendarFeedBase, errText, supabase } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { Host, Registration, UwlEvent, PassportEvent } from '$lib/types';
	import Avatar from '$lib/components/Avatar.svelte';
	import { PHOTO_TYPES, clearMyAvatar, photoProblem, photoUrl, setMyAvatar } from '$lib/photos';
	import OpenBadgesList from '$lib/components/OpenBadgesList.svelte';
	import BadgesPanel from '$lib/components/BadgesPanel.svelte';
	import { multiEvent, platformName } from '$lib/siteConfig';

	let full_name = $state('');
	let university = $state('');
	let course = $state('');
	let year = $state('');
	let skills = $state('');
	let networking = $state(false);
	let eventEmailOptIn = $state(false);
	let leaderboardOptIn = $state(false);
	let passportPublicOptIn = $state(false);
	let busy = $state(false);
	let filled = false;

	let attended = $state<(Registration & { event: UwlEvent })[]>([]);
	let follows = $state<string[]>([]);
	let hostList = $state<Host[]>([]);
	let calendarToken = $state('');
	let calendarBusy = $state(false);
	let calendarError = $state('');
	let calendarLoadedFor = '';
	let passport = $state<PassportEvent[]>([]);
	let passportError = $state(false);
	let publicPassportToken = $state<string | null>(null);
	let sharingBusy = $state(false);
	let photoBusy = $state(false);

	async function pickPhoto(ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || !auth.user) return;
		const problem = photoProblem(file);
		if (problem) { toast(problem, true); return; }
		photoBusy = true;
		try {
			await setMyAvatar(auth.user.id, file);
			await refreshProfile();
			toast('Profile picture updated');
		} catch (x) { toast(errText(x), true); }
		finally { photoBusy = false; }
	}
	async function removePhoto() {
		photoBusy = true;
		try {
			await clearMyAvatar();
			await refreshProfile();
			toast('Profile picture removed');
		} catch (x) { toast(errText(x), true); }
		finally { photoBusy = false; }
	}

	$effect(() => {
		if (!auth.ready) return;
		if (!auth.user) { goto('/signin?next=/profile', { replaceState: true }); return; }
		const p = auth.profile;
		if (p && !filled) {
			filled = true;
			full_name = p.full_name;
			university = p.university;
			course = p.course;
			year = p.year_of_study;
			skills = (p.skills ?? []).join(', ');
			networking = p.networking_opt_in;
			eventEmailOptIn = p.event_email_opt_in;
			leaderboardOptIn = p.leaderboard_opt_in;
			passportPublicOptIn = p.passport_public_opt_in;
		}
	});

	$effect(() => {
		const uid = auth.user?.id;
		if (!uid) return;
		api.myRegistrations(uid).then((r) => (attended = r.filter((x) => x.checked_in_at))).catch(() => {});
		api.mySkillsPassport().then((r) => { passport = r; }).catch(() => { passportError = true; });
		api.myPublicPassport().then((token) => { publicPassportToken = token; }).catch(() => {});
		Promise.all([api.myFollows(), api.hosts()]).then(([f, h]) => { follows = f; hostList = h; }).catch(() => {});
	});

	$effect(() => {
		const uid = auth.user?.id;
		if (!auth.ready || !uid || calendarLoadedFor === uid) return;
		calendarLoadedFor = uid;
		api.myCalendarFeedToken()
			.then((token) => (calendarToken = token))
			.catch((e) => { calendarError = errText(e); });
	});

	const ticketFeedUrl = $derived(calendarFeedBase && calendarToken ? `${calendarFeedBase}/feed/user/${calendarToken}.ics` : '');

	const earned = $derived.by(() => {
		const m = new Map<string, number>();
		for (const r of attended) for (const s of r.event.skills ?? []) m.set(s, (m.get(s) ?? 0) + 1);
		return [...m.entries()].sort((a, b) => b[1] - a[1]);
	});

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!auth.user) return;
		busy = true;
		const patch = {
			full_name: full_name.trim(),
			university: auth.profile?.is_uwl ? 'University of West London' : university.trim(),
			course: course.trim(),
			year_of_study: year,
			skills: skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
			networking_opt_in: networking,
			event_email_opt_in: eventEmailOptIn
		};
		const { error } = await supabase.from('profiles').update(patch).eq('id', auth.user.id);
		busy = false;
		if (error) { toast(errText(error), true); return; }
		await refreshProfile();
		toast('Profile saved');
	}

	async function unfollow(id: string) {
		if (!auth.user) return;
		try {
			await api.setFollow(auth.user.id, id, false);
			follows = follows.filter((x) => x !== id);
		} catch (e) { toast(errText(e), true); }
	}

	async function copyCalendarLink() {
		try {
			await navigator.clipboard.writeText(ticketFeedUrl);
			toast('Calendar link copied');
		} catch (e) { toast(errText(e), true); }
	}

	function downloadPassport() {
		if (!auth.profile) return;
		const record = {
			format: 'event-attendance-passport', version: 1, issued_at: new Date().toISOString(),
			person: { name: auth.profile.full_name, university: auth.profile.university, course: auth.profile.course },
			issuer: platformName,
			statement: 'Attendance records are based on event check-ins. This personal export is not a cryptographically signed credential.',
			events: passport.map((x) => ({ title: x.event_title, type: x.event_type, starts_at: x.starts_at, checked_in_at: x.checked_in_at, skills: x.skills ?? [] }))
		};
		download('event-attendance-passport.json', JSON.stringify(record, null, 2), 'application/json');
	}

	async function updateLeaderboardOptIn(event: Event) {
		const enabled = (event.currentTarget as HTMLInputElement).checked;
		try { await api.setLeaderboardOptIn(enabled); leaderboardOptIn = enabled; await refreshProfile(); }
		catch (e) { leaderboardOptIn = !enabled; toast(errText(e), true); }
	}

	async function updatePublicPassport(event: Event) {
		const enabled = (event.currentTarget as HTMLInputElement).checked;
		sharingBusy = true;
		try {
			if (enabled) {
				publicPassportToken = await api.setPublicPassport(true);
				passportPublicOptIn = true;
				toast('Your public passport link is ready');
			} else {
				await api.setPublicPassport(false);
				publicPassportToken = null;
				passportPublicOptIn = false;
				toast('Your public passport link has been disabled');
			}
			await refreshProfile();
		} catch (e) { passportPublicOptIn = !enabled; toast(errText(e), true); }
		finally { sharingBusy = false; }
	}

	async function copyPublicPassport() {
		if (!publicPassportToken) return;
		const url = `${location.origin}/passport/${publicPassportToken}`;
		try { await navigator.clipboard.writeText(url); toast('Public passport link copied'); }
		catch (e) { toast(errText(e), true); }
	}

	function sharePassportOnLinkedIn() {
		if (!publicPassportToken) return;
		const url = `${location.origin}/passport/${publicPassportToken}`;
		window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
	}

	async function resetCalendarLink() {
		if (!confirm('Reset your calendar link? Anyone using the old link will lose access.')) return;
		calendarBusy = true;
		calendarError = '';
		try {
			calendarToken = await api.resetCalendarFeedToken();
			toast('Calendar link reset');
		} catch (e) { calendarError = errText(e); }
		finally { calendarBusy = false; }
	}
</script>

<svelte:head><title>Profile · {platformName}</title></svelte:head>

<div class="wrap band">
	{#if !auth.profile}
		<div class="loading"><span class="spinner"></span> Loading your profile</div>
	{:else}
		<div class="me">
			<div class="photo">
				<Avatar name={full_name || auth.profile.email || '?'} size="xl" src={photoUrl('avatars', auth.profile.avatar_path)} />
				<div class="photoacts">
					<label class="btn sm upload" class:disabled={photoBusy}>{photoBusy ? 'Saving…' : auth.profile.avatar_path ? 'Change photo' : 'Add a photo'}<input type="file" accept={PHOTO_TYPES} disabled={photoBusy} onchange={pickPhoto} /></label>
					{#if auth.profile.avatar_path}<button class="btn sm ghost" type="button" disabled={photoBusy} onclick={removePhoto}>Remove</button>{/if}
				</div>
			</div>
			<div>
				<h1 class="h2">{auth.profile.full_name || 'Your profile'}</h1>
				<p class="muted">{auth.profile.email}
					{#if auth.profile.is_uwl}<span class="tag ok">UWL verified</span>{/if}
					{#if roleSummary()}<span class="tag">{roleSummary()}</span>{/if}
				</p>
			</div>
		</div>

		<BadgesPanel />

		<div class="dash">
			<form class="card c7 stack" onsubmit={save}>
				<h2 class="h3">Your details</h2>
				<div class="field"><label for="n">Full name</label><input id="n" required maxlength="80" bind:value={full_name} autocomplete="name" /></div>
				{#if !auth.profile.is_uwl}
					<div class="field"><label for="u">University or organisation</label><input id="u" maxlength="120" bind:value={university} /></div>
				{/if}
				<div class="g2 grid">
					<div class="field"><label for="c">Course</label><input id="c" maxlength="120" bind:value={course} placeholder="BSc Computer Science" /></div>
					<div class="field">
						<label for="y">Year</label>
						<select id="y" bind:value={year}>
							<option value="">Not set</option>
							{#each ['Foundation', 'Year 1', 'Year 2', 'Year 3', 'Placement', 'Masters', 'PhD', 'Staff', 'Alumni', 'Other'] as y}<option>{y}</option>{/each}
						</select>
					</div>
				</div>
				<div class="field"><label for="s">Skills <span class="hint">Separate with commas</span></label><input id="s" bind:value={skills} placeholder="Python, UX research, public speaking" /></div>
				<label class="check"><input type="checkbox" bind:checked={networking} /> Show me in attendee directories at events I go to</label>
				<label class="check"><input type="checkbox" bind:checked={eventEmailOptIn} /> Email me optional event announcements</label>
				<p class="hint">Registration status emails are sent separately. You can change this announcement preference here at any time.</p>
				<label class="check"><input type="checkbox" checked={leaderboardOptIn} onchange={updateLeaderboardOptIn} /> Include me on the public season leaderboard</label>
				<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
			</form>

			<div class="c5 stack">
				<div class="card stack">
					<h2 class="h3">Calendar subscriptions</h2>
					<p class="muted small">Subscribe to events where you have a confirmed ticket. Your calendar app will refresh the feed periodically.</p>
					{#if calendarError}<p class="notice bad" role="alert">{calendarError}</p>{/if}
					{#if !calendarFeedBase}
						<p class="notice">Calendar feeds will be available when the {platformName} calendar Worker is deployed and configured.</p>
					{:else if calendarToken}
						<div class="field"><label for="ticket-feed">Your private calendar link</label><input id="ticket-feed" readonly value={ticketFeedUrl} onfocus={(event) => event.currentTarget.select()} /></div>
						<p class="hint">Anyone with this link can see the events you have confirmed tickets for. Keep it private. Resetting it disables the old link.</p>
						<div class="row"><button class="btn sm" type="button" onclick={copyCalendarLink}>Copy link</button><button class="btn sm ghost" type="button" disabled={calendarBusy} onclick={resetCalendarLink}>{calendarBusy ? 'Resetting…' : 'Reset link'}</button><a class="btn sm ghost" href="webcal:{ticketFeedUrl.replace(/^https?:/, '')}">Subscribe</a></div>
					{:else if calendarError}
						<p class="muted small">Your private calendar link could not be prepared. Reload Profile to try again.</p>
					{:else}
						<div class="loading"><span class="spinner"></span> Preparing your private link</div>
					{/if}
				</div>
				<div class="card">
					<h2 class="h3">Skills record</h2>
					<p class="muted small">Built from the events you’ve checked in to.</p>
					<div class="kpis">
						<div class="kpi"><span>Events attended</span><b>{attended.length}</b></div>
						<div class="kpi"><span>Skills practised</span><b>{earned.length}</b></div>
					</div>
					{#if earned.length}
						<div class="tags">{#each earned as [s, n]}<span class="tag">{s}{n > 1 ? ` ×${n}` : ''}</span>{/each}</div>
					{:else}
						<p class="small muted">Go to an event and get checked in to start your record.</p>
					{/if}
					{#if passportError}<p class="hint">The latest attendance record could not be loaded.</p>{/if}
					<button class="btn sm" type="button" disabled={!passport.length} onclick={downloadPassport}>Download attendance passport</button>
					<p class="hint">The JSON export records check-ins and event skills. Open Badges are available below.</p>
					<div class="share-controls">
						<label class="check"><input type="checkbox" checked={passportPublicOptIn} disabled={sharingBusy || !passport.length} onchange={updatePublicPassport} /> Create a public passport link</label>
						<p class="hint">Anyone with the link can see your name, university, course, attended events and skills. Turn it off any time.</p>
						{#if publicPassportToken}<div class="row"><button class="btn xs" type="button" onclick={copyPublicPassport}>Copy link</button><a class="btn xs ghost" href="/passport/{publicPassportToken}" target="_blank" rel="noopener">Preview</a><button class="btn xs ghost" type="button" onclick={sharePassportOnLinkedIn}>Share on LinkedIn</button></div>{/if}
					</div>
				</div>
				<OpenBadgesList events={passport} />
				{#if multiEvent}
				<div class="card">
					<h2 class="h3">Following</h2>
					{#if follows.length}
						<ul class="list">
							{#each follows as id}
								<li class="row"><span class="grow">{hostList.find((h) => h.id === id)?.name ?? '…'}</span><button class="btn xs ghost" type="button" onclick={() => unfollow(id)}>Unfollow</button></li>
							{/each}
						</ul>
					{:else}
						<p class="small muted">Follow schools and societies from <a href="/explore">Explore</a> to filter their events.</p>
					{/if}
				</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.me { display: flex; gap: 18px; align-items: center; margin-bottom: 28px; flex-wrap: wrap; }
	.photo { display: grid; justify-items: center; gap: 8px; }
	.photoacts { display: flex; gap: 6px; }
	.me p { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 6px; }
	.kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 16px 0; }
	.card h2 { margin-bottom: 6px; }
	.share-controls { margin-top:14px; padding-top:14px; border-top:1px solid var(--line); }
</style>
