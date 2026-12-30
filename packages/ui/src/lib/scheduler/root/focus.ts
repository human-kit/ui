/**
 * The focus of the events: one tab stop for all of them, and the arrow keys between them. It reads
 * the document, thus the order is the order on the screen, also with your own markup around.
 */
import { isRtl } from '../../internal/rtl.js';
import type { SchedulerView } from '../types.js';

const EVENT = '[data-scheduler-event]:not([data-preview])';
const DAY = '[data-scheduler-day]';
const STOPS = `${EVENT},${DAY},[data-scheduler-more]`;

function all(root: Element, selector: string): HTMLElement[] {
	return Array.from(root.querySelectorAll<HTMLElement>(selector));
}

/**
 * Gives `tabindex="0"` to one element, and takes it from the others. `prefer` is that element, or a
 * day of the month view. Without it, the element of before keeps the tab stop while it is there.
 */
export function syncTabStop(root: HTMLElement, prefer?: HTMLElement | number): HTMLElement | null {
	const stops = all(root, STOPS);
	let next: HTMLElement | undefined;
	if (typeof prefer === 'number') {
		const date = new Date(prefer * 86_400_000).toISOString().slice(0, 10);
		next = stops.find((stop) => stop.dataset.schedulerDay === date);
	} else next = prefer;
	next ??=
		stops.find((stop) => stop.tabIndex === 0) ??
		stops.find((stop) => stop.hasAttribute('data-current')) ??
		stops[0];
	for (const stop of stops) {
		const index = stop === next ? 0 : -1;
		if (stop.tabIndex !== index) stop.tabIndex = index;
	}
	return next ?? null;
}

const columnOf = (element: HTMLElement) => Number(element.dataset.column);

/** Moves the focus for a key. Returns `false` when there is no element there. */
export function moveFocus(
	root: HTMLElement,
	from: HTMLElement,
	key: string,
	view: SchedulerView
): boolean {
	const rtl = isRtl(from);
	const x =
		key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : key.match(/^Arrow(Left|Right)$/) ? -1 : 0;
	const y = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
	const edge = key === 'Home' ? 0 : key === 'End' ? -1 : undefined;
	if (!x && !y && edge === undefined) return false;
	const next =
		view === 'month' ? inMonth(root, from, x, y, edge) : inColumns(root, from, x, y, edge, view);
	next?.focus();
	return !!next || (view !== 'month' && (x !== 0 || y !== 0));
}

function inColumns(
	root: HTMLElement,
	from: HTMLElement,
	x: number,
	y: number,
	edge: number | undefined,
	view: SchedulerView
): HTMLElement | undefined {
	const events = all(root, EVENT);
	const column = columnOf(from);
	const same = view === 'agenda' ? events : events.filter((event) => columnOf(event) === column);
	if (edge !== undefined) return same.at(edge);
	if (y) return same[same.indexOf(from) + y];
	if (view === 'agenda') return undefined;

	// The nearest column with an event, and the event of it at the nearest height.
	let target = -1;
	for (const event of events) {
		const distance = (columnOf(event) - column) * x;
		if (distance > 0 && (target < 0 || distance < (target - column) * x)) target = columnOf(event);
	}
	const { top } = from.getBoundingClientRect();
	let nearest: HTMLElement | undefined;
	let best = Infinity;
	for (const event of events) {
		if (columnOf(event) !== target) continue;
		const distance = Math.abs(event.getBoundingClientRect().top - top);
		if (distance < best) [nearest, best] = [event, distance];
	}
	return nearest;
}

function inMonth(
	root: HTMLElement,
	from: HTMLElement,
	x: number,
	y: number,
	edge: number | undefined
): HTMLElement | undefined {
	const days = all(root, DAY);
	const day = from.closest<HTMLElement>(DAY)!;
	const index = days.indexOf(day);
	const week = all(day.parentElement!, DAY);
	if (edge !== undefined) return week.at(edge);
	if (x) return days[index + x];
	// Down goes through the events of the day first, and then to the next week.
	const stops = [day, ...all(day, `${EVENT},[data-scheduler-more]`)];
	const inside = stops[stops.indexOf(from) + y];
	if (inside) return inside;
	const next = days[index + y * week.length];
	return y > 0 || !next ? next : (all(next, `${EVENT},[data-scheduler-more]`).at(-1) ?? next);
}
