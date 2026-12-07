// Light, dark or follow the system. The CSS uses light-dark(), so setting color-scheme is enough.
type Mode = 'system' | 'light' | 'dark';
const KEY = 'uwlevents-theme';

export const theme = $state({ mode: 'system' as Mode, dark: false });

let mq: MediaQueryList | null = null;

function apply() {
	const sys = mq?.matches ?? false;
	theme.dark = theme.mode === 'dark' || (theme.mode === 'system' && sys);
	document.documentElement.style.colorScheme = theme.mode === 'system' ? 'light dark' : theme.mode;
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
