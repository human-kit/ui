/**
 * Calls `open` for the body or header cell under a pointer that rests, under a finger that taps or holds, or with
 * the focus of the keyboard, and `close` when it goes. The tooltips and the notes use it.
 */
const DELAY = 450;

export function watchCells(
	root: HTMLElement,
	signal: AbortSignal,
	open: (cell: HTMLElement) => void,
	close: () => void
) {
	let cell: HTMLElement | null = null;
	let timer = 0;
	const doc = root.ownerDocument;
	const of = (target: EventTarget | null) => {
		const found = (target as Element | null)?.closest?.<HTMLElement>('.hkg-c[data-column]');
		return found && found.closest('.hkg') === root ? found : null;
	};
	const over = (next: HTMLElement | null, delay: number) => {
		if (next === cell) return;
		clearTimeout(timer);
		if (cell) close();
		cell = next;
		if (next) timer = window.setTimeout(() => next.isConnected && open(next), delay);
	};
	const options = { signal };
	root.addEventListener(
		'pointerover',
		(e) => e.pointerType !== 'touch' && over(of(e.target), DELAY),
		options
	);
	// A finger "leaves" when it lifts: what a hold opened stays until the next press.
	root.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && over(null, 0), options);
	root.addEventListener(
		'focusin',
		(e) => {
			const next = of(e.target);
			if (next?.matches(':focus-visible')) over(next, 0);
		},
		options
	);
	root.addEventListener('focusout', () => over(null, 0), options);
	root.addEventListener(
		'pointerdown',
		(e) => {
			over(null, 0);
			const next = e.pointerType === 'touch' ? of(e.target) : null;
			if (!next) return;
			// A finger that holds. A move or a release ends it.
			over(next, DELAY);
			const stop = () => over(null, 0);
			for (const type of ['pointerup', 'pointercancel'])
				doc.addEventListener(type, () => clearTimeout(timer), { once: true, signal });
			root.addEventListener('scroll', stop, { once: true, signal });
		},
		options
	);
	// A tap shows it too: a finger that holds opens the menu of the cell, if the grid has one. A tap on a title sorts.
	root.addEventListener(
		'click',
		(e) => {
			const next = (e as PointerEvent).pointerType === 'touch' ? of(e.target) : null;
			if (!next || next.closest('[role="columnheader"]')) return;
			over(null, 0);
			over(next, 0);
		},
		options
	);
	root.addEventListener('scroll', () => over(null, 0), { signal, passive: true });
	root.addEventListener('keydown', (e) => e.key === 'Escape' && over(null, 0), options);
}
