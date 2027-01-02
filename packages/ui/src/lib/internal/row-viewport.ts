/** The parent of a node, also through a slot and out of a shadow root. */
function getParent(node: Element): Element | null {
	return (
		node.assignedSlot ?? node.parentElement ?? (node.parentNode as ShadowRoot | null)?.host ?? null
	);
}

/** The ancestors that can scroll `element`, the nearest first. The page is always the last one. */
export function getScrollers(element: Element): HTMLElement[] {
	const { body, documentElement, scrollingElement } = element.ownerDocument;
	const page = (scrollingElement ?? documentElement) as HTMLElement;
	const scrollers: HTMLElement[] = [];
	for (let node = getParent(element); node && node !== documentElement; node = getParent(node)) {
		// The page takes the `overflow` of its body, except when it has one of its own.
		if (node === body && getComputedStyle(documentElement).overflow === 'visible') continue;
		if (/auto|scroll|overlay/.test(getComputedStyle(node).overflow)) {
			scrollers.push(node as HTMLElement);
		}
	}
	return [...scrollers.filter((scroller) => scroller !== page), page];
}

export type RowViewport = {
	scroller: HTMLElement;
	/** The first px of the rows that the user can see, from the top of `rows`. Negative above them. */
	top: number;
	height: number;
};

/**
 * The part of `rows`, the element that is as high as all the rows, that the user can see. Content
 * before the rows in the same scroller does not change the answer. A scroller that is as high as
 * its content, such as a wrapper with only `overflow-x`, leaves it to the next one.
 */
export function readRowViewport(rows: HTMLElement, scrollers: HTMLElement[]): RowViewport {
	const page = scrollers[scrollers.length - 1];
	const scroller =
		scrollers.find(({ scrollHeight, clientHeight }) => scrollHeight > clientHeight + 1) ?? page;
	const rect = rows.getBoundingClientRect();
	// A rect has the scale of a `transform`, and the heights of the rows do not.
	const scale = rect.height / rows.offsetHeight || 1;
	const edge =
		scroller === page ? 0 : scroller.getBoundingClientRect().top + scroller.clientTop * scale;
	return {
		scroller,
		top: (edge - rect.top) / scale,
		height: scroller === page ? scroller.clientHeight / scale : scroller.clientHeight
	};
}

/** Calls `update` when the part that `readRowViewport` gives can be different. */
export function watchRowViewport(scrollers: HTMLElement[], update: () => void): () => void {
	const page = scrollers[scrollers.length - 1].ownerDocument;
	const targets: EventTarget[] = [...scrollers.slice(0, -1), page];
	const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
	for (const scroller of scrollers.slice(0, -1)) observer?.observe(scroller);
	for (const target of targets) target.addEventListener('scroll', update, { passive: true });
	page.defaultView?.addEventListener('resize', update);
	return () => {
		observer?.disconnect();
		for (const target of targets) target.removeEventListener('scroll', update);
		page.defaultView?.removeEventListener('resize', update);
	};
}
