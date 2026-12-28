/**
 * When each grid starts. The page of the server already shows the rows, so only the grids near the view start with
 * the page. A different one starts when the view comes near it, or when the browser has nothing to do. Thus a page
 * with many grids answers to the user at once.
 */
type Waiting = { host: Element; start: () => void };

/** How far from the view a grid starts, in heights of the view. */
const NEAR = 1;
/** The time with no scroll, and the pause between two grids that nobody sees, in milliseconds. */
const STILL = 300;
const PAUSE = 60;
/** Where the grids that start together are. One read for all of them, because each start changes the page. */
let places: WeakMap<Element, DOMRect> | undefined;
let waiting: Waiting[] = [];
let observer: IntersectionObserver | undefined;
let idle = false;
/** The time of the last scroll. A grid that nobody sees yet does not start while the page moves. */
let moved = -Infinity;
/** The grids that the view comes near to: one in each task, so the page can move between two of them. */
const close: Waiting[] = [];

function next() {
	const one = close.shift();
	if (close.length) setTimeout(next);
	if (one && waiting.includes(one)) begin(one);
}

/** A host with no height of its own has no box (`display: contents`): the first content tells the place. */
const boxOf = (host: HTMLElement): Element =>
	host.style.display === 'contents' ? (host.firstElementChild ?? host) : host;

function placeOf(host: Element) {
	if (!places) {
		places = new WeakMap();
		for (const other of host.ownerDocument.querySelectorAll<HTMLElement>('[data-grid-root]')) {
			const box = boxOf(other);
			places.set(box, box.getBoundingClientRect());
		}
		queueMicrotask(() => (places = undefined));
	}
	return places.get(host) ?? host.getBoundingClientRect();
}

function begin(one: Waiting) {
	waiting = waiting.filter((other) => other !== one);
	observer?.unobserve(one.host);
	one.start();
}

/** One grid for each free moment, so a press or a scroll never waits for more than one of them. */
function whenFree() {
	if (idle || !waiting.length) return;
	idle = true;
	const run = () => {
		idle = false;
		if (waiting[0] && performance.now() - moved > STILL) begin(waiting[0]);
		whenFree();
	};
	setTimeout(() => {
		if (typeof requestIdleCallback === 'function') requestIdleCallback(run);
		else run();
	}, PAUSE);
}

/**
 * Calls `start` now for a grid near the view, and later for a different one. The result of a grid that waits
 * starts it at once, or forgets it.
 */
export function startNear(
	host: HTMLElement,
	start: () => void
): { begin(): void; forget(): void } | undefined {
	const view = host.ownerDocument.defaultView;
	const box = boxOf(host);
	const { top, bottom, width } = placeOf(box);
	const far = view ? NEAR * view.innerHeight : 0;
	// A grid with no place, such as one in a closed tab, starts now: nobody tells when it shows.
	const near = !view || !width || (top < view.innerHeight + far && bottom > -far);
	if (near || typeof IntersectionObserver === 'undefined') {
		start();
		return undefined;
	}
	if (!observer)
		view.addEventListener('scroll', () => (moved = performance.now()), {
			capture: true,
			passive: true
		});
	observer ??= new IntersectionObserver(
		(entries) => {
			const quiet = !close.length;
			for (const entry of entries)
				if (entry.isIntersecting) {
					const one = waiting.find((other) => other.host === entry.target);
					if (one) close.push(one);
				}
			if (quiet && close.length) next();
		},
		{ rootMargin: `${NEAR * 100}% 0px` }
	);
	const one = { host: box, start };
	waiting.push(one);
	observer.observe(box);
	whenFree();
	return {
		begin: () => {
			if (waiting.includes(one)) begin(one);
		},
		forget() {
			waiting = waiting.filter((other) => other !== one);
			observer?.unobserve(box);
		}
	};
}
