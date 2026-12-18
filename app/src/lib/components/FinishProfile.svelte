<script lang="ts">
	// "Finish your profile": shown after any sign-in until the person has a full name and "what you do".
	// It replaces the page, so there is nothing to dismiss. Signing out is the only other way out.
	import { tick } from 'svelte';
	import { auth, refreshProfile, signOut } from '$lib/auth.svelte';
	import { errText, supabase } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import { HACKATHON } from '$lib/hackathon';
	import { linkProblems, pickLinks, type LinkKey } from '$lib/profileLinks';
	import { PHOTO_TYPES, importGithubAvatar, isGithubAvatar, photoProblem, photoUrl, setMyAvatar } from '$lib/photos';
	import Avatar from '$lib/components/Avatar.svelte';
	import LinkFields from '$lib/components/LinkFields.svelte';

	const meta = (auth.user?.user_metadata ?? {}) as Record<string, unknown>;
	const p = auth.profile!;
	const github = auth.user?.app_metadata?.provider === 'github';
	const ghUser = typeof meta.user_name === 'string' && /^[A-Za-z0-9-]{1,39}$/.test(meta.user_name) ? meta.user_name : '';

	// Prefill whatever the sign-in gave us: GitHub's name, username and photo. Uni-email sign-ins give no name.
	let fullName = $state(p.full_name || (typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : ''));
	let headline = $state(p.headline ?? '');
	const startLinks = pickLinks(p);
	if (!startLinks.github_url && github && ghUser) startLinks.github_url = `https://github.com/${ghUser}`;
	let links = $state(startLinks);
	const ghPhoto = !p.avatar_path && github && isGithubAvatar(meta.avatar_url) ? meta.avatar_url : '';
	let useGhPhoto = $state(!!ghPhoto);
	let file = $state<File | null>(null);
	let filePreview = $state('');
	let problems = $state<Partial<Record<LinkKey, string>>>({});
	let nameErr = $state('');
	let headErr = $state('');
	let busy = $state(false);

	const preview = $derived(filePreview || (useGhPhoto && ghPhoto) || photoUrl('avatars', auth.profile?.avatar_path));

	function pick(ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		input.value = '';
		if (!f) return;
		const problem = photoProblem(f);
		if (problem) { toast(problem, true); return; }
		file = f;
		if (filePreview) URL.revokeObjectURL(filePreview);
		filePreview = URL.createObjectURL(f);
		useGhPhoto = false;
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!auth.user) return;
		nameErr = fullName.trim().length < 2 ? 'Enter your full name' : '';
		headErr = !headline.trim() ? 'Say what you do, for example “Year 2 Computer Science, UWL”' : '';
		problems = linkProblems(links);
		if (nameErr || headErr || Object.keys(problems).length) {
			await tick();
			(document.querySelector('.finish [aria-invalid="true"]') as HTMLElement | null)?.focus();
			return;
		}
		busy = true;
		try {
			const { error } = await supabase.from('profiles').update({ full_name: fullName.trim(), headline: headline.trim(), ...links }).eq('id', auth.user.id);
			if (error) throw error;
			// The photo is optional: if it fails, say so but let them in.
			try {
				if (file) await setMyAvatar(auth.user.id, file);
				else if (useGhPhoto && ghPhoto) await importGithubAvatar(auth.user.id, ghPhoto);
			} catch (x) { toast(`Profile saved, but the photo didn’t upload: ${errText(x)}. You can add it from your profile.`, true); }
			await refreshProfile();
			toast('Welcome. Your profile is ready.');
		} catch (x) { toast(errText(x), true); }
		finally { busy = false; }
	}
</script>

<svelte:head><title>Finish your profile · {HACKATHON.name}</title></svelte:head>

<main id="main" class="finish-page">
	<div class="top"><span class="brand">{HACKATHON.name}</span><button class="linkbtn" type="button" onclick={() => signOut()}>Sign out</button></div>
	<form class="card finish stack" onsubmit={save} novalidate aria-labelledby="fp-h">
		<div>
			<h1 class="h2" id="fp-h">Finish your profile</h1>
			<p class="muted">Your teammates and judges see your name, what you do and your links. They never see your email address.</p>
		</div>

		<div class="photo">
			<Avatar name={fullName || auth.user?.email || '?'} size="lg" src={preview || null} />
			<div class="stack-s">
				<label class="btn sm upload">{preview ? 'Choose a different photo' : 'Add a photo'}<input type="file" accept={PHOTO_TYPES} onchange={pick} /></label>
				{#if ghPhoto && !file}<label class="check small"><input type="checkbox" bind:checked={useGhPhoto} /> Use my GitHub photo</label>{/if}
				<span class="hint">Optional. JPG, PNG or WebP, up to 2 MB.</span>
			</div>
		</div>

		<div class="field">
			<label for="fp-name">Full name</label>
			<input id="fp-name" required maxlength="80" autocomplete="name" bind:value={fullName} aria-invalid={nameErr ? 'true' : undefined} aria-describedby={nameErr ? 'fp-name-err' : undefined} />
			{#if nameErr}<span class="err" id="fp-name-err">{nameErr}</span>{/if}
		</div>
		<div class="field">
			<label for="fp-head">What you do <span class="hint">A few words, like “Year 2 Computer Science, UWL” or “Software engineer at Acme”</span></label>
			<input id="fp-head" required maxlength="80" bind:value={headline} aria-invalid={headErr ? 'true' : undefined} aria-describedby={headErr ? 'fp-head-err' : undefined} />
			{#if headErr}<span class="err" id="fp-head-err">{headErr}</span>{/if}
		</div>
		<LinkFields bind:links idPrefix="fp" {problems} />
		<div><button class="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button></div>
		<p class="hint">You can change all of this later on your profile page.</p>
	</form>
</main>

<style>
	.finish-page { min-height: 100vh; padding: 20px 16px 48px; background: var(--bg); }
	.top { max-width: 640px; margin: 0 auto 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.finish { max-width: 640px; margin: 0 auto; }
	.photo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
	.stack-s { display: grid; gap: 6px; justify-items: start; }
	.brand { font-weight: 600; font-stretch: 88%; font-size: 22px; letter-spacing: -0.02em; }
	.err { color: var(--bad); font-size: 14px; }
</style>
