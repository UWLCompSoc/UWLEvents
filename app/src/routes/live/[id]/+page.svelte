<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/api';
	import { errText } from '$lib/supabase';
	import { fDate, fTime } from '$lib/format';
	import type { LeaderboardRow, LivePoll, LiveQuestion, PublicLiveAnnouncement, UwlEvent } from '$lib/types';
	import { photoUrl } from '$lib/photos';
	import Avatar from '$lib/components/Avatar.svelte';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import { page } from '$app/state';
	import Logo from '$lib/components/Logo.svelte';
	import { organisationName, platformName } from '$lib/siteConfig';

	let event = $state<UwlEvent | null>(null);
	let questions = $state<LiveQuestion[]>([]);
	let poll = $state<LivePoll | null>(null);
	let announcements = $state<PublicLiveAnnouncement[]>([]);
	// Published results only: an organiser's draft ranking never goes on the big screen.
	let leaders = $state<LeaderboardRow[]>([]);
	let loading = $state(true);
	let error = $state('');
	let now = $state(new Date());

	async function refresh(eventId: string) {
		const [q, p, a, l] = await Promise.all([
			api.publicLiveQuestions(eventId), api.publicLivePoll(eventId), api.publicLiveAnnouncements(eventId),
			api.eventLeaderboard(eventId).catch(() => [] as LeaderboardRow[])
		]);
		questions = q;
		poll = p;
		announcements = a;
		leaders = l.filter((r) => !r.draft && r.rank !== null);
	}

	onMount(() => {
		const timer = window.setInterval(() => {
			now = new Date();
			if (event) refresh(event.id).catch(() => {});
		}, 12000);
		void (async () => {
			try {
				event = await api.eventById(page.params.id!);
				if (!event || event.status !== 'published') throw new Error('This event does not have a public live screen.');
				await refresh(event.id);
			} catch (x) { error = errText(x); }
			finally { loading = false; }
		})();
		return () => window.clearInterval(timer);
	});

	const timeLabel = $derived.by(() => {
		if (!event) return '';
		const startsAt = Date.parse(event.starts_at);
		const endsAt = Date.parse(event.ends_at);
		const until = (now.getTime() < startsAt ? startsAt : endsAt) - now.getTime();
		if (until <= 0) return now.getTime() >= Date.parse(event.ends_at) ? 'Event ended' : 'Starting now';
		const totalMinutes = Math.floor(until / 60000);
		const months = Math.floor(totalMinutes / (30 * 24 * 60));
		const days = Math.floor((totalMinutes % (30 * 24 * 60)) / (24 * 60));
		const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
		const minutes = totalMinutes % 60;
		// Leave out leading units that are zero: "19h 6m", not "0mo 0d 19h 6m".
		const parts = [[months, 'mo'], [days, 'd'], [hours, 'h'], [minutes, 'm']] as const;
		const first = parts.findIndex(([n]) => n > 0);
		return first === -1 ? 'Under a minute' : parts.slice(first).map(([n, u]) => `${n}${u}`).join(' ');
	});

	async function fullscreen() {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await document.documentElement.requestFullscreen();
		} catch { /* Full screen can be unavailable in some browsers. */ }
	}
</script>

<svelte:head><title>{event ? `${event.title} · Live screen · ${platformName}` : `Live screen · ${platformName}`}</title><meta name="theme-color" content="#101b2a" /></svelte:head>

