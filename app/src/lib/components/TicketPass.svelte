<script lang="ts">
	import qrcode from 'qrcode-generator';
	import { typeColour, typeName } from '$lib/eventTypes';
	import { fDate, fTime } from '$lib/format';
	import { toast } from '$lib/toast.svelte';
	import type { Ticket, UwlEvent } from '$lib/types';
	import QrCode from './QrCode.svelte';

	let { e, name, ticket }: { e: UwlEvent; name: string; ticket: Ticket } = $props();
	let saving = $state(false);
	let saved = $state(false);

	function drawLines(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, maxLines: number): number {
		const words = text.trim().split(/\s+/).filter(Boolean);
		const lines: string[] = [];
		let line = '';
		for (const word of words) {
			const next = line ? `${line} ${word}` : word;
			if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
			else line = next;
		}
		if (line) lines.push(line);
		if (lines.length > maxLines) {
			lines.length = maxLines;
			let last = lines[maxLines - 1];
			while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
			lines[maxLines - 1] = `${last.trimEnd()}…`;
		}
		lines.forEach((value, i) => ctx.fillText(value, x, y + i * lineHeight));
		return y + lines.length * lineHeight;
	}

	async function saveImage() {
		if (!ticket.token || saving) return;
		saving = true;
		saved = false;
		try {
			const canvas = document.createElement('canvas');
			canvas.width = 900;
			canvas.height = 1260;
			const ctx = canvas.getContext('2d');
			if (!ctx) throw new Error('This browser cannot create the ticket image.');

			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.strokeStyle = '#dfe5ec';
			ctx.lineWidth = 2;
			ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
			ctx.fillStyle = typeColour(e.type);
			ctx.fillRect(0, 0, 16, canvas.height);

			ctx.fillStyle = '#0055A3';
			ctx.font = '600 30px Arial, sans-serif';
			ctx.fillText('UWL Events', 64, 76);
			ctx.fillStyle = '#5a6573';
			ctx.font = '20px Arial, sans-serif';
			ctx.fillText(`${typeName(e.type)} ticket`, 64, 108);
			ctx.textAlign = 'right';
			ctx.fillStyle = '#121b26';
			ctx.font = '600 24px Arial, sans-serif';
			ctx.fillText(fDate(e.starts_at, { day: 'numeric', month: 'short' }), 836, 82);
			ctx.textAlign = 'left';

			ctx.fillStyle = '#5a6573';
			ctx.font = '18px Arial, sans-serif';
			ctx.fillText('TICKET HOLDER', 64, 178);
			ctx.fillStyle = '#121b26';
			ctx.font = '600 42px Arial, sans-serif';
			drawLines(ctx, name, 64, 228, 770, 50, 2);

			ctx.fillStyle = '#5a6573';
			ctx.font = '18px Arial, sans-serif';
			ctx.fillText('EVENT', 64, 358);
			ctx.fillStyle = '#121b26';
			ctx.font = '600 36px Arial, sans-serif';
			drawLines(ctx, e.title, 64, 405, 770, 44, 2);

			ctx.fillStyle = '#5a6573';
			ctx.font = '18px Arial, sans-serif';
			ctx.fillText('TIME', 64, 520);
			ctx.fillText('PLACE', 470, 520);
			ctx.fillStyle = '#121b26';
			ctx.font = '600 24px Arial, sans-serif';
			ctx.fillText(fTime(e.starts_at), 64, 558);
			drawLines(ctx, e.mode === 'online' ? 'Online' : e.venue.split(',')[0] || 'To be confirmed', 470, 558, 360, 34, 2);

			const qr = qrcode(0, 'M');
			qr.addData(ticket.token);
			qr.make();
			const modules = qr.getModuleCount();
			const cell = Math.floor(420 / (modules + 8));
			const size = (modules + 8) * cell;
			const left = Math.floor((canvas.width - size) / 2);
			const top = 700;
			ctx.fillStyle = '#fff';
			ctx.fillRect(left, top, size, size);
			ctx.fillStyle = '#000';
			for (let row = 0; row < modules; row++) {
				for (let col = 0; col < modules; col++) {
					if (qr.isDark(row, col)) ctx.fillRect(left + (col + 4) * cell, top + (row + 4) * cell, cell, cell);
				}
			}

			ctx.textAlign = 'center';
			ctx.fillStyle = '#5a6573';
			ctx.font = '600 25px Arial, sans-serif';
			ctx.fillText(ticket.code, canvas.width / 2, 1178);
			if (ticket.checked_in_at) {
				ctx.fillStyle = '#0b7340';
				ctx.font = '20px Arial, sans-serif';
				ctx.fillText('Checked in', canvas.width / 2, 1215);
			}

			const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not save the ticket image.')), 'image/png'));
			const url = URL.createObjectURL(blob);
			const link = Object.assign(document.createElement('a'), { href: url, download: `${e.slug}-ticket.png` });
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			saved = true;
			toast('Ticket image saved. Keep it private.');
		} catch (error) {
			toast(error instanceof Error ? error.message : 'Could not save the ticket image.', true);
		} finally {
			saving = false;
		}
	}
