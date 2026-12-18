<script lang="ts">
	import { contactEmail, eventScopeName, isUniversityMode, organisationName, platformName } from '$lib/siteConfig';
	const updated = '8 December 2026';
</script>

<svelte:head><title>Privacy notice · {platformName}</title></svelte:head>

<div class="wrap band">
	<article class="doc">
		<h1 class="h2">Privacy notice</h1>
		<p class="muted">Last updated {updated}</p>

		<p class="lead">This explains what {platformName} collects about you, why, who can see it, and how to get it changed or deleted. We keep it to what we need to run events.</p>

		<h2 class="h3">Who we are</h2>
		<p>
			{platformName} is run by {organisationName}{#if !isUniversityMode}, a student society at {eventScopeName}. It is an independent student-run platform, not an official University service{/if}.
			{organisationName} is responsible for your data on this site.
			{#if contactEmail}Contact us at <a href="mailto:{contactEmail}">{contactEmail}</a>.{:else}Contact the {organisationName} committee with any questions.{/if}
		</p>

		<h2 class="h3">What we collect</h2>
		<ul>
			<li><b>Your account:</b> your name and email address, and how you signed in (an email link, GitHub, Google or Microsoft).</li>
			<li><b>Your profile:</b> your name and a few words on what you do (needed before you can use the site), and, if you add them, a photo, links to your LinkedIn, GitHub, website, X or Instagram, course, year of study, university and skills.</li>
			<li><b>If you judge:</b> your role or title, organisation, a short bio, and whether you want to be shown as a judge on the site.</li>
			<li><b>Your tickets:</b> which events you register for, your ticket code, your place status (for example confirmed or waitlist) and when you were checked in.</li>
			<li><b>Access needs or dietary requirements, only if you tell us.</b> This can include health information, so we only use it with your permission (see below).</li>
			<li><b>Hackathon activity:</b> your team, what your team submits, and any scores or feedback from judges.</li>
			<li><b>Your choices:</b> whether you’ve opted in to the attendee directory, partner sharing, emails, or being shown as a judge.</li>
			<li><b>Feedback</b> you give about an event.</li>
		</ul>

		<h2 class="h3">Why we use it</h2>
		<ul>
			<li>To give you a ticket, manage capacity and the waitlist, check you in, and run the event you signed up for. We do this because it’s needed to provide what you asked for, and it’s in our legitimate interest to run safe, well-organised events.</li>
			<li>To make arrangements for your access needs or diet. We only use this with your explicit consent, which you give by filling in that box. It’s optional, and you can ask us to delete it at any time.</li>
			<li>For anything you opt in to, such as the attendee directory, sharing your name and course with an event’s partners, emails or being shown as a judge. We rely on your consent, and you can turn these off in your profile or by contacting us.</li>
		</ul>
		<p>We never sell your data and we don’t use it for advertising.</p>

		<h2 class="h3">Who can see it</h2>
		<ul>
			<li><b>Organisers</b> of an event you register for see your name, email, course, place status, check-in time and any access needs, so they can run the event. Check-in volunteers see your name and ticket only.</li>
			<li><b>Your teammates and the judges</b> see your name, what you do, your photo and your links, and judges see your team’s submission. They never see your email address.</li>
			<li><b>Everyone</b> can see a judge’s photo, name, title, organisation, bio and links on the home page, but only if that judge chose to be shown. Organisers can hide any judge.</li>
			<li><b>Event partners and sponsors</b> see your name and course only if you tick the box when you register.</li>
			<li><b>Other attendees</b> see you in the attendee directory only if you opt in.</li>
			<li><b>Service providers</b> who run the site for us: Supabase (database and sign-in), Vercel (website hosting) and our email provider. They only process data on our behalf.</li>
		</ul>

		<h2 class="h3">How long we keep it</h2>
		<ul>
			<li>Access needs and dietary requirements: deleted within 30 days after the event ends.</li>
			<li>Your account, tickets and attendance: kept while you have an account, so your certificates keep working. Ask us and we’ll delete your account and everything linked to it.</li>
		</ul>

		<h2 class="h3">Cookies and browser storage</h2>
		<p>We don’t use advertising or tracking cookies. Your browser stores only what the site needs to work: your sign-in session, your light or dark theme choice, and, for organisers, a copy of the guest list so check-in works offline.</p>

		<h2 class="h3">Your rights</h2>
		<p>You can ask to see the data we hold about you, correct it, delete it, or object to how we use it. You can withdraw any consent at any time. You can edit most of your details yourself in your <a href="/profile">profile</a>. For anything else, {#if contactEmail}email <a href="mailto:{contactEmail}">{contactEmail}</a>{:else}contact the {organisationName} committee{/if}, and we’ll reply within one month.</p>
		<p>If you’re unhappy with how we’ve handled your data, you can complain to the Information Commissioner’s Office at <a href="https://ico.org.uk/make-a-complaint/" rel="noopener">ico.org.uk</a>.</p>
	</article>
</div>

<style>
	.doc { max-width: 720px; display: flex; flex-direction: column; gap: 14px; }
	.doc h2 { margin-top: 18px; }
	.doc ul { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; }
</style>
