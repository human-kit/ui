import type { Action } from 'svelte/action';

/**
 * Makes a box that is wider than its parent scroll inside itself, and shows it.
 *
 * The node gets `data-scroll` while its content is wider than the box (the style
 * sheet turns the horizontal scroll on for that state only: a box that scrolls
 * cuts what sticks out of it, and a box that does not scroll must not). The parent
 * gets `--fade-start` and `--fade-end`, 1 while there is more content past that
 * edge and 0 otherwise. `.scroll-fade-x` in theme.css draws a fade from them, so a
 * reader sees that the box scrolls and in which direction.
 *
 * Put `class="scroll-fade-x"` on the parent and use the action on the scroller.
 */
export const scrollEdgesX: Action<HTMLElement> = (node) => {
	const parent = node.parentElement;

	const update = () => {
		const max = node.scrollWidth - node.clientWidth;
		const scrolls = max > 1;
		node.toggleAttribute('data-scroll', scrolls);
		// The start of a right-to-left box is its right edge.
		const left = Math.abs(node.scrollLeft);
		const rtl = getComputedStyle(node).direction === 'rtl';
		const atStart = left <= 1;
		const atEnd = left >= max - 1;
		const [before, after] = rtl ? [!atEnd, !atStart] : [!atStart, !atEnd];
		parent?.style.setProperty('--fade-start', scrolls && before ? '1' : '0');
		parent?.style.setProperty('--fade-end', scrolls && after ? '1' : '0');
	};

	update();
	node.addEventListener('scroll', update, { passive: true });
	const resizeObserver = new ResizeObserver(update);
	resizeObserver.observe(node);
	// The children change the width of the content without a resize of the box.
	for (const child of node.children) resizeObserver.observe(child);
	// A demo that moves writes a style in each frame, and to measure here is one more layout of the
	// page: it made the movement lose frames on a phone.
	let timer: ReturnType<typeof setTimeout> | undefined;
	const mutationObserver = new MutationObserver(() => {
		timer ??= setTimeout(() => {
			timer = undefined;
			for (const child of node.children) resizeObserver.observe(child);
			update();
		}, 200);
	});
	mutationObserver.observe(node, { childList: true, subtree: true, attributes: true });

	return {
		destroy() {
			node.removeEventListener('scroll', update);
			resizeObserver.disconnect();
			mutationObserver.disconnect();
			clearTimeout(timer);
		}
	};
};
