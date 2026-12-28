/**
 * The message of a cell, on top of the page. It is a popover, so the grid and the pinned columns cannot cut it.
 * It follows WCAG 1.4.13: the pointer can go on it, it stays, and `Escape` closes it.
 */
export type Bubble = {
	element: HTMLElement;
	/** The cell that the message is for. */
	readonly cell: HTMLElement | undefined;
	show(cell: HTMLElement, text: string): void;
	/** Moves it with its cell, and hides it when the user cannot see the cell. */
	place(): void;
	hide(): void;
};

/**
 * The message is always about an error, so it has the look of a tooltip in the color of errors. A
 * popover has rules of the browser, and these replace them.
 */
export const TIP_CSS =
	':where(.hkg-tip){position:fixed;inset:auto;margin:0;box-sizing:border-box;width:max-content;max-width:min(32em,100vw);overflow:visible;padding:6px 10px;font-size:.875em;font-weight:normal;font-style:normal;line-height:normal;text-align:start;white-space:normal;overflow-wrap:anywhere;background:Canvas;color:#b3261e;color:light-dark(#b3261e,#ff8a80);border:1px solid;border-radius:var(--hkg-radius,6px);box-shadow:0 6px 16px rgb(0 0 0/.2)}';

const GAP = 4;

export function createBubble(root: HTMLElement): Bubble {
	const doc = root.ownerDocument;
	const element = doc.createElement('div');
	element.className = 'hkg-tip';
	element.setAttribute('popover', 'manual');
	// Assistive technology reads the message that the cell or the editor points to.
	element.setAttribute('aria-hidden', 'true');
	let cell: HTMLElement | undefined;
	const open = () => element.matches(':popover-open');
	function hide() {
		cell = undefined;
		if (element.isConnected && open()) element.hidePopover();
	}
	function place() {
		if (!cell) return;
		const box = cell.getBoundingClientRect(),
			grid = root.getBoundingClientRect(),
			head = root.querySelector(':scope>.hkg-space>.hkg-view>.hkg-head'),
			top = Math.max(grid.top + (head?.getBoundingClientRect().height ?? 0), 0),
			view = doc.documentElement,
			bottom = Math.min(grid.bottom, view.clientHeight);
		// The cell went out of the part of the grid that the user sees.
		if (!cell.isConnected || box.bottom <= top + 1 || box.top >= bottom - 1) {
			element.style.visibility = 'hidden';
			return;
		}
		element.style.visibility = '';
		const width = element.offsetWidth,
			height = element.offsetHeight,
			above = box.bottom + height + GAP > bottom && box.top - height - GAP >= 0,
			rtl = doc.defaultView!.getComputedStyle(cell).direction === 'rtl',
			start = rtl ? box.right - width : box.left;
		element.dataset.side = above ? 'top' : 'bottom';
		element.style.top = `${above ? box.top - height - GAP : box.bottom + GAP}px`;
		element.style.left = `${Math.max(0, Math.min(start, view.clientWidth - width))}px`;
	}
	return {
		element,
		get cell() {
			return cell;
		},
		show(next, text) {
			cell = next;
			if (element.textContent !== text) element.textContent = text;
			element.dir = doc.defaultView!.getComputedStyle(next).direction;
			if (!element.isConnected) root.append(element);
			if (!open()) element.showPopover();
			place();
		},
		place,
		hide
	};
}
