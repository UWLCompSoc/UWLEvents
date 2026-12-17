// Studio's "View as" preview: an organiser sees Studio as a lecturer, judge or check-in volunteer would.
// Client-side only and read-only. Real roles and RLS don't change: the database still answers as the organiser,
// and writeGuard (lib/supabase.ts) refuses every write while a preview is on.
import { writeGuard } from './supabase';

export type PreviewRole = 'lecturer' | 'judge' | 'checkin';
export const PREVIEW_ROLES: { k: PreviewRole; label: string }[] = [
	{ k: 'lecturer', label: 'Lecturer' },
	{ k: 'judge', label: 'Judge' },
	{ k: 'checkin', label: 'Check-in' }
];
export const PREVIEW_TIP = 'Preview only';

export const preview = $state({ role: null as PreviewRole | null });

export function setPreview(role: PreviewRole | null) {
	preview.role = role;
	writeGuard.on = !!role;
}
export const previewLabel = (r: PreviewRole) => PREVIEW_ROLES.find((x) => x.k === r)!.label;

/**
 * While previewing, disables every write control under `node`: submit buttons, and anything marked `data-write`.
 * Each gets the tooltip "Preview only". Forms can't be submitted either. Undone when the preview ends.
 */
export function previewLock(node: HTMLElement, on: boolean) {
	const SEL = 'button[type="submit"], input[type="submit"], [data-write]';
	let observer: MutationObserver | null = null;

	const lock = () => {
		for (const el of node.querySelectorAll<HTMLButtonElement>(SEL)) {
			if (!el.hasAttribute('data-preview-locked')) el.setAttribute('data-preview-locked', el.disabled ? 'was-disabled' : '');
			if (!el.disabled) el.disabled = true;
			if (el.title !== PREVIEW_TIP) el.title = PREVIEW_TIP;
		}
	};
	const unlock = () => {
		for (const el of node.querySelectorAll<HTMLButtonElement>('[data-preview-locked]')) {
			if (el.getAttribute('data-preview-locked') !== 'was-disabled') el.disabled = false;
			el.removeAttribute('data-preview-locked');
			if (el.title === PREVIEW_TIP) el.removeAttribute('title');
		}
	};
	const block = (ev: Event) => { ev.preventDefault(); ev.stopImmediatePropagation(); };

	const start = () => {
		lock();
		observer = new MutationObserver(lock);
		observer.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
		node.addEventListener('submit', block, true);
	};
	const stop = () => {
		observer?.disconnect();
		observer = null;
		node.removeEventListener('submit', block, true);
		unlock();
	};

	if (on) start();
	return {
		update(next: boolean) { if (next && !observer) start(); else if (!next && observer) stop(); },
		destroy: stop
	};
}
