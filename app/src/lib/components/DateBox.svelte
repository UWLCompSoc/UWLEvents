<script lang="ts">
	import { typeColour } from '$lib/eventTypes';
	import { fDay, fMonthShort } from '$lib/format';
	import type { EventType } from '$lib/types';
	let { start, type }: { start: string; type: EventType } = $props();
</script>

<span class="datebox" style="--c:{typeColour(type)}" aria-hidden="true"><b>{fDay(start)}</b><small>{fMonthShort(start)}</small></span>
