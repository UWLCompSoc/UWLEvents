<script lang="ts">
	// The four optional profile links, checked as you leave each box.
	import { LINKS, tidyLink, linkProblems, type LinkKey } from '$lib/profileLinks';
	import type { ProfileLinks } from '$lib/types';

	let { links = $bindable(), idPrefix = 'pl', problems = {} }: {
		links: ProfileLinks;
		idPrefix?: string;
		/** Problems found when the form was sent. */
		problems?: Partial<Record<LinkKey, string>>;
	} = $props();
	// Problems show when the form is sent, and a box showing one is re-checked as the person types, so the
	// message goes as soon as the link is right. Nothing changes on leaving a box except tidying the address:
	// a message appearing or going on blur moves the button the person is about to click.
	let rechecked = $state<Partial<Record<LinkKey, string | undefined>>>({});
	$effect(() => { void problems; rechecked = {}; });
	const shown = $derived(Object.fromEntries(LINKS.map((l) => [l.key, l.key in rechecked ? rechecked[l.key] : problems[l.key]])) as Partial<Record<LinkKey, string>>);

	function recheck(k: LinkKey) {
		if (shown[k]) rechecked = { ...rechecked, [k]: linkProblems({ ...links, [k]: tidyLink(links[k]) })[k] };
	}
	function tidy(k: LinkKey) {
		links[k] = tidyLink(links[k]);
	}
</script>

<fieldset class="linkset">
	<legend>Links <span class="hint">Optional</span></legend>
	<div class="lgrid">
	{#each LINKS as l (l.key)}
		<div class="field">
			<label for="{idPrefix}-{l.key}">{l.label}</label>
			<input id="{idPrefix}-{l.key}" type="url" inputmode="url" maxlength="200" autocomplete="url" placeholder={l.placeholder}
				bind:value={links[l.key]} oninput={() => recheck(l.key)} onblur={() => tidy(l.key)} aria-invalid={shown[l.key] ? 'true' : undefined}
				aria-describedby={shown[l.key] ? `${idPrefix}-${l.key}-err` : undefined} />
			{#if shown[l.key]}<span class="err" id="{idPrefix}-{l.key}-err">{shown[l.key]}</span>{/if}
		</div>
	{/each}
	</div>
</fieldset>

<style>
	.linkset { border: 0; margin: 0; padding: 0; min-width: 0; }
	.linkset legend { font-weight: 600; margin-bottom: 8px; padding: 0; }
	.lgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 16px; }
	.err { color: var(--bad); font-size: 14px; }
</style>