</script>

<div class="pass" style="--c:{typeColour(e.type)}">
	<div class="top">
		<img src="/brand/uwl-mark.svg" alt="" class="mark" />
		<span><b>UWL Events</b><small>{typeName(e.type)} ticket</small></span>
		<span class="date">{fDate(e.starts_at, { day: 'numeric', month: 'short' })}</span>
	</div>
	<div class="body">
		<div class="name">{name}</div>
		<div class="ev">{e.title}</div>
		<dl>
			<div><dt>Time</dt><dd>{fTime(e.starts_at)}</dd></div>
			<div><dt>Place</dt><dd>{e.mode === 'online' ? 'Online' : e.venue.split(',')[0]}</dd></div>
		</dl>
	</div>
	<div class="cut"></div>
	<div class="qrbox">
		{#if ticket.token}
			<div class="q"><QrCode text={ticket.token} label="QR code for ticket {ticket.code}" /></div>
		{/if}
		<span class="code">{ticket.code}</span>
		{#if ticket.checked_in_at}<span class="in">Checked in</span>{/if}
	</div>
</div>
{#if ticket.token}
	<div class="actions">
		<button class="btn sm pri" type="button" disabled={saving} onclick={saveImage}>{saving ? 'Preparing image…' : 'Save ticket image'}</button>
		<span class="hint" aria-live="polite">{saved ? 'Saved to your device. Anyone with this image can use the ticket QR code.' : 'Save it to Photos or Files for offline access.'}</span>
	</div>
{/if}

<style>
	.pass { background: #fff; color: #121b26; border: 1px solid #dfe5ec; border-radius: 18px; overflow: hidden; width: 100%; max-width: 360px; margin: 0 auto; position: relative; }
	.pass::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--c); }
	.top { display: flex; align-items: center; gap: 10px; padding: 18px 22px 14px 26px; }
	.mark { height: 30px; width: auto; }
	.top span { display: flex; flex-direction: column; line-height: 1.2; }
	.top b { font-weight: 600; font-size: 15px; }
	.top small { font-size: 12.5px; color: #5a6573; }
	.date { margin-left: auto; font-weight: 600; font-size: 14px; }
	.body { padding: 6px 22px 18px 26px; }
	.name { font-size: 28px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.025em; line-height: 1.1; }
	.ev { color: #5a6573; margin-top: 4px; }
	dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 16px 0 0; }
	dt { font-size: 12px; color: #5a6573; }
	dd { margin: 0; font-weight: 600; }
	.cut { border-top: 1.5px dashed #d3dae3; margin: 0 18px; position: relative; }
	.qrbox { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px 22px 22px; }
	.q { width: 170px; }
	.code { font-weight: 600; letter-spacing: 0.08em; font-size: 14px; color: #5a6573; font-variant-numeric: tabular-nums; }
	.in { font-size: 13px; font-weight: 600; color: #0b7340; }
	.actions { display: flex; flex-direction: column; align-items: center; gap: 7px; margin: 14px auto 0; max-width: 360px; text-align: center; }
</style>
