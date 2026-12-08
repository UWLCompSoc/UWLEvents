<script lang="ts">
	import { contactEmail, organisationName, platformName } from '$lib/siteConfig';
</script>

<svelte:head><title>Code of conduct · {platformName}</title></svelte:head>

<div class="wrap band">
	<article class="doc">
		<h1 class="h2">Code of conduct</h1>
		<p class="lead">Everyone at our events should feel welcome, safe and able to do their best work. By registering, you agree to follow this code at the event and in any online spaces linked to it.</p>

		<h2 class="h3">Be respectful</h2>
		<ul>
			<li>Treat everyone with respect, whatever their background, identity, experience or ability.</li>
			<li>Be kind to people who are new to coding or to hackathons. Everyone started somewhere.</li>
			<li>Respect people’s boundaries, including whether they want to be photographed.</li>
		</ul>

		<h2 class="h3">What’s not allowed</h2>
		<ul>
			<li>Harassment, intimidation, discrimination or offensive comments of any kind.</li>
			<li>Unwanted physical contact or sexual attention.</li>
			<li>Sharing offensive or explicit material, including in projects and presentations.</li>
			<li>Disrupting talks, judging or other teams’ work.</li>
		</ul>

		<h2 class="h3">At hackathons</h2>
		<ul>
			<li>Build your project during the event. You can use open-source code, libraries and tools, but say what you used.</li>
			<li>Only submit work your team has the right to use.</li>
			<li>Follow the event’s rules on team size and deadlines, and the judges’ decisions.</li>
			<li>Follow the venue’s rules and any instructions from organisers and security staff.</li>
		</ul>

		<h2 class="h3">If something happens</h2>
		<p>If you experience or see anything that breaks this code, tell an organiser straight away{#if contactEmail}, or email <a href="mailto:{contactEmail}">{contactEmail}</a>{/if}. We’ll listen, keep it confidential as far as we can, and act on it. In an emergency, call 999.</p>
		<p>Organisers can ask anyone who breaks this code to leave the event, and may remove them from future events. {organisationName} may also follow the Students’ Union’s and the University’s own conduct procedures.</p>
	</article>
</div>

<style>
	.doc { max-width: 720px; display: flex; flex-direction: column; gap: 14px; }
	.doc h2 { margin-top: 18px; }
	.doc ul { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; }
</style>
