<script lang="ts">
	import { page } from '$app/state';
</script>

<main id="main" class="wrap band" style="min-height:70svh">
	<p class="muted">Error {page.status}</p>
	<h1>{page.status === 404 ? 'We couldn’t find that page' : 'Something went wrong'}</h1>
	<p class="lead" style="margin-top:12px">{page.status === 404 ? 'The link may be old, or the event may have been removed.' : page.error?.message}</p>
	<p style="margin-top:24px"><a class="btn pri" href="/">Go to the home page</a> <a class="btn" href="/explore">Browse events</a></p>
</main>
