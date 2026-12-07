<script lang="ts">
	import { typeColour, typeName } from '$lib/eventTypes';
	import { fDate, fTime } from '$lib/format';
	import type { Ticket, UwlEvent } from '$lib/types';
	import QrCode from './QrCode.svelte';

	let { e, name, ticket }: { e: UwlEvent; name: string; ticket: Ticket } = $props();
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
</style>
