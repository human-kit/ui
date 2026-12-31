import type { SortableKey, SortableMoveDetails, SortableOrientation } from './context.js';

/** The part of a `DOMRect` that the geometry reads. A plain object in the tests. */
export type SortableRect = {
	left: number;
	top: number;
	right: number;
	bottom: number;
	width: number;
	height: number;
};

export type SortablePoint = { x: number; y: number };

/**
 * The index at which a pointer inserts an item: the count of the items whose middle is before the
 * pointer along the axis of the list. The rects are the items without the dragged one, in order.
 * A count, not a search, thus an item that wraps to a new line does not end the loop early.
 */
export function getInsertionIndex(
	point: SortablePoint,
	rects: readonly SortableRect[],
	orientation: SortableOrientation,
	rtl = false
): number {
	let index = 0;
	for (const rect of rects) {
		if (orientation === 'vertical') {
			if (point.y > rect.top + rect.height / 2) index += 1;
		} else {
			const middle = rect.left + rect.width / 2;
			if (rtl ? point.x < middle : point.x > middle) index += 1;
		}
	}
	return index;
}

/**
 * Whether the pointer puts the item after the last one: the pointer is past the middle of the last
 * item, and the center of the dragged item is already on it. A pointer far ahead of the center, on
 * a tall item, would otherwise leave no way to the place before the last item.
 */
export function isPointerPastEnd(
	pointer: SortablePoint,
	center: SortablePoint,
	last: SortableRect,
	orientation: SortableOrientation,
	rtl = false
): boolean {
	if (orientation === 'vertical') {
		if (pointer.x < last.left || pointer.x > last.right) return false;
		return pointer.y > last.top + last.height / 2 && center.y > last.top;
	}
	if (pointer.y < last.top || pointer.y > last.bottom) return false;
	const middle = last.left + last.width / 2;
	return rtl
		? pointer.x < middle && center.x < last.right
		: pointer.x > middle && center.x > last.left;
}

/** A line across the list, in viewport coordinates: where an item lands. */
export type SortableIndicatorGeometry = {
	/** The start of the line, on the horizontal axis. */
	x: number;
	/** The start of the line, on the vertical axis. */
	y: number;
	/** The length of the line, across the axis of the list. */
	size: number;
	orientation: SortableOrientation;
};

/**
 * The line between the item before `index` and the item at `index`: in the middle of the gap
 * between two items, at the edge of the first or the last item, or at the start of an empty
 * list. The rects are the items without the dragged one, in order.
 */
export function getIndicatorGeometry(
	index: number,
	rects: readonly SortableRect[],
	content: SortableRect,
	orientation: SortableOrientation,
	rtl = false
): SortableIndicatorGeometry {
	const before = rects[index - 1];
	const after = rects[index];
	const reference = after ?? before;

	if (orientation === 'vertical') {
		let y = content.top;
		if (before && after) y = (before.bottom + after.top) / 2;
		else if (after) y = after.top;
		else if (before) y = before.bottom;
		return {
			x: reference ? reference.left : content.left,
			y,
			size: reference ? reference.width : content.width,
			orientation
		};
	}

	// The end of an item is its right edge from left to right, and its left edge from right to left.
	const endOf = (rect: SortableRect) => (rtl ? rect.left : rect.right);
	const startOf = (rect: SortableRect) => (rtl ? rect.right : rect.left);
	let x = rtl ? content.right : content.left;
	if (before && after) x = (endOf(before) + startOf(after)) / 2;
	else if (after) x = startOf(after);
	else if (before) x = endOf(before);
	return {
		x,
		y: reference ? reference.top : content.top,
		size: reference ? reference.height : content.height,
		orientation
	};
}

/**
 * The border box of an element in viewport coordinates, without the `transform` of the element
 * itself, also while an animation or a transition changes it. A transform on an element around
 * it still counts, and so do the `translate`, `rotate` and `scale` properties.
 *
 * The computed style holds the matrix of the current frame, thus this takes it out of the rect
 * of the screen. It reads no new layout: the style is up to date after `getBoundingClientRect`.
 */
export function getLayoutRect(
	element: HTMLElement,
	rect: SortableRect = element.getBoundingClientRect()
): SortableRect {
	const { transform, transformOrigin } = getComputedStyle(element);
	if (transform === 'none') return rect;
	const m = new DOMMatrix(transform);
	// A translation keeps the size. A scale or a turn gives the size of the box.
	const moved = m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1;
	const w = moved ? rect.width : element.offsetWidth;
	const h = moved ? rect.height : element.offsetHeight;
	// The middle of the box stays the middle of the rect of the screen. The transform puts it at
	// origin + M(middle - origin) + translation.
	const [ox, oy] = transformOrigin.split(' ').map(parseFloat);
	const rx = w / 2 - ox;
	const ry = h / 2 - oy;
	const left = rect.left + rect.width / 2 - ox - m.a * rx - m.c * ry - m.e;
	const top = rect.top + rect.height / 2 - oy - m.b * rx - m.d * ry - m.f;
	return { left, top, right: left + w, bottom: top + h, width: w, height: h };
}

