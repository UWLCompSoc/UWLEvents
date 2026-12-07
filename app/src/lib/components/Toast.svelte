<script lang="ts">
	import { toastState } from '$lib/toast.svelte';
</script>

<div class="toast" class:on={toastState.on} class:bad={toastState.bad} role={toastState.bad ? 'alert' : 'status'} aria-live={toastState.bad ? 'assertive' : 'polite'}>{toastState.text}</div>

<style>
	.toast { position: fixed; left: 50%; bottom: 22px; transform: translate(-50%, 20px); background: var(--ink); color: var(--bg); padding: 13px 18px; border-radius: 12px; font-weight: 600; font-size: 15px; z-index: 70; opacity: 0; transition: opacity 0.2s, transform 0.2s; pointer-events: none; max-width: calc(100% - 32px); }
	.toast.on { opacity: 1; transform: translate(-50%, 0); }
	.toast.bad { background: var(--bad); color: #fff; }
</style>
