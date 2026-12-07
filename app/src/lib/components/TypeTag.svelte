<script lang="ts">
	import { typeColour, typeName } from '$lib/eventTypes';
	import type { EventType } from '$lib/types';
	let { type }: { type: EventType } = $props();
</script>

<span class="tag type" style="--c:{typeColour(type)}"><i></i>{typeName(type)}</span>
