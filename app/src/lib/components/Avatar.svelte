<script lang="ts">
	import { avatarColour, initials } from '$lib/format';
	let { name, size = '' }: { name: string; size?: '' | 'sm' | 'lg' } = $props();
</script>

<span class="av {size}" style="background:{avatarColour(name)}" aria-hidden="true">{initials(name)}</span>
