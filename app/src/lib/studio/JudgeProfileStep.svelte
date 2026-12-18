<script lang="ts">
	// The first time a judge opens Judging: a short profile for the site's "Meet the judges".
	// Name, title and organisation are needed; bio, photo and links are optional; "Show me" is on by default.
	import { tick } from 'svelte';
	import { auth, refreshProfile } from '$lib/auth.svelte';
	import { errText, supabase } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { linkProblems, pickLinks, type LinkKey } from '$lib/profileLinks';
	import { PHOTO_TYPES, photoProblem, photoUrl, setMyAvatar } from '$lib/photos';
	import Avatar from '$lib/components/Avatar.svelte';
	import LinkFields from '$lib/components/LinkFields.svelte';

	const p = auth.profile!;
	let fullName = $state(p.full_name ?? '');
	let jobTitle = $state(p.job_title ?? '');
	let organisation = $state(p.organisation ?? '');
	let bio = $state(p.bio ?? '');
	let show = $state(p.show_as_judge ?? true);
	let links = $state(pickLinks(p));
	let problems = $state<Partial<Record<LinkKey, string>>>({});
	let errs = $state<{ name?: string; title?: string; org?: string }>({});
	let busy = $state(false);
	let photoBusy = $state(false);

	async function pick(ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		input.value = '';
		if (!f || !auth.user) return;
		const problem = photoProblem(f);
		if (problem) { toast(problem, true); return; }
		photoBusy = true;
		try { await setMyAvatar(auth.user.id, f); await refreshProfile(); }
		catch (x) { toast(errText(x), true); }
		finally { photoBusy = false; }
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!auth.user) return;
		errs = {
			name: fullName.trim().length < 2 ? 'Enter your full name' : undefined,
			title: !jobTitle.trim() ? 'Enter your role or title' : undefined,
			org: !organisation.trim() ? 'Enter your organisation' : undefined
		};
		problems = linkProblems(links);
		if (errs.name || errs.title || errs.org || Object.keys(problems).length) {
			await tick();
			(document.querySelector('.jstep [aria-invalid="true"]') as HTMLElement | null)?.focus();
			return;
		}
		busy = true;
		try {
			const { error } = await supabase.from('profiles').update({
				full_name: fullName.trim(), job_title: jobTitle.trim(), organisation: organisation.trim(), bio: bio.trim(),
				show_as_judge: show, ...links,
				// "What you do" for judges is their title at their organisation, unless they already wrote one.
				...(p.headline?.trim() ? {} : { headline: `${jobTitle.trim()}, ${organisation.trim()}`.slice(0, 80) })
			}).eq('id', auth.user.id);
			if (error) throw error;
			await refreshProfile();
			toast(show ? 'Thanks. You’ll appear on the judges list.' : 'Thanks. You won’t be shown on the site.');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

<form class="card jstep stack" onsubmit={save} novalidate aria-labelledby="js-h">
	<div>
		<h1 class="h2" id="js-h">Before you judge</h1>
		<p class="muted">Tell participants who you are. With your permission, {HACKATHON.name} shows judges on its home page: photo, name, title, organisation and links. Never your email address.</p>
	</div>
	<div class="photo">
		<Avatar name={fullName || '?'} size="lg" src={photoUrl('avatars', auth.profile?.avatar_path)} />
		<div class="stack-s">
			<label class="btn sm upload" class:disabled={photoBusy}>{photoBusy ? 'Saving…' : auth.profile?.avatar_path ? 'Change photo' : 'Add a photo'}<input type="file" accept={PHOTO_TYPES} disabled={photoBusy} onchange={pick} /></label>
			<span class="hint">Optional. JPG, PNG or WebP, up to 2 MB.</span>
		</div>
	</div>
	<div class="field">
		<label for="js-name">Full name</label>
		<input id="js-name" maxlength="80" autocomplete="name" bind:value={fullName} aria-invalid={errs.name ? 'true' : undefined} aria-describedby={errs.name ? 'js-name-err' : undefined} />
		{#if errs.name}<span class="err" id="js-name-err">{errs.name}</span>{/if}
	</div>
	<div class="g2 grid">
		<div class="field">
			<label for="js-title">Role or title</label>
			<input id="js-title" maxlength="80" placeholder="Senior engineer" bind:value={jobTitle} aria-invalid={errs.title ? 'true' : undefined} aria-describedby={errs.title ? 'js-title-err' : undefined} />
			{#if errs.title}<span class="err" id="js-title-err">{errs.title}</span>{/if}
		</div>
		<div class="field">
			<label for="js-org">Organisation</label>
			<input id="js-org" maxlength="100" placeholder="Acme" bind:value={organisation} aria-invalid={errs.org ? 'true' : undefined} aria-describedby={errs.org ? 'js-org-err' : undefined} />
			{#if errs.org}<span class="err" id="js-org-err">{errs.org}</span>{/if}
		</div>
	</div>
	<div class="field">
		<label for="js-bio">Short bio <span class="hint">Optional, up to 200 characters ({200 - bio.length} left)</span></label>
		<textarea id="js-bio" rows="3" maxlength="200" bind:value={bio}></textarea>
	</div>
	<LinkFields bind:links idPrefix="js" {problems} />
	<label class="check"><input type="checkbox" bind:checked={show} /> Show me as a judge on the {HACKATHON.name} site</label>
	<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and start judging'}</button></div>
	<p class="hint">You can change this later on your profile page.</p>
</form>

<style>
	.jstep { max-width: 720px; }
	.photo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
	.stack-s { display: grid; gap: 6px; justify-items: start; }
	.err { color: var(--bad); font-size: 14px; }
</style>
