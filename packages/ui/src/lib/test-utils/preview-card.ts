// What the tests of the preview card parts share: how to find its parts, and pointer moves.

import { afterEach, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import { focusWithModality } from '../primitives/input-modality.js';

export const trigger = (href: string) =>
	document.querySelector<HTMLAnchorElement>(`a[href="#${href}"]`)!;
export const card = () => document.querySelector<HTMLElement>('[data-preview-card-content]');
/** The name in the open card, or `undefined` when it is closed. */
export const shownName = () =>
	card()?.dataset.state === 'open' ? card()!.querySelector('strong')?.textContent : undefined;
export const button = (name: string) =>
	Array.from(document.querySelectorAll('button')).find((element) => element.textContent === name)!;
export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The middle of an element. */
export function middleOf(element: Element) {
	const { x, y, width, height } = element.getBoundingClientRect();
	return { x: x + width / 2, y: y + height / 2 };
}

/** Sends one pointer event by hand, for the moves that must have an exact place. */
export function point(
	target: EventTarget,
	type: string,
	{ x, y }: { x: number; y: number },
	pointerType = 'mouse'
) {
	const bubbles = type !== 'pointerenter' && type !== 'pointerleave';
	target.dispatchEvent(
		new PointerEvent(type, { bubbles, cancelable: true, clientX: x, clientY: y, pointerType })
	);
}

/**
 * Puts the cursor on an element away from the links before each test, and waits until the card of
 * the last test does not make the next one open at once.
 */
export function restCursor() {
	let rest: HTMLElement;
	beforeEach(async () => {
		rest = document.createElement('div');
		rest.style.cssText = 'position:fixed;right:0;bottom:0;width:10px;height:10px';
		document.body.append(rest);
		await userEvent.hover(rest);
		await wait(320);
	});
	afterEach(() => rest.remove());
	return () => rest;
}

const isWebKit = /AppleWebKit(?!.*Chrome)/.test(navigator.userAgent);

/** `Tab` to the next element. In WebKit, `Tab` goes over the links: this does that step for it. */
export async function tabTo(target: HTMLElement) {
	if (isWebKit && target.matches('a')) focusWithModality(target, 'keyboard');
	else await userEvent.keyboard('{Tab}');
}
