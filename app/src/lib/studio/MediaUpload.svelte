<script lang="ts">
	// Banner and logo upload. Images are resized in the browser to WebP before upload,
	// which keeps the free 1 GB of Supabase Storage going a long way.
	import * as api from '$lib/api';
	import { errText, mediaUrl } from '$lib/supabase';
	import { toast } from '$lib/toast.svelte';
	import type { UwlEvent } from '$lib/types';
	import Cover from '$lib/components/Cover.svelte';

	let { e, onchange }: { e: UwlEvent; onchange: (ev: UwlEvent) => void } = $props();
	let busy = $state<'' | 'banner' | 'logo'>('');

	async function resize(file: File, maxW: number, maxH: number, square: boolean): Promise<Blob> {
		const bmp = await createImageBitmap(file);
		let w = bmp.width, h = bmp.height, sx = 0, sy = 0, sw = w, sh = h;
		if (square) {
			const s = Math.min(w, h);
			sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; w = h = s;
		}
		const k = Math.min(1, maxW / w, maxH / h);
		const c = document.createElement('canvas');
		c.width = Math.round(w * k);
		c.height = Math.round(h * k);
		c.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
		return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process that image'))), 'image/webp', 0.86));
	}

	async function pick(kind: 'banner' | 'logo', ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('Use a JPG, PNG or WebP image', true); return; }
		if (file.size > 15 * 1024 * 1024) { toast('That image is over 15 MB. Try a smaller one.', true); return; }
		busy = kind;
		try {
			const blob = kind === 'banner' ? await resize(file, 1800, 900, false) : await resize(file, 400, 400, true);
			const path = await api.uploadMedia(e.id, kind, blob, 'webp');
			const old = kind === 'banner' ? e.banner_path : e.logo_path;
			const updated = await api.updateEvent(e.id, kind === 'banner' ? { banner_path: path } : { logo_path: path });
			if (old) api.removeMedia(old);
			onchange(updated);
			toast(kind === 'banner' ? 'Banner updated' : 'Logo updated');
		} catch (x) {
			toast(errText(x), true);
		} finally {
			busy = '';
		}
	}

	async function clear(kind: 'banner' | 'logo') {
		const old = kind === 'banner' ? e.banner_path : e.logo_path;
		try {
			const updated = await api.updateEvent(e.id, kind === 'banner' ? { banner_path: null } : { logo_path: null });
			if (old) api.removeMedia(old);
			onchange(updated);
		} catch (x) { toast(errText(x), true); }
	}
</script>

<section class="card stack">
	<h2 class="h3">Images</h2>
	<div class="media">
		<div>
			<span class="lbl">Banner <span class="hint">Wide image, at least 1200 × 600</span></span>
			<div class="prev banner"><Cover id={e.id} title={e.title} type={e.type} banner={e.banner_path} /></div>
			<div class="row">
				<label class="btn sm upload" class:disabled={!!busy}>{busy === 'banner' ? 'Uploading…' : 'Upload banner'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onchange={(ev) => pick('banner', ev)} /></label>
				{#if e.banner_path}<button class="btn sm ghost" type="button" onclick={() => clear('banner')}>Use the default</button>{/if}
			</div>
		</div>
		<div>
			<span class="lbl">Logo <span class="hint">Square, cropped to fit</span></span>
			<div class="prev logo">{#if e.logo_path}<img src={mediaUrl(e.logo_path)} alt="Event logo" />{:else}<span class="muted small">No logo</span>{/if}</div>
			<div class="row">
				<label class="btn sm upload" class:disabled={!!busy}>{busy === 'logo' ? 'Uploading…' : 'Upload logo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onchange={(ev) => pick('logo', ev)} /></label>
				{#if e.logo_path}<button class="btn sm ghost" type="button" onclick={() => clear('logo')}>Remove</button>{/if}
			</div>
		</div>
	</div>
	<p class="hint">Only use images you have permission to use. Avoid photos where people can be identified unless they’ve agreed.</p>
</section>

<style>
	.media { display: grid; grid-template-columns: 2fr 1fr; gap: 20px; }
	.prev { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; margin: 6px 0 10px; background: var(--surf); display: flex; align-items: center; justify-content: center; }
	.prev.banner { aspect-ratio: 2 / 1; }
	.prev.logo { aspect-ratio: 1; max-width: 160px; }
	.prev img { width: 100%; height: 100%; object-fit: contain; }
	label.upload { position: relative; overflow: hidden; cursor: pointer; }
	label.upload input { position: absolute; inset: 0; width: 100%; height: 100%; min-height: 100%; opacity: 0; cursor: pointer; }
	label.upload.disabled { opacity: 0.5; cursor: not-allowed; }
	label.btn:focus-within { outline: 2px solid var(--link); outline-offset: 2px; }
	@media (max-width: 700px) { .media { grid-template-columns: 1fr; } }
</style>
