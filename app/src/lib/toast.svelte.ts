export const toastState = $state({ text: '', on: false, bad: false });
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, bad = false) {
	toastState.text = text;
	toastState.bad = bad;
	toastState.on = true;
	clearTimeout(timer);
	timer = setTimeout(() => (toastState.on = false), bad ? 5000 : 3000);
}
