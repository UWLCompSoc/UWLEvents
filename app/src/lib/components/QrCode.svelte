<script lang="ts">
	import qrcode from 'qrcode-generator';
	let { text, label = 'Ticket QR code' }: { text: string; label?: string } = $props();

	const svg = $derived.by(() => {
		const q = qrcode(0, 'M');
		q.addData(text);
		q.make();
		return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
	});
</script>

<div class="qr" role="img" aria-label={label}>{@html svg}</div>

<style>
	.qr { background: #fff; line-height: 0; border-radius: 6px; }
	.qr :global(svg) { display: block; width: 100%; height: auto; }
</style>
