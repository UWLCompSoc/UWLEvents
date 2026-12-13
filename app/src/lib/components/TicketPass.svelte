<script lang="ts">
	// The participant's ticket (the Wallet design), with a button to save it as an image.
	import * as api from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import { isCompetition } from '$lib/eventTypes';
	import { toast } from '$lib/toast.svelte';
	import { ticketImage, ticketInfo } from '$lib/ticketDesign';
	import type { Ticket, UwlEvent } from '$lib/types';
	import QrCode from './QrCode.svelte';

	let { e, name, ticket }: { e: UwlEvent; name: string; ticket: Ticket } = $props();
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

	async function saveImage() {
		if (!ticket.token || saving) return;
		saving = true;
		saved = false;
		try {
			const blob = await ticketImage(t);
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

<div class="holder">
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
</div>

{#if ticket.token}
	<div class="actions">
		<button class="btn sm pri" type="button" disabled={saving} onclick={saveImage}>{saving ? 'Preparing image…' : 'Save ticket image'}</button>
		<span class="hint" aria-live="polite">{saved ? 'Saved to your device. Anyone with this image can use the ticket QR code.' : 'Show this QR at the door. Save the image so it works offline.'}</span>
	</div>
{/if}

<style>
	/* Tickets are printed objects: they keep their own colours in light and dark themes. */
	.holder { container-type: inline-size; }
	small { display: block; text-transform: uppercase; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; }
	.nm, h3, p { margin: 0; }
	.code { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-weight: 600; letter-spacing: 0.14em; font-size: 14px; }
	.in { font-size: 13px; font-weight: 600; }

	/* Wallet */
	.wallet { --navy: #0b2a4f; position: relative; max-width: 360px; margin: 0 auto; background: var(--navy); color: #fff; border-radius: 22px; overflow: hidden; display: flex; flex-direction: column; }
	.wallet::before { content: ''; position: absolute; top: -30px; left: 50%; width: 64px; height: 60px; margin-left: -32px; border-radius: 50%; background: var(--card); }
	.wallet header { display: flex; align-items: center; gap: 12px; padding: 24px 22px 20px; }
	.wallet .mark { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 8px; background: #0055a3; font-weight: 700; font-size: 11px; flex: none; }
	.wallet .mark.term { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; }
	.wallet .short { flex: 1 1 auto; font-size: 21px; font-weight: 600; font-stretch: 88%; letter-spacing: -0.01em; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.wallet .date { flex: none; margin-left: auto; text-align: right; font-weight: 600; font-size: 18px; white-space: nowrap; }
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

	.actions { display: flex; flex-direction: column; align-items: center; gap: 7px; margin: 14px auto 0; max-width: 360px; text-align: center; }
</style>
