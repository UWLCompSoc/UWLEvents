/**
 * Fades the edge of a horizontally scrolling row (segmented tabs, chip rows) on the side where more
 * content is hidden, so people can tell it scrolls. Adds `fade-l` / `fade-r` classes; the CSS
 * in app.css turns them into a mask. Nothing changes when the row fits.
 */
export function scrollFade(node: HTMLElement) {
	const update = () => {
		const max = node.scrollWidth - node.clientWidth;
		node.classList.toggle('fade-l', max > 1 && node.scrollLeft > 1);
		node.classList.toggle('fade-r', max > 1 && node.scrollLeft < max - 1);
	};
	// Keep the selected button in view, e.g. "Past" on a narrow phone.
	const reveal = () => {
		const on = node.querySelector<HTMLElement>('[aria-pressed="true"], [aria-selected="true"], [aria-current="page"]');
		if (on && node.scrollWidth > node.clientWidth) {
			const l = on.offsetLeft - node.offsetLeft;
			if (l < node.scrollLeft || l + on.offsetWidth > node.scrollLeft + node.clientWidth) node.scrollLeft = l - 24;
		}
		update();
	};
	const ro = new ResizeObserver(update);
	ro.observe(node);
	node.addEventListener('scroll', update, { passive: true });
	node.addEventListener('click', () => requestAnimationFrame(reveal));
	requestAnimationFrame(reveal);
	return {
		destroy() {
			ro.disconnect();
			node.removeEventListener('scroll', update);
		}
	};
}
