import { expect, vi } from 'vitest';
import { nextFrame } from './motion-frames.js';
import type { CarouselContext } from '../carousel/types.js';

export { nextFrame };

export type Log = {
	changes: [number, string][];
	ends: number[];
	clicks: number;
	context?: CarouselContext;
};
export const newLog = (): Log => ({ changes: [], ends: [], clicks: 0 });

export const byTestId = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.querySelector<T>(`[data-testid="${id}"]`)!;
export const viewport = () => byTestId('viewport');
export const slide = (id: string) => document.querySelector<HTMLElement>(`[data-slide="${id}"]`)!;
export const slides = () => [...document.querySelectorAll<HTMLElement>('[data-slide]')];
export const current = () =>
	document.querySelector<HTMLElement>('[data-slide][data-current]')?.dataset.slide;

/** Where the start edge of a slide is, from the start edge of the viewport, in the axis. */
export function startOf(id: string, port = viewport()): number {
	const box = port.getBoundingClientRect();
	const item = slide(id).getBoundingClientRect();
	// `|| 0`: a small negative number rounds to -0.
	if (port.dataset.orientation === 'vertical') return Math.round(item.top - box.top) || 0;
	const rtl = getComputedStyle(port).direction === 'rtl';
	return Math.round(rtl ? box.right - item.right : item.left - box.left) || 0;
}

/** The slides that the viewport shows, in the order of the screen. */
export function inPort(port = viewport()): string[] {
	const vertical = port.dataset.orientation === 'vertical';
	const box = port.getBoundingClientRect();
	const length = vertical ? box.height : box.width;
	return [...port.querySelectorAll<HTMLElement>(':scope > [data-slide]')]
		.map((element) => ({ id: element.dataset.slide!, element }))
		.map(({ id }) => ({ id, start: startOf(id, port) }))
		.filter(({ id, start }) => {
			const item = slide(id).getBoundingClientRect();
			return start < length - 1 && start + (vertical ? item.height : item.width) > 1;
		})
		.sort((a, b) => a.start - b.start)
		.map(({ id }) => id);
}

const offset = (port: HTMLElement) => [port.scrollLeft, port.scrollTop].join();

/** Waits until the slides do not move, and the carousel gave the scroll snap back. */
export async function atRest(port = viewport()) {
	await expect
		.poll(
			async () => {
				const before = offset(port);
				// Without `snap`, only the time tells: it is longer than the wait of the carousel.
				const free = port.style.scrollSnapType === 'none';
				for (let count = 0; count < (free ? 20 : 4); count++) {
					await nextFrame();
					if (offset(port) !== before) return false;
				}
				return free === (port.style.scrollSnapType === 'none');
			},
			{ timeout: 8000 }
		)
		.toBe(true);
}

/**
 * Waits until a slide has its start edge there. After a finger or a wheel, the snap of the browser
 * can start some frames later, and until then the slides do not move: `atRest` alone is too soon.
 */
export async function arrive(id: () => string, start = 0, port = viewport()) {
	await expect.poll(() => Math.abs(startOf(id(), port) - start), { timeout: 8000 }).toBeLessThan(2);
	await atRest(port);
}

/** Expects a slide at rest, with its start edge at a distance from the edge of the viewport. */
export async function expectAt(id: string, start = 0, port = viewport()) {
	await expect.poll(() => current(), { timeout: 8000 }).toBe(id);
	await arrive(() => id, start, port);
	expect(Math.abs(startOf(id, port) - start), `${id} is at ${startOf(id, port)}`).toBeLessThan(2);
}

type PointerInit = {
	x: number;
	y?: number;
	pointerType?: string;
	target?: Element;
	buttons?: number;
};

export function pointer(
	type: string,
	{ x, y = 50, pointerType = 'mouse', target, buttons }: PointerInit
) {
	const event = new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		composed: true,
		// Not the one of the real mouse: WebKit sends moves of it when the page changes.
		pointerId: 77,
		pointerType,
		isPrimary: true,
		button: type === 'pointermove' ? -1 : 0,
		buttons: buttons ?? (type === 'pointerup' ? 0 : 1),
		clientX: x,
		clientY: y
	});
	(target ?? viewport()).dispatchEvent(event);
	return event;
}

/** Presses, and moves the mouse by a distance in steps of one frame. It does not release. */
export async function dragBy(
	x: number,
	{
		y = 0,
		steps = 5,
		target,
		port = viewport()
	}: { y?: number; steps?: number; target?: Element; port?: HTMLElement } = {}
) {
	const box = port.getBoundingClientRect();
	const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	const at = target ?? port;
	pointer('pointerdown', { ...from, target: at });
	// The first move only passes the threshold of the drag, thus the distance is exact.
	const first = { x: Math.sign(x) * 5, y: Math.sign(y) * 5 };
	pointer('pointermove', { x: from.x + first.x, y: from.y + first.y, target: at });
	let last = from;
	for (let step = 1; step <= steps; step++) {
		await nextFrame();
		last = {
			x: from.x + first.x + (x * step) / steps,
			y: from.y + first.y + (y * step) / steps
		};
		pointer('pointermove', { ...last, target: at });
	}
	return { ...last, target: at };
}

/** Waits until the pointer has no speed any more, then releases it. */
export async function release(at: { x: number; y: number; target: Element }, rest = true) {
	if (rest) await new Promise((resolve) => setTimeout(resolve, 130));
	pointer('pointerup', at);
}

/**
 * A fast drag, with the release in it. The clock is a fake one: the speed of a flick must not
 * depend on the speed of the machine.
 */
export function flick(x: number, { y = 0, steps = 3, port = viewport() } = {}) {
	const box = port.getBoundingClientRect();
	const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	let time = performance.now();
	const clock = vi.spyOn(performance, 'now').mockImplementation(() => time);
	pointer('pointerdown', { ...from, target: port });
	pointer('pointermove', {
		x: from.x + Math.sign(x) * 5,
		y: from.y + Math.sign(y) * 5,
		target: port
	});
	let last = from;
	for (let step = 1; step <= steps; step++) {
		time += 16;
		last = {
			x: from.x + Math.sign(x) * 5 + (x * step) / steps,
			y: from.y + Math.sign(y) * 5 + (y * step) / steps
		};
		pointer('pointermove', { ...last, target: port });
	}
	pointer('pointerup', { ...last, target: port });
	clock.mockRestore();
}
