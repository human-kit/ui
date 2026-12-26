// What the tests of the navigation menu parts share: how to find its parts, and pointer moves.

import { afterEach, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import { focusWithModality } from '../primitives/input-modality.js';

const byText = (selector: string, text: string) =>
	Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
		(element) => element.textContent?.trim() === text
	)!;

export const trigger = (name: string) => byText('[data-navigation-menu-trigger]', name);
export const link = (name: string) => byText('[data-navigation-menu-link]', name);
export const viewport = () =>
	document.querySelector<HTMLElement>('[data-navigation-menu-viewport]')!;
/** The names of the open panels, by their trigger. */
export const openNames = () =>
	Array.from(document.querySelectorAll('[data-navigation-menu-trigger][aria-expanded="true"]')).map(
		(element) => element.textContent?.trim()
	);
export const panelOf = (name: string) =>
	document.getElementById(trigger(name).getAttribute('aria-controls') ?? '');
export const isShown = (element: Element | null | undefined) =>
	!!element && element.getClientRects().length > 0;
export const focusedText = () => document.activeElement?.textContent?.trim();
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

/** Puts the cursor on an element away from the menu before each test: it stays where it was. */
export function restCursor() {
	let rest: HTMLElement;
	beforeEach(async () => {
		rest = document.createElement('div');
		rest.style.cssText = 'position:fixed;right:0;bottom:0;width:10px;height:10px';
		document.body.append(rest);
		await userEvent.hover(rest);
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
