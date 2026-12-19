import type { Frame, Rect, ReferenceElement, State } from './types.js';

type Size = { width: number; height: number; rounded: boolean };

const ROOT_NODE = /^(html|body|#document)$/;
const CLIPS = /auto|scroll|overlay|hidden|clip/;
const WILL_CHANGE = /transform|translate|scale|rotate|perspective|filter/;
const CONTAIN = /paint|layout|strict|content/;
// A scrollbar leaves 15px to 18px. A larger number comes from unusual styles, not from a scrollbar.
const SCROLLBAR_MAX = 25;

const styleOf = (element: Element) => getComputedStyle(element);
const nameOf = (node: Node) => node.nodeName.toLowerCase();
const isRoot = (node: Node) => ROOT_NODE.test(nameOf(node));
const isHTML = (value: unknown): value is HTMLElement => value instanceof HTMLElement;
const isSet = (value: string | undefined) => !!value && value !== 'none';
const isStatic = (element: Element) => styleOf(element).position === 'static';

let webkit: boolean | undefined;
/** WebKit gives the rects of a pinch-zoomed page against the layout viewport. */
function isWebKit(): boolean {
	return (webkit ??=
		typeof CSS !== 'undefined' && !!CSS.supports?.('-webkit-backdrop-filter', 'none'));
}

/** The parent in the flat tree: a slotted node goes to its slot, a shadow root to its host. */
function parentOf(node: Node): Node {
	if (nameOf(node) === 'html') return node;
	const parent =
		(node as Element).assignedSlot || node.parentNode || node.ownerDocument!.documentElement;
	return parent.nodeType === 11 ? (parent as ShadowRoot).host : parent;
}

function clipsOverflow(element: Element): boolean {
	const { overflow, overflowX, overflowY, display } = styleOf(element);
	return (
		CLIPS.test(overflow + overflowY + overflowX) && display !== 'inline' && display !== 'contents'
	);
}

/** True when the element is in the top layer: an open popover or a modal dialog. */
export function isTopLayer(element: Element): boolean {
	for (const selector of [':popover-open', ':modal']) {
		try {
			if (element.matches(selector)) return true;
		} catch {
			// The browser does not know the selector.
		}
	}
	return false;
}

/** True when the element is the containing block of its fixed and absolute descendants. */
function isContainingBlock(css: CSSStyleDeclaration): boolean {
	return (
		isSet(css.transform) ||
		isSet(css.translate) ||
		isSet(css.scale) ||
		isSet(css.rotate) ||
		isSet(css.perspective) ||
		(!isWebKit() && (isSet(css.backdropFilter) || isSet(css.filter))) ||
		WILL_CHANGE.test(css.willChange || '') ||
		CONTAIN.test(css.contain || '')
	);
}

function containingBlockOf(element: Element): HTMLElement | null {
	let node = parentOf(element);
	while (isHTML(node) && !isRoot(node)) {
		if (isContainingBlock(styleOf(node))) return node;
		if (isTopLayer(node)) return null;
		node = parentOf(node);
	}
	return null;
}

function rawOffsetParent(element: Element): HTMLElement | null {
	if (!isHTML(element) || styleOf(element).position === 'fixed') return null;
	const parent = element.offsetParent as HTMLElement | null;
	// Some browsers give <html> when it is not static. The maths needs <body>.
	return parent === element.ownerDocument.documentElement ? element.ownerDocument.body : parent;
}

/**
 * The element that the `left` and `top` of the element are measured from. `null` is the
 * window.
 */
export function offsetParentOf(element: HTMLElement): HTMLElement | null {
	if (isTopLayer(element)) return null;
	let parent = rawOffsetParent(element);
	while (parent && /^(table|td|th)$/.test(nameOf(parent)) && isStatic(parent)) {
		parent = rawOffsetParent(parent);
	}
	if (parent && isRoot(parent) && isStatic(parent) && !isContainingBlock(styleOf(parent))) {
		return null;
	}
	return parent || containingBlockOf(element);
}

/** The size from the styles: a transform does not change it. */
export function sizeOf(element: Element): Size {
	const css = styleOf(element);
	let width = parseFloat(css.width) || 0;
	let height = parseFloat(css.height) || 0;
	const offsetWidth = isHTML(element) ? element.offsetWidth : width;
	const offsetHeight = isHTML(element) ? element.offsetHeight : height;
	// The styles give the content box when `box-sizing` is `content-box`.
	const rounded = Math.round(width) !== offsetWidth || Math.round(height) !== offsetHeight;
	if (rounded) {
		width = offsetWidth;
		height = offsetHeight;
	}
	return { width, height, rounded };
}

/** How much the transforms of the ancestors scale the element. */
function scaleOf(element: Element): { x: number; y: number } {
	if (!isHTML(element)) return { x: 1, y: 1 };
	const rect = element.getBoundingClientRect();
	const { width, height, rounded } = sizeOf(element);
	const x = (rounded ? Math.round(rect.width) : rect.width) / width;
	const y = (rounded ? Math.round(rect.height) : rect.height) / height;
	return { x: x && Number.isFinite(x) ? x : 1, y: y && Number.isFinite(y) ? y : 1 };
}

/**
 * The offset between the edge of <html> and the viewport. It is not zero when the scrollbar
 * of the page is on the left.
 */
function scrollbarX(html: Element): number {
	return html.getBoundingClientRect().left + html.scrollLeft;
}

/** Reads the geometry of the offset parent of the panel. */
function readFrame(floating: HTMLElement): Frame {
	const parent = offsetParentOf(floating);
	const html = floating.ownerDocument.documentElement;
	if (!parent) {
		const viewport = isWebKit() ? window.visualViewport : null;
		return {
			sx: 1,
			sy: 1,
			sl: 0,
			st: 0,
			ox: scrollbarX(html),
			oy: 0,
			vx: viewport ? viewport.offsetLeft : 0,
			vy: viewport ? viewport.offsetTop : 0
		};
	}
	const scale = scaleOf(parent);
	const rect = parent.getBoundingClientRect();
	// The scroll of <body> is the scroll of the page, unless <html> is a scroll container itself.
	const scrolls = nameOf(parent) !== 'body' || clipsOverflow(html);
	return {
		sx: scale.x,
		sy: scale.y,
		sl: scrolls ? parent.scrollLeft : 0,
		st: scrolls ? parent.scrollTop : 0,
		ox: rect.left / scale.x + parent.clientLeft,
		oy: rect.top / scale.y + parent.clientTop,
		vx: 0,
		vy: 0,
		left: rect.left + parent.clientLeft,
		top: rect.top + parent.clientTop
	};
}

export function frameOf(state: State): Frame {
	return (state.frame ??= readFrame(state.floating));
}

/** Measures the anchor in the coordinates of the panel, and the size of the panel. */
export function measure(state: Pick<State, 'reference' | 'floating' | 'frame'>): State['rects'] {
	const frame = (state.frame ??= readFrame(state.floating));
	const rect = (state.reference as ReferenceElement).getBoundingClientRect();
	const { width, height } = sizeOf(state.floating);
	return {
		reference: {
			x: (rect.left + frame.vx) / frame.sx + frame.sl - frame.ox,
			y: (rect.top + frame.vy) / frame.sy + frame.st - frame.oy,
			width: rect.width / frame.sx,
			height: rect.height / frame.sy
		},
		floating: { x: 0, y: 0, width, height }
	};
}

/** Converts a rect in the coordinates of the panel to viewport coordinates. */
export function toViewport(frame: Frame, rect: Rect): Rect {
	if (frame.left === undefined) return rect;
	return {
		x: rect.x * frame.sx - frame.sl * frame.sx + frame.left,
		y: rect.y * frame.sy - frame.st * frame.sy + frame.top!,
		width: rect.width * frame.sx,
		height: rect.height * frame.sy
	};
}

/** The ancestors that scroll or clip, then the window and its visual viewport. */
export function getOverflowAncestors(node: Node): Array<Element | Window | VisualViewport> {
	const list: Array<Element | Window | VisualViewport> = [];
	let current = parentOf(node);
	while (!isRoot(current)) {
		if (isHTML(current) && clipsOverflow(current)) list.push(current);
		current = parentOf(current);
	}
	const body = node.ownerDocument!.body;
	list.push(window);
	if (window.visualViewport) list.push(window.visualViewport);
	if (clipsOverflow(body)) list.push(body);
	return list;
}

function hasFixedAncestor(element: Element, stop: Node): boolean {
	let node = parentOf(element);
	while (node !== stop && node instanceof Element && !isRoot(node)) {
		if (styleOf(node).position === 'fixed') return true;
		node = parentOf(node);
	}
	return false;
}

/**
 * The ancestors that clip the element. An ancestor that scrolls does not clip a fixed or an
 * absolute element, unless it is, or is inside, the containing block of that element.
 */
function clippingAncestorsOf(element: Element): Element[] {
	let result = getOverflowAncestors(element).filter(
		(ancestor): ancestor is Element => ancestor instanceof Element && nameOf(ancestor) !== 'body'
	);
	const fixed = styleOf(element).position === 'fixed';
	let containingStyle: CSSStyleDeclaration | null = null;
	let node = fixed ? parentOf(element) : element;

	while (node instanceof Element && !isRoot(node)) {
		const current = node;
		const css = styleOf(current);
		const containing = isContainingBlock(css);
		if (!containing && css.position === 'fixed') containingStyle = null;
		const drop = fixed
			? !containing && !containingStyle
			: (!containing &&
					css.position === 'static' &&
					!!containingStyle &&
					(containingStyle.position === 'absolute' || containingStyle.position === 'fixed')) ||
				(clipsOverflow(current) && !containing && hasFixedAncestor(element, current));
		if (drop) result = result.filter((ancestor) => ancestor !== current);
		else containingStyle = css;
		node = parentOf(current);
	}
	return result;
}

/** The part of the page that the user sees. */
function viewportRect(element: Element): Rect {
	const html = element.ownerDocument.documentElement;
	const body = element.ownerDocument.body;
	const viewport = window.visualViewport;
	let width = html.clientWidth;
	let height = html.clientHeight;
	let x = 0;
	let y = 0;
	if (viewport) {
		width = viewport.width;
		height = viewport.height;
		x = viewport.offsetLeft;
		y = viewport.offsetTop;
	}
	const scrollbar = scrollbarX(html);
	if (scrollbar <= 0) {
		// `scrollbar-gutter: stable` on a page that does not scroll makes <html> narrower, and
		// `clientWidth` does not show that.
		const css = styleOf(body);
		const margin =
			element.ownerDocument.compatMode === 'CSS1Compat'
				? parseFloat(css.marginLeft) + parseFloat(css.marginRight) || 0
				: 0;
		const gutter = Math.abs(html.clientWidth - body.clientWidth - margin);
		if (gutter <= SCROLLBAR_MAX) width -= gutter;
	} else if (scrollbar <= SCROLLBAR_MAX) {
		// The scrollbar is on the left.
		width += scrollbar;
	}
	return { x, y, width, height };
}

/** The padding box of an element, without its scrollbars. */
function innerRect(element: Element): Rect {
	const rect = element.getBoundingClientRect();
	const scale = scaleOf(element);
	return {
		x: (rect.left / scale.x + element.clientLeft) * scale.x,
		y: (rect.top / scale.y + element.clientTop) * scale.y,
		width: element.clientWidth * scale.x,
		height: element.clientHeight * scale.y
	};
}

/**
 * The area in which the panel is visible, in viewport coordinates: the viewport, cut by the
 * boundary, or by each ancestor that clips the panel when there is no boundary.
 */
export function clippingRect(state: State, boundary?: Element | null): Rect {
	const key = boundary || null;
	let clip = state.clips.get(key);
	if (!clip) {
		const { floating } = state;
		const elements = key
			? [key]
			: isTopLayer(floating)
				? []
				: (state.ancestors ??= clippingAncestorsOf(floating));
		const viewport = viewportRect(floating);
		let top = viewport.y;
		let left = viewport.x;
		let right = viewport.x + viewport.width;
		let bottom = viewport.y + viewport.height;
		for (const element of elements) {
			const rect = innerRect(element);
			top = Math.max(rect.y, top);
			left = Math.max(rect.x, left);
			right = Math.min(rect.x + rect.width, right);
			bottom = Math.min(rect.y + rect.height, bottom);
		}
		clip = { x: left, y: top, width: right - left, height: bottom - top };
		state.clips.set(key, clip);
	}
	return clip;
}
