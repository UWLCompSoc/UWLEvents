<script lang="ts">
	import Logo from './Logo.svelte';
	import { platformName } from '$lib/siteConfig';
	// Shown instead of the app when .env has no Supabase details, so a fresh clone explains itself.
</script>

<main id="main" class="wrap band setup">
	<div class="logo"><Logo height={44} /></div>
	<h1>{platformName} needs a database</h1>
	<p class="lead">This copy of the app isn’t connected to Supabase yet. It takes about ten minutes and costs nothing.</p>
	<ol>
		<li>Create a free project at <a href="https://supabase.com" rel="noopener">supabase.com</a>.</li>
		<li>Open <b>SQL editor</b> and run the files in the <code>supabase/</code> folder in order, starting with <code>01_schema.sql</code>.</li>
		<li>In <b>Project settings → API</b>, copy the project URL and the <b>anon public</b> key.</li>
		<li>Copy <code>app/.env.example</code> to <code>app/.env</code> and paste them in. On Vercel or Cloudflare Pages, add them as environment variables instead.</li>
		<li>Restart the app (or redeploy).</li>
	</ol>
	<p class="notice warn">Never use the <b>service_role</b> key here. It bypasses every security rule.</p>
	<p class="muted">Full steps are in <code>supabase/README.md</code>.</p>
</main>

<style>
	.setup { max-width: 720px; display: flex; flex-direction: column; gap: 18px; }
	.logo { align-self: flex-start; }
	ol { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; }
	code { background: var(--surf); border: 1px solid var(--line); border-radius: 6px; padding: 1px 6px; font-size: 0.92em; }
</style>
