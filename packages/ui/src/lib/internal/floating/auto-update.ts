import { getOverflowAncestors, isElement } from './measure.js';
import type { ReferenceElement } from './types.js';

/**
 * Calls `onMove` when the element moves in the viewport without a scroll or a resize, for
 * example when the layout above it changes. An IntersectionObserver whose root is cut to
 * the exact box of the element fires when the element leaves that box.
 */
function observeMove(element: Element, onMove: () => void): () => void {
	let observer: IntersectionObserver | null = null;
	let timeout: ReturnType<typeof setTimeout>;
	const root = element.ownerDocument.documentElement;

	const stop = () => {
		clearTimeout(timeout);
		observer?.disconnect();
		observer = null;
	};

	const watch = (silent: boolean, threshold = 1) => {
		stop();
		const start = element.getBoundingClientRect();
		const { left, top, width, height } = start;
		if (!silent) onMove();
		if (!width || !height) return;

		const insets = [
			top,
			root.clientWidth - (left + width),
			root.clientHeight - (top + height),
			left
		];
		const options = {
			rootMargin: insets.map((inset) => `${-Math.floor(inset)}px`).join(' '),
			threshold: Math.max(0, Math.min(1, threshold)) || 1
		};
		let first = true;
		const onIntersect: IntersectionObserverCallback = (entries) => {
			const ratio = entries[0].intersectionRatio;
			if (ratio !== threshold) {
				if (!first) return watch(false);
				// A clipped anchor has a ratio of 0. The wait prevents a loop of updates.
				if (!ratio) timeout = setTimeout(() => watch(false, 1e-7), 1000);
				else watch(false, ratio);
			}
			if (ratio === 1) {
				// The ratio can be 1 although the element moved. The rects tell.
				const now = element.getBoundingClientRect();
				if (
					now.x !== start.x ||
					now.y !== start.y ||
					now.width !== start.width ||
					now.height !== start.height
				) {
					watch(false);
				}
			}
			first = false;
		};
		try {
			// The document as the root makes the margins apply inside an iframe.
			observer = new IntersectionObserver(onIntersect, { ...options, root: root.ownerDocument });
		} catch {
			observer = new IntersectionObserver(onIntersect, options);
		}
		observer.observe(element);
	};

	watch(true);
	return stop;
}

/**
 * Calls `update` each time the panel can need a new position: an ancestor of the anchor or
 * of the panel scrolls, the window changes its size, the anchor or the panel changes its
 * size, or the anchor moves in the layout. It calls `update` one time at the start.
 * The function that it returns removes all listeners and observers.
 */
export function autoUpdate(
	reference: ReferenceElement,
	floating: HTMLElement,
	update: () => void
): () => void {
	const anchor = isElement(reference) ? reference : reference.contextElement;
	const targets = new Set([
		...(anchor ? getOverflowAncestors(anchor, true) : []),
		...getOverflowAncestors(floating, true)
	]);
	for (const target of targets) {
		target.addEventListener('scroll', update, { passive: true });
		target.addEventListener('resize', update);
	}

	// Safari on iOS moves the offset and the height of the visual viewport when the keyboard comes up, and
	// sends the events with a later frame: a quarter of a second, and seconds on a slow device. The panel
	// has the place of the old values until then. On a phone, a timer reads the numbers for a while after
	// the panel opens, the focus moves or the viewport resizes. At rest there is no timer.
	const view = navigator.maxTouchPoints ? floating.ownerDocument.defaultView?.visualViewport : null;
	const read = () => `${view!.height} ${view!.offsetTop}`;
	let last = view ? read() : '';
	let polls = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const poll = () => {
		const now = read();
		if (now !== last) {
			last = now;
			polls = 50;
			update();
		}
		timer = polls-- > 0 ? setTimeout(poll, 50) : undefined;
	};
	const wake = () => {
		polls = 50;
		timer ??= setTimeout(poll, 50);
	};
	if (view) {
		view.addEventListener('resize', wake);
		floating.ownerDocument.addEventListener('focusin', wake, true);
		wake();
	}

	const stopMove =
		anchor && typeof IntersectionObserver === 'function' ? observeMove(anchor, update) : null;

	let frame = -1;
	let resizes: ResizeObserver | null = null;
	if (typeof ResizeObserver === 'function') {
		resizes = new ResizeObserver(([entry]) => {
			if (entry && entry.target === anchor && resizes) {
				// The panel can change its size after the anchor does, as a result of the update.
				// A frame without the observer on the panel prevents a loop.
				resizes.unobserve(floating);
				cancelAnimationFrame(frame);
				frame = requestAnimationFrame(() => resizes?.observe(floating));
			}
			update();
		});
		if (anchor) resizes.observe(anchor);
		resizes.observe(floating);
	}

	update();

	return () => {
		for (const target of targets) {
			target.removeEventListener('scroll', update);
			target.removeEventListener('resize', update);
		}
		view?.removeEventListener('resize', wake);
		floating.ownerDocument.removeEventListener('focusin', wake, true);
		clearTimeout(timer);
		stopMove?.();
		cancelAnimationFrame(frame);
		resizes?.disconnect();
		resizes = null;
	};
}
