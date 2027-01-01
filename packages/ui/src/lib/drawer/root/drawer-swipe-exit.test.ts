import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DrawerTest from './drawer-test.svelte';

const panel = () => document.querySelector<HTMLElement>('[data-drawer-content]');
const variable = (name: string) => panel()!.style.getPropertyValue(name);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A drag down on the panel, and the release. */
async function swipe(steps: number[], stepDelay: number) {
	const { left, top } = panel()!.getBoundingClientRect();
	const base = {
		bubbles: true,
		pointerId: 7,
		pointerType: 'touch',
		isPrimary: true,
		clientX: left
	};
	const y = (step: number) => top + 10 + step;
	panel()!.dispatchEvent(new PointerEvent('pointerdown', { ...base, button: 0, clientY: y(0) }));
	for (const step of steps) {
		await wait(stepDelay);
		window.dispatchEvent(new PointerEvent('pointermove', { ...base, clientY: y(step) }));
	}
	window.dispatchEvent(new PointerEvent('pointerup', { ...base, clientY: y(steps.at(-1)!) }));
}

describe('Drawer, the exit after a swipe', () => {
	let sheet: HTMLStyleElement;

	beforeEach(() => {
		sheet = document.createElement('style');
		sheet.textContent =
			'[data-drawer-content] { transition: opacity 600ms; }' +
			'[data-drawer-content][data-ending-style] { opacity: 0; }';
		document.head.append(sheet);
	});

	afterEach(() => sheet.remove());

	it('forgets the swipe when the drawer opens again in the middle of it', async () => {
		const screen = await render(DrawerTest, { defaultOpen: true, modal: false });
		await expect.poll(panel).toBeTruthy();
		await swipe([40, 120, 200], 20);
		await expect.poll(() => panel()?.hasAttribute('data-swipe-dismiss')).toBe(true);
		expect(variable('--drawer-swipe-movement-y')).not.toBe('0px');

		// The gesture takes the click that a browser sends after a drag.
		await wait(60);
		(screen.getByRole('button', { name: 'Open Drawer' }).element() as HTMLElement).click();

		await expect.poll(() => panel()?.getAttribute('data-state')).toBe('open');
		expect(variable('--drawer-swipe-movement-y')).toBe('0px');
		expect(variable('--drawer-swipe-strength')).toBe('1');
		expect(panel()!.hasAttribute('data-swipe-dismiss')).toBe(false);
	});

	it('does not take the speed of an earlier swipe that did not close it', async () => {
		await render(DrawerTest, { defaultOpen: true, dismissible: false });
		await expect.poll(panel).toBeTruthy();
		await swipe([40, 120, 200], 20);
		expect(Number(variable('--drawer-swipe-strength'))).toBeLessThan(1);
		// The panel starts back to its place at the speed of the release, for two frames.
		await expect.poll(() => variable('--drawer-swipe-strength')).toBe('1');

		await userEvent.keyboard('{Escape}');

		await expect.poll(() => panel()?.hasAttribute('data-ending-style')).toBe(true);
		expect(variable('--drawer-swipe-strength')).toBe('1');
	});
});