{#if loading}
	<div class="screen-state"><span class="spinner"></span> Loading the live screen…</div>
{:else if error || !event}
	<div class="screen-state"><h1>Live screen unavailable</h1><p>{error || 'Event not found.'}</p><a href="/">Go to the home page</a></div>
{:else}
	<main class="live-screen">
		<header class="live-header">
			<div class="brand"><Logo mark height={42} /><span><small>{organisationName}</small><b>{event.title}</b></span></div>
			<div class="header-right"><span class="live-indicator"><i></i> Live screen</span><button class="screen-button" type="button" onclick={fullscreen}>Full screen</button></div>
		</header>
		<div class="live-content">
			<section class="hero">
				<div class="hero-meta"><TypeTag type={event.type} /><span>{fDate(event.starts_at, { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
				<h1>{event.title}</h1>
				<p>{event.summary || event.venue || organisationName}</p>
				<div class="clock-card"><small>{now.getTime() < Date.parse(event.starts_at) ? 'Starts in' : now.getTime() < Date.parse(event.ends_at) ? 'Event ends in' : 'Thank you for joining us'}</small><b>{timeLabel}</b><span>{fTime(event.starts_at)}–{fTime(event.ends_at)}</span></div>
			</section>
			{#if leaders.length}
				<section class="panel board" aria-labelledby="board-h">
					<div class="panel-title"><div><span class="eyebrow">Results</span><h2 id="board-h">Leaderboard</h2></div><span class="counter">{leaders.length}</span></div>
					<ol class="board-list">
						{#each leaders.slice(0, 5) as r (r.team_id)}
							<li class:fin={r.rank! <= 3}>
								<span class="brk">{r.rank}</span>
								<Avatar name={r.team_name} size="lg" square src={photoUrl('team-logos', r.logo_path)} />
								<div><b>{r.team_name}</b><small>{r.title}</small>{#if r.rank! <= 3}<span class="fin-tag">Finalist, pitching on stage</span>{/if}</div>
								<span class="bsc">{r.score?.toFixed(2)}<small> / {event.score_max ?? 10}</small></span>
							</li>
						{/each}
					</ol>
				</section>
			{/if}
			<div class="screen-grid">
				<section class="panel questions-panel">
					<div class="panel-title"><div><span class="eyebrow">Join the conversation</span><h2>Audience questions</h2></div><span class="counter">{questions.length}</span></div>
					{#if questions.length}
						<ol class="question-list">
							{#each questions.slice(0, 8) as question (question.id)}
								<li><span class="question-votes">▲ {question.vote_count}</span><div><p>{question.question}</p><small>{question.asker_name}{#if question.answer}<span class="answered">Answered</span>{/if}</small>{#if question.answer}<blockquote>{question.answer}</blockquote>{/if}</div></li>
							{/each}
						</ol>
					{:else}<p class="empty">Questions from the audience will appear here.</p>{/if}
				</section>
				<div class="right-panels">
					<section class="panel poll-panel">
						<div class="panel-title"><div><span class="eyebrow">Have your say</span><h2>{poll?.question || 'Audience poll'}</h2></div>{#if poll?.status === 'open'}<span class="poll-live">Open</span>{/if}</div>
						{#if poll}
							<div class="poll-options">
								{#each poll.options as option, index (index)}
									{@const count = poll.results[index] ?? 0}
									{@const percent = poll.total_votes ? Math.round(count / poll.total_votes * 100) : 0}
									<div class="poll-line"><div><span>{option}</span><b>{percent}%</b></div><div class="track"><i style="width:{percent}%"></i></div></div>
								{/each}
							</div>
							<p class="panel-note">{poll.total_votes} {poll.total_votes === 1 ? 'vote' : 'votes'} · {poll.status === 'open' ? 'Vote on your phone' : 'Poll closed'}</p>
						{:else}<p class="empty">When the organiser starts a poll, results will show here.</p>{/if}
					</section>
					<section class="panel updates-panel">
						<div class="panel-title"><div><span class="eyebrow">From the organisers</span><h2>Latest updates</h2></div></div>
						{#if announcements.length}<ul>{#each announcements.slice(0, 3) as item (`${item.created_at}-${item.body}`)}<li><p>{item.body}</p><small>{new Date(item.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></li>{/each}</ul>
						{:else}<p class="empty">Welcome. Check this screen for event updates.</p>{/if}
					</section>
				</div>
			</div>
		</div>
		<footer><span>{platformName}</span><span>Questions and polls refresh automatically</span></footer>
	</main>
{/if}

<style>
	:global(body) { background: #101b2a; color: #f4f7fb; }
	:global(#main) { min-height: 100vh; }
	.live-screen { min-height: 100vh; display: flex; flex-direction: column; background: radial-gradient(ellipse at 15% 0%, #1b3651 0%, #101b2a 55%); }
	.live-header { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px clamp(18px, 4vw, 56px); border-bottom: 1px solid #ffffff20; }
	.brand, .brand > span:last-child { display: flex; align-items: center; gap: 12px; }
	.brand > span:last-child { align-items: flex-start; flex-direction: column; gap: 2px; }
	.brand b { font-size: 17px; }
	.brand small, footer, .panel-note { color: #9fb1c3; }
	.header-right { display: flex; align-items: center; gap: 18px; }
	.live-indicator { color: #d7e7f5; font-size: 13px; display: flex; align-items: center; gap: 8px; }
	.live-indicator i, .poll-live { width: 8px; height: 8px; border-radius: 50%; background: #f16b72; box-shadow: 0 0 14px #f16b72aa; }
	.screen-button { border: 1px solid #ffffff35; border-radius: 8px; background: #ffffff0d; color: white; padding: 8px 12px; cursor: pointer; }
	.live-content { width: min(1480px, 100%); margin: auto; padding: clamp(24px, 4vw, 58px); }
	.hero { position: relative; padding-right: min(29vw, 350px); min-height: 200px; }
	.hero-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; color: #a9bdd0; font-size: 14px; }
	.hero-meta :global(.tag.type) { color: #e6edf5; }
	.hero h1 { font-size: clamp(40px, 6vw, 76px); line-height: .98; letter-spacing: -.055em; font-stretch: 88%; max-width: 950px; margin: 20px 0 12px; }
	.hero > p { font-size: 18px; color: #b4c6d7; max-width: 760px; }
	.clock-card { position: absolute; right: 0; top: 16px; min-width: 240px; display: flex; flex-direction: column; gap: 6px; border-left: 2px solid #75b7ea; padding: 5px 0 5px 18px; }
	.clock-card small, .clock-card span { color: #a9bdd0; }
	.clock-card b { font-size: clamp(30px, 4vw, 48px); font-variant-numeric: tabular-nums; }
	.screen-grid { display: grid; grid-template-columns: 1.2fr .8fr; gap: 18px; margin-top: 30px; }
	.right-panels { display: grid; align-content: start; gap: 18px; }
	.panel { border: 1px solid #ffffff1b; background: #152437d9; border-radius: 18px; padding: clamp(18px, 2.5vw, 28px); }
	.panel-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
	.panel-title h2 { font-size: clamp(21px, 2.2vw, 30px); letter-spacing: -.03em; margin-top: 4px; }
	.eyebrow { color: #82b7e0; font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
	.counter { display: grid; place-items: center; min-width: 38px; height: 38px; border-radius: 50%; background: #ffffff12; font-weight: 700; }
	.question-list, .updates-panel ul { list-style: none; margin: 0; padding: 0; }
	.question-list li { display: grid; grid-template-columns: 68px 1fr; gap: 16px; padding: 16px 0; border-top: 1px solid #ffffff17; }
	.question-votes { align-self: start; color: #8fc6f1; font-size: 14px; font-weight: 700; }
	.question-list p { margin: 0; font-size: clamp(18px, 2vw, 25px); line-height: 1.32; }
	.question-list small, .updates-panel small { display: block; color: #a9bdd0; margin-top: 8px; }
	.answered { color: #9fdfc3; margin-left: 10px; }
	blockquote { margin: 10px 0 0; padding-left: 12px; border-left: 2px solid #65b89a; color: #bce5d4; }
	.poll-live { width: auto; height: auto; padding: 6px 10px; color: #ffd9dc; font-size: 12px; background: #7b313c; box-shadow: none; }
	.poll-options { display: grid; gap: 15px; }
	.poll-line > div:first-child { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 7px; }
	.poll-line b { color: #a8d4f3; font-variant-numeric: tabular-nums; }
	.track { height: 8px; border-radius: 9px; background: #ffffff16; overflow: hidden; }
	.track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #0055a3, #6bb2ed); transition: width .3s; }
	.panel-note { margin-top: 16px; font-size: 13px; }
	.board { margin-top: 30px; }
	.board-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
	.board-list li { display: grid; grid-template-columns: 48px 64px 1fr auto; gap: 18px; align-items: center; padding: 12px 0; border-top: 1px solid #ffffff17; }
	.board-list li > div { display: grid; gap: 2px; }
	.board-list b { font-size: clamp(20px, 2.2vw, 28px); }
	.board-list small { color: #a9bdd0; }
	.brk { font-size: clamp(28px, 3vw, 40px); font-weight: 600; font-stretch: 88%; color: #9fb1c3; font-variant-numeric: tabular-nums; }
	.fin .brk { color: #f3b6c6; }
	.fin-tag { justify-self: start; margin-top: 4px; font-size: 13px; padding: 3px 10px; border-radius: 99px; background: #652e43; color: #ffe3ea; }
	.bsc { font-size: clamp(24px, 2.6vw, 34px); font-weight: 600; font-variant-numeric: tabular-nums; }
	.bsc small { font-size: 15px; font-weight: 400; color: #9fb1c3; }
	@media (max-width: 560px) { .board-list li { grid-template-columns: 32px 1fr auto; } .board-list li :global(.av) { display: none; } }
	.updates-panel li { display: grid; grid-template-columns: 1fr auto; gap: 12px; padding: 12px 0; border-top: 1px solid #ffffff17; }
	.updates-panel li p { margin: 0; }
	.updates-panel small { margin: 0; }
	.empty { color: #9fb1c3; padding: 15px 0; background: none; border-radius: 0; font-size: inherit; }
	footer { display: flex; justify-content: space-between; gap: 20px; padding: 16px clamp(18px, 4vw, 56px); border-top: 1px solid #ffffff20; font-size: 13px; }
	.screen-state { min-height: 100vh; display: grid; align-content: center; justify-items: center; gap: 14px; background: #101b2a; color: #f4f7fb; text-align: center; padding: 24px; }
	.screen-state p { color: #9fb1c3; }
	@media (max-width: 900px) { .hero { padding-right: 0; padding-bottom: 110px; } .clock-card { top: auto; bottom: 0; left: 0; right: auto; } .screen-grid { grid-template-columns: 1fr; } }
	@media (max-width: 560px) { .live-header { align-items: flex-start; flex-direction: column; } .header-right { width: 100%; justify-content: space-between; } .hero h1 { font-size: 42px; } .question-list li { grid-template-columns: 48px 1fr; gap: 10px; } footer { flex-direction: column; gap: 5px; } }
</style>