/** The box inside the padding of an element, in viewport coordinates. */
export function getContentRect(element: HTMLElement): SortableRect {
	const rect = element.getBoundingClientRect();
	const style = getComputedStyle(element);
	const left = rect.left + element.clientLeft + (parseFloat(style.paddingLeft) || 0);
	const top = rect.top + element.clientTop + (parseFloat(style.paddingTop) || 0);
	const right = Math.max(left, rect.right - (parseFloat(style.paddingRight) || 0));
	const bottom = Math.max(top, rect.bottom - (parseFloat(style.paddingBottom) || 0));
	return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function containsPoint(rect: SortableRect, point: SortablePoint): boolean {
	return (
		point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
	);
}

/** The area that two rects share: 0 when they do not touch. */
export function getOverlapArea(a: SortableRect, b: SortableRect): number {
	const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
	const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
	return width > 0 && height > 0 ? width * height : 0;
}

/** The distance from a point to the nearest edge of a rect: 0 when the point is inside. */
export function getRectDistance(rect: SortableRect, point: SortablePoint): number {
	const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
	const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
	return Math.hypot(dx, dy);
}

/**
 * The scroll speed near an edge, in pixels per frame: 0 outside the edge zone, and more as the
 * pointer comes nearer to the edge. A pointer past the edge scrolls at the full speed.
 */
export function getEdgeScrollSpeed(
	position: number,
	start: number,
	end: number,
	zone: number,
	maxSpeed: number
): number {
	const size = end - start;
	// A small container gets a smaller zone, thus its middle never scrolls.
	const edge = Math.min(zone, size / 4);
	if (edge <= 0) return 0;
	if (position < start + edge) {
		return -Math.ceil(maxSpeed * Math.min(1, (start + edge - position) / edge));
	}
	if (position > end - edge) {
		return Math.ceil(maxSpeed * Math.min(1, (position - (end - edge)) / edge));
	}
	return 0;
}

/** Sorts elements in the order of the document. */
export function compareDocumentOrder(a: Node, b: Node): number {
	if (a === b) return 0;
	const position = a.compareDocumentPosition(b);
	if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
	if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
	return 0;
}

/** The key of an item: its `id` field, or the item itself for a string or a number. */
export function defaultGetItemKey(item: unknown): SortableKey {
	if (typeof item === 'string' || typeof item === 'number') return item;
	return (item as { id: SortableKey }).id;
}

/**
 * Applies a move to the arrays of your lists, for a state that you hold yourself. It returns a
 * new record, and it does not change the arrays it receives. The keys of the record are the ids
 * of the lists.
 */
export function applySortableMove<T>(
	lists: Readonly<Record<string, readonly T[]>>,
	move: Pick<SortableMoveDetails, 'itemId' | 'from' | 'to'>,
	getKey: (item: T) => SortableKey = defaultGetItemKey as (item: T) => SortableKey
): Record<string, T[]> {
	const fromKey = String(move.from.listId);
	const toKey = String(move.to.listId);
	const source = lists[fromKey];
	const target = lists[toKey];
	if (!source || !target) return { ...lists } as Record<string, T[]>;
	const sourceIndex = source.findIndex((item) => getKey(item) === move.itemId);
	if (sourceIndex === -1) return { ...lists } as Record<string, T[]>;

	const nextSource = source.slice();
	const [item] = nextSource.splice(sourceIndex, 1);
	const nextTarget = fromKey === toKey ? nextSource : target.slice();
	const index = Math.max(0, Math.min(move.to.index, nextTarget.length));
	nextTarget.splice(index, 0, item);
	return { ...lists, [fromKey]: nextSource, [toKey]: nextTarget } as Record<string, T[]>;
}

/** Whether a target belongs to an interactive element that keeps its own press. */
export function isTextEntryTarget(target: EventTarget | null, boundary: Element): boolean {
	if (!(target instanceof Element)) return false;
	const field = target.closest(
		'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
	);
	return field !== null && boundary.contains(field) && field !== boundary;
}

// What a tap can be for. A nested item is one too, when its own press did not take the finger.
const CONTROLS =
	'a[href],area[href],button,input,label,summary,[tabindex],[role="button"],[role="link"],' +
	'[role="checkbox"],[role="radio"],[role="switch"],[role="tab"],[role="menuitem"],' +
	'[role="menuitemcheckbox"],[role="menuitemradio"]';

/** Whether the press is on a control inside `boundary`, which is the element that starts a drag. */
export function isNestedControl(target: EventTarget | null, boundary: Element): boolean {
	if (!(target instanceof Element)) return false;
	const control = target.closest(CONTROLS);
	return control !== null && control !== boundary && boundary.contains(control);
}
