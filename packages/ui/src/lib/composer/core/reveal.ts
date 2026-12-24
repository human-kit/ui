import type { EditorView } from '../../internal/editor/view/index.js';

/** The height that an on-screen keyboard takes at least. The bars of a browser take less. */
const KEYBOARD_HEIGHT = 120;

/**
 * Keeps the end of the composer visible, such as a line of tools below the text. The editor and
 * the browser scroll only the caret into view.
 *
 * Call `reveal` after a change by the user. It also runs when an on-screen keyboard opens. It
 * scrolls down by the smallest distance, and never so far that the caret goes away.
 */
export function watchEnd(view: EditorView) {
	const { ownerDocument: doc } = view.dom;
	const page = doc.defaultView!;
	const viewport = page.visualViewport;
	const root = view.dom.closest('[data-composer-root]') ?? view.dom;
	const getEnd = () => root.getBoundingClientRect().bottom;
	let seen: number | undefined;

	function reveal() {
		// Most keys do not move the end: they need no more work.
		if (!view.hasFocus() || getEnd() === seen) return;
		// iOS adds the scroll of the viewport to `scrollY` and to `offsetTop`, Android only to the last.
		const first = viewport ? viewport.pageTop - page.scrollY : 0;
		const last = first + (viewport?.height ?? page.innerHeight);
		// A scroll does not change the distance from the caret to the end.
		const below = getEnd() - view.coordsAtPos(view.state.selection.head).top;
		const show = (area: Element | Window, top: number, bottom: number) => {
			const more = Math.min(getEnd() - bottom, bottom - top - below);
			if (more > 0) area.scrollBy({ top: more, behavior: 'instant' });
		};
		let area = root.parentElement;
		for (; area && area !== doc.scrollingElement; area = area.parentElement) {
			const { overflowY, position } = getComputedStyle(area);
			if (/auto|scroll/.test(overflowY) && area.scrollHeight > area.clientHeight) {
				const { top } = area.getBoundingClientRect();
				// The keyboard can cover a part of the area.
				show(area, Math.max(top, first), Math.min(top + area.clientHeight, last));
			}
			if (position === 'fixed') break;
		}
		if (area === doc.scrollingElement) show(page, first, last);
		seen = getEnd();
	}

	const getHeight = () => viewport!.height * viewport!.scale;
	let full = viewport ? getHeight() : 0;
	const resize = () => {
		const height = getHeight();
		if (full - height > KEYBOARD_HEIGHT) {
			// Once for each time that it opens: the user can scroll after that.
			full = seen = 0;
			reveal();
		} else full = Math.max(full, height);
	};
	viewport?.addEventListener('resize', resize);
	return { reveal, destroy: () => viewport?.removeEventListener('resize', resize) };
}
