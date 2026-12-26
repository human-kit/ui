// What the tests of the menubar parts share: how to find its parts, and a tap.

import { afterEach, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';

export const bar = () => document.querySelector<HTMLElement>('[role="menubar"]')!;
export const trigger = (name: string) =>
	Array.from(bar().querySelectorAll<HTMLElement>('[data-menubar-trigger]')).find(
		(element) => element.textContent?.trim() === name
	)!;
/** The names of the open menus, a submenu included. */
export const openNames = () =>
	Array.from(document.querySelectorAll('[role="menuitem"][aria-expanded="true"]')).map((element) =>
		element.textContent?.trim()
	);
export const focusedText = () => document.activeElement?.textContent?.trim();
export const panels = () => document.querySelectorAll('[role="menu"][data-state="open"]');
export const tabStops = () =>
	Array.from(bar().querySelectorAll('[tabindex="0"]')).map((element) =>
		element.textContent?.trim()
	);

export function tap(element: HTMLElement) {
	const rect = element.getBoundingClientRect();
	const init = {
		bubbles: true,
		cancelable: true,
		clientX: rect.x + 5,
		clientY: rect.y + 5,
		pointerType: 'touch',
		pointerId: 9,
		detail: 1
	};
	element.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
	element.dispatchEvent(new PointerEvent('pointerdown', init));
	element.dispatchEvent(new PointerEvent('pointerup', init));
	if (element.dispatchEvent(new MouseEvent('mousedown', init))) element.focus();
	element.dispatchEvent(new MouseEvent('mouseup', init));
	element.dispatchEvent(new PointerEvent('click', init));
}

/** Puts the cursor on an element away from the menubar before each test: it stays where it was. */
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
