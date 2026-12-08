// Light, dark or follow the system. Explicit data-theme tokens keep both modes consistent.
type Mode = 'system' | 'light' | 'dark';
const KEY = 'uwlevents-theme';

export const theme = $state({ mode: 'system' as Mode, dark: false });

let mq: MediaQueryList | null = null;

function apply() {
	const sys = mq?.matches ?? false;
	theme.dark = theme.mode === 'dark' || (theme.mode === 'system' && sys);
	document.documentElement.dataset.theme = theme.dark ? 'dark' : 'light';
	document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light';
}

export function initTheme() {
	mq = matchMedia('(prefers-color-scheme: dark)');
	mq.addEventListener('change', apply);
	const saved = localStorage.getItem(KEY);
	theme.mode = saved === 'light' || saved === 'dark' ? saved : 'system';
	apply();
}

export function toggleTheme() {
	theme.mode = theme.dark ? 'light' : 'dark';
	localStorage.setItem(KEY, theme.mode);
	apply();
}
