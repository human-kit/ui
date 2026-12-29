import { tick } from 'svelte';

export type Point = { x: number; y: number };

export function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.querySelector<T>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

export function queryTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

export function center(element: Element, dx = 0, dy = 0): Point {
	const rect = element.getBoundingClientRect();
	return { x: rect.left + rect.width / 2 + dx, y: rect.top + rect.height / 2 + dy };
}

/** A point a little below the middle of an element: a drop there lands after it. */
export function below(element: Element): Point {
	const rect = element.getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.75 };
}

/** A point a little above the middle of an element: a drop there lands before it. */
export function above(element: Element): Point {
	const rect = element.getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.25 };
}

/**
 * Whether the page paints `node` on top at a point. An overlay of a drag is inert and takes no
 * pointer, and a hit test skips such an element, thus both are off for the read.
 */
export function isPaintedOnTop(node: HTMLElement, point: Point): boolean {
	const style = node.getAttribute('style') ?? '';
	const inert = node.hasAttribute('inert');
	node.removeAttribute('inert');
	node.style.pointerEvents = 'auto';
	const hit = document.elementFromPoint(point.x, point.y);
	node.setAttribute('style', style);
	node.toggleAttribute('inert', inert);
	return node.contains(hit);
}

export type PointerOptions = { pointerType?: string; pointerId?: number; target?: Element };

export function firePointer(
	target: Element,
	type: string,
	point: Point,
	{ pointerType = 'mouse', pointerId = 1 }: PointerOptions = {}
): PointerEvent {
	const event = new PointerEvent(type, {
		clientX: point.x,
		clientY: point.y,
		pointerId,
		pointerType,
		isPrimary: true,
		button: 0,
		buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
		bubbles: true,
		cancelable: true,
		composed: true
	});
	target.dispatchEvent(event);
	return event;
}

/** Presses `source`, moves past the threshold, and moves to `point`. The drag stays open. */
export async function startDrag(source: Element, point: Point, options: PointerOptions = {}) {
	const start = center(source);
	firePointer(source, 'pointerdown', start, options);
	firePointer(source, 'pointermove', { x: start.x, y: start.y + 8 }, options);
	firePointer(source, 'pointermove', point, options);
	await tick();
}

/**
 * Presses `source` at `grab`, a point from its top left corner, and moves the item until that
 * corner is at `corner`. The drag stays open. It gives a function that moves the corner again.
 */
export async function startDragAt(
	source: Element,
	grab: Point,
	corner: Point,
	options: PointerOptions = {}
) {
	const rect = source.getBoundingClientRect();
	const start = { x: rect.left + grab.x, y: rect.top + grab.y };
	firePointer(source, 'pointerdown', start, options);
	firePointer(source, 'pointermove', { x: start.x, y: start.y + 8 }, options);
	const moveTo = async (next: Point) => {
		firePointer(source, 'pointermove', { x: next.x + grab.x, y: next.y + grab.y }, options);
		await tick();
	};
	await moveTo(corner);
	return moveTo;
}

/** A whole drag from `source` to `point`, with a release there. */
export async function dragTo(source: Element, point: Point, options: PointerOptions = {}) {
	await startDrag(source, point, options);
	firePointer(source, 'pointerup', point, options);
	await tick();
}

export function order(): { first: string[]; second: string[] } {
	return JSON.parse(byTestId('order').textContent ?? '{}');
}

export function liveRegionText(): string {
	return document.querySelector('[data-live-announcer]')?.textContent ?? '';
}

export function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}
