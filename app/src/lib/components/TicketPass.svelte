<script lang="ts">
	// The participant's ticket in one of three designs they can switch between. The choice is remembered.
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { isCompetition } from '$lib/eventTypes';
	import { toast } from '$lib/toast.svelte';
	import { TICKET_STYLES, rememberStyle, savedStyle, ticketImage, ticketInfo, type TicketStyle } from '$lib/ticketDesign';
	import type { Ticket, UwlEvent } from '$lib/types';
	import QrCode from './QrCode.svelte';

	let { e, name, ticket, style = $bindable(savedStyle()) }: { e: UwlEvent; name: string; ticket: Ticket; style?: TicketStyle } = $props();
	let team = $state<string | null>(null);
	let saving = $state(false);
	let saved = $state(false);

	$effect(() => {
		const uid = auth.user?.id;
		if (!uid || !isCompetition(e.type)) return;
		api.eventTeams(e.id)
			.then((ts) => (team = ts.find((x) => x.members.some((m) => m.user_id === uid))?.name ?? null))
			.catch(() => (team = null));
	});

	const t = $derived(ticketInfo(e, name, ticket, { course: auth.profile?.course, year: auth.profile?.year_of_study, team }));
	const fields = $derived([t.when, t.where, t.access, t.team].filter((f) => !!f));

	function pick(s: TicketStyle) {
		style = s;
		saved = false;
		rememberStyle(s);
	}

	async function saveImage() {
		if (!ticket.token || saving) return;
		saving = true;
		saved = false;
		try {
			const blob = await ticketImage(style, t);
			const url = URL.createObjectURL(blob);
			Object.assign(document.createElement('a'), { href: url, download: `${e.slug}-ticket.png` }).click();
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

<div class="picker" role="group" aria-label="Ticket design">
	{#each TICKET_STYLES as s}
		<button type="button" aria-pressed={style === s.id} onclick={() => pick(s.id)}>{s.name}</button>
	{/each}
</div>

<div class="holder">
	{#if style === 'wallet'}
		<article class="wallet" style="--c:{t.colour}" aria-label="Ticket for {t.title}">
			<header>
				<span class="mark" class:term={t.mark === '>_'} aria-hidden="true">{t.mark}</span>
				<b class="short">{t.short}</b>
				<span class="date"><small>Date</small>{t.dateShort}</span>
			</header>
			<div class="band">
				<small>Event</small>
				<h3>{t.title}</h3>
			</div>
			<div class="who">
				<small>Attendee</small>
				<p class="nm">{t.name}</p>
				<dl>
					<div><dt>Where</dt><dd>{t.where.value}</dd></div>
					<div><dt>{t.daysLabel}</dt><dd>{t.daysValue}</dd></div>
					<div class="end"><dt>Pass</dt><dd>{t.pass}</dd></div>
				</dl>
			</div>
			<div class="scan">
				{#if t.token}<div class="q"><QrCode text={t.token} label="QR code for ticket {t.code}" /></div>{/if}
				<span class="code">{t.code}</span>
				{#if t.checkedIn}<span class="in">Checked in</span>{/if}
			</div>
		</article>
	{:else}
		<article class="ticket" class:wide={style === 'wide'} aria-label="Ticket for {t.title}">
			<div class="head">
				<div class="top">
					<b class="short">{t.short}</b>
					<span class="pill">{t.pass}</span>
				</div>
				<p class="cmd">{t.cmd}</p>
				<div class="person">
					<small class="lab only-wide">Name</small>
					<p class="nm">{t.name}</p>
					{#if t.about}<p class="about">{t.about}</p>{/if}
				</div>
				<p class="passnote">{t.passNote}</p>
			</div>
			<div class="info">
				<div class="person-wide">
					<small class="lab">Name</small>
					<p class="nm">{t.name}</p>
					{#if t.about}<p class="about">{t.about}</p>{/if}
				</div>
				<dl>
					{#each fields as f}
						<div class:drop-wide={f === t.access && !!t.team}><dt class="lab">{f.label}</dt><dd>{f.value}{#if f.sub}<small>{f.sub}</small>{/if}</dd></div>
					{/each}
				</dl>
				<p class="note only-wide">{t.note}</p>
			</div>
			<div class="stub">
				<p class="scanhd">Scan at the door</p>
				{#if t.token}<div class="q"><QrCode text={t.token} label="QR code for ticket {t.code}" /></div>{/if}
				<span class="code">{t.code}</span>
				{#if t.checkedIn}<span class="in">Checked in</span>{/if}
			</div>
			<p class="note foot">{t.note}</p>
		</article>
	{/if}
</div>

{#if ticket.token}
	<div class="actions">
		<button class="btn sm pri" type="button" disabled={saving} onclick={saveImage}>{saving ? 'Preparing image…' : 'Save ticket image'}</button>
		<span class="hint" aria-live="polite">{saved ? 'Saved to your device. Anyone with this image can use the ticket QR code.' : 'Save it to Photos or Files for offline access.'}</span>
	</div>
{/if}

<style>
	/* Tickets are printed objects: they keep their own colours in light and dark themes. */
	.picker { display: flex; justify-content: center; gap: 4px; margin: 0 auto 16px; padding: 3px; border: 1px solid var(--line); border-radius: 999px; width: max-content; }
	.picker button { border: 0; background: none; color: var(--mute); font: inherit; font-size: 14px; font-weight: 500; padding: 6px 16px; min-height: 32px; border-radius: 999px; cursor: pointer; }
	.picker button[aria-pressed='true'] { background: var(--blue); color: #fff; }
	.picker button:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
	.holder { container-type: inline-size; }
	small, .lab { display: block; text-transform: uppercase; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; }
	.nm, .about, .cmd, h3, p { margin: 0; }
	.code { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-weight: 600; letter-spacing: 0.14em; font-size: 14px; }
	.in { font-size: 13px; font-weight: 600; }

	/* Wallet */
	.wallet { --navy: #0b2a4f; position: relative; max-width: 360px; margin: 0 auto; background: var(--navy); color: #fff; border-radius: 22px; overflow: hidden; display: flex; flex-direction: column; }
	.wallet::before { content: ''; position: absolute; top: -30px; left: 50%; width: 64px; height: 60px; margin-left: -32px; border-radius: 50%; background: var(--card); }
	.wallet header { display: flex; align-items: center; gap: 12px; padding: 24px 22px 20px; }
	.wallet .mark { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 8px; background: #0055a3; font-weight: 700; font-size: 11px; flex: none; }
	.wallet .mark.term { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; }
	.wallet .short { font-size: 21px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.01em; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.wallet .date { margin-left: auto; text-align: right; font-weight: 600; font-size: 18px; white-space: nowrap; }
	.wallet small, .wallet dt { color: #8fb3d9; }
	.wallet .band { position: relative; overflow: hidden; background: var(--c); padding: 38px 22px 20px; isolation: isolate; }
	.wallet .band::before { content: ''; position: absolute; z-index: -1; left: -75px; top: 30px; width: 230px; height: 230px; border-radius: 50%; background: rgba(70, 55, 110, 0.75); }
	.wallet .band::after { content: ''; position: absolute; z-index: -1; right: 10px; top: -8px; width: 140px; height: 140px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.28); box-shadow: 0 0 0 40px transparent, 0 0 0 41.5px rgba(255, 255, 255, 0.2); }
	.wallet .band small { color: rgba(255, 255, 255, 0.85); }
	.wallet h3 { font-size: clamp(24px, 8cqi, 32px); line-height: 1.1; margin-top: 4px; font-stretch: 100%; letter-spacing: -0.01em; }
	.wallet .who { padding: 22px 22px 8px; }
	.wallet .nm { font-size: 21px; font-weight: 600; margin-top: 2px; overflow-wrap: anywhere; }
	.wallet dl { display: grid; grid-template-columns: 1.2fr 1fr auto; gap: 10px; margin: 18px 0 0; }
	.wallet dt { text-transform: uppercase; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; }
	.wallet dd { margin: 2px 0 0; font-size: 16px; font-weight: 500; }
	.wallet .end { text-align: right; }
	.wallet .scan { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 36px 22px 26px; }
	.wallet .q { width: 164px; padding: 10px; background: #fff; border-radius: 12px; }
	.wallet .code { color: #c4d3e3; font-family: inherit; font-weight: 500; }
	.wallet .in { color: #86e0ae; }

	/* Pass and wide share markup; the wide one lays it out side by side when there is room. */
	.ticket { --navy: #0b2a4f; --tink: #0b2340; --tmute: #5a6573; position: relative; max-width: 380px; margin: 0 auto; background: #fff; color: var(--tink); border: 1px solid #dfe5ec; border-radius: 24px; overflow: hidden; display: grid; }
	.ticket .head { position: relative; overflow: hidden; background: var(--navy); color: #fff; padding: 26px 26px 24px; isolation: isolate; }
	.ticket .head::after { content: ''; position: absolute; z-index: -1; right: -82px; top: -62px; width: 124px; height: 124px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.16); box-shadow: 0 0 0 48.5px transparent, 0 0 0 50px rgba(255, 255, 255, 0.14); }
	.ticket .top { display: flex; align-items: center; gap: 12px; }
	.ticket .short { font-size: 28px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.02em; line-height: 1.1; min-width: 0; overflow-wrap: anywhere; }
	.pill { margin-left: auto; flex: none; background: #652e43; color: #fff; border-radius: 999px; padding: 4px 14px; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 13px; font-weight: 600; }
	.ticket .cmd { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 13px; color: #a9b8ca; margin-top: 18px; overflow-wrap: anywhere; }
	.ticket .person { margin-top: 10px; }
	.ticket .nm { font-size: 30px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.025em; line-height: 1.1; overflow-wrap: anywhere; }
	.ticket .about { font-size: 15px; margin-top: 6px; color: #d4dde8; }
	.ticket .info { padding: 24px 26px 22px; }
	.ticket .lab { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; color: #0055a3; letter-spacing: 0.16em; }
	.ticket dl { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 20px; margin: 0; }
	.ticket dd { margin: 4px 0 0; font-size: 17px; font-weight: 600; line-height: 1.25; }
	.ticket dd small { text-transform: none; letter-spacing: 0; font-size: 14px; font-weight: 400; color: var(--tmute); margin-top: 3px; }
	.ticket .stub { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 26px 26px 24px; border-top: 1.5px dashed #c4cdd8; margin: 0 18px; }
	.ticket .stub::before, .ticket .stub::after { content: ''; position: absolute; top: -13px; width: 24px; height: 24px; border-radius: 50%; background: var(--card); border: 1px solid #dfe5ec; }
	.ticket .stub::before { left: -31px; }
	.ticket .stub::after { right: -31px; }
	.scanhd { font-weight: 600; font-size: 17px; }
	.ticket .q { width: 200px; padding: 14px; border: 1.5px solid #c4cdd8; border-radius: 14px; background: #fff; }
	.ticket .code { color: var(--tink); }
	.ticket .in { color: #0b7340; }
	.ticket .note { font-size: 14px; color: var(--tmute); line-height: 1.45; }
	.ticket .foot { background: #f0f3f7; border-top: 1px solid #dfe5ec; padding: 18px 26px 20px; }
	.only-wide, .person-wide, .passnote { display: none; }

	@container (min-width: 760px) {
		.ticket.wide { max-width: none; grid-template-columns: minmax(200px, 26%) 1fr minmax(220px, 26%); }
		.wide .head { display: flex; flex-direction: column; padding: 32px 28px 28px; }
		.wide .top { display: contents; }
		.wide .cmd { margin-top: 12px; order: 1; }
		.wide .pill { order: 2; align-self: flex-start; margin: auto 0 0; }
		.wide .head .person { display: none; }
		.wide .head::after { left: -70px; right: auto; top: auto; bottom: -110px; }
		.wide .passnote { order: 3; display: block; margin-top: 12px; font-size: 15px; color: #e6edf5; }
		.wide .info { padding: 32px 30px 26px; display: flex; flex-direction: column; gap: 22px; }
		.wide .person-wide { display: block; }
		.wide .person-wide .nm { font-size: 34px; }
		.wide .person-wide .about { color: var(--tmute); }
		.wide dl { grid-template-columns: repeat(3, 1fr); gap: 16px; }
		.wide .drop-wide { display: none; }
		.wide .note.only-wide { display: block; border-top: 1px solid #dfe5ec; padding-top: 14px; margin-top: auto; }
		.wide .foot { display: none; }
		.wide .stub { justify-content: center; margin: 0; background: #f0f3f7; border-top: 0; border-left: 1.5px dashed #c4cdd8; padding: 26px 20px; }
		.wide .stub::before, .wide .stub::after { left: -13px; right: auto; }
		.wide .stub::before { top: -13px; }
		.wide .stub::after { top: auto; bottom: -13px; }
		.wide .q { width: min(176px, 100%); }
	}

	.actions { display: flex; flex-direction: column; align-items: center; gap: 7px; margin: 14px auto 0; max-width: 360px; text-align: center; }
</style>
