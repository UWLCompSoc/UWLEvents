<script lang="ts">
	// Camera QR scanner. Uses the browser's BarcodeDetector where it exists (Chrome, Edge, Android)
	// and falls back to jsQR (Safari, Firefox). Nothing leaves the device except the decoded text.
	import { onDestroy, tick } from 'svelte';

	let { onscan }: { onscan: (text: string) => Promise<boolean> } = $props();

	let video = $state<HTMLVideoElement | undefined>();
	let running = $state(false);
	let error = $state('');
	let stream: MediaStream | null = null;
	let raf = 0;
	let last = { text: '', at: 0 };
	let processing = false;
	let detector: BarcodeDetector | null = null;
	let jsqr: typeof import('jsqr').default | null = null;
	const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

	async function start() {
		error = '';
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
		} catch (e) {
			error = (e as Error).name === 'NotAllowedError'
				? 'Camera permission was refused. Allow the camera in your browser settings, or type the ticket code below.'
				: 'No camera found. Type the ticket code below instead.';
			return;
		}
		const BD = globalThis.BarcodeDetector;
		if (BD) {
			try {
				const formats = await BD.getSupportedFormats();
				if (formats.includes('qr_code')) detector = new BD({ formats: ['qr_code'] });
			} catch { detector = null; }
		}
		if (!detector) jsqr = (await import('jsqr')).default;
		running = true;
		await tick();
		if (!video) return;
		video.srcObject = stream;
		await video.play().catch(() => {});
		loop();
	}

	function stop() {
		running = false;
		cancelAnimationFrame(raf);
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	async function found(text: string) {
		if (processing) return;
		const now = Date.now();
		if (text === last.text && now - last.at < 3000) return;
		last = { text, at: now };
		navigator.vibrate?.(60);
		processing = true;
		try {
			if (await onscan(text)) stop();
		} finally {
			processing = false;
		}
	}

	async function loop() {
		if (!running || !video) return;
		if (video.readyState >= 2) {
			try {
				if (detector) {
					const codes = await detector.detect(video);
					if (codes[0]?.rawValue) await found(codes[0].rawValue);
				} else if (jsqr && canvas) {
					const w = video.videoWidth, h = video.videoHeight;
					const scale = Math.min(1, 640 / Math.max(w, h));
					canvas.width = Math.round(w * scale);
					canvas.height = Math.round(h * scale);
					const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
					ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
					const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
					const r = jsqr(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
					if (r?.data) await found(r.data);
				}
			} catch { /* a frame failed to decode; try the next one */ }
		}
		raf = requestAnimationFrame(loop);
	}

	onDestroy(stop);
</script>

<div class="scan">
	{#if running}
		<div class="cam">
			<!-- svelte-ignore a11y_media_has_caption -->
			<video bind:this={video} playsinline muted></video>
			<div class="frame" aria-hidden="true"></div>
		</div>
		<button class="btn sm" type="button" onclick={stop}>Stop camera</button>
	{:else}
		<div class="off">
			<p class="muted">Point your phone's camera at a guest's ticket. Works on most phones and laptops.</p>
			<button class="btn pri" type="button" onclick={start}>Start camera</button>
		</div>
	{/if}
	{#if error}<p class="notice warn" role="alert">{error}</p>{/if}
</div>

<style>
	.scan { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
	.cam { position: relative; width: 100%; max-width: 440px; aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: #000; }
	video { width: 100%; height: 100%; object-fit: cover; display: block; transform: scaleX(-1); }
	.frame { position: absolute; inset: 18%; border: 3px solid #fff; border-radius: 14px; box-shadow: 0 0 0 999px #0006; }
	.off { width: 100%; max-width: 440px; aspect-ratio: 16 / 9; border: 1px dashed var(--line2); border-radius: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; padding: 20px; }
</style>
