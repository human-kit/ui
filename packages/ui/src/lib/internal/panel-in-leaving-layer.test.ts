import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import Harness from './panel-in-leaving-layer-test.svelte';
import PickerInSheet from './picker-in-sheet-test.svelte';

/*
 * A panel with `positioning={false}` is part of the layer around it, such as a sheet. It had no
 * exit of its own, so it went at once when both closed, and the sheet shrank while it left.
 */

const panel = () => document.querySelector<HTMLElement>('.panel');
const layer = () => document.querySelector<HTMLElement>('[role="dialog"]:not(.panel)');
const height = (element: HTMLElement) => element.getBoundingClientRect().height;
const frames = async (count: number) => {
	for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const finished = (element: Element) =>
	Promise.all(element.getAnimations().map((animation) => animation.finished));

type Props = Parameters<typeof render<typeof Harness>>[1];

async function open(props: Props) {
	const screen = await render(Harness, props);
	await userEvent.click(page.getByRole('button', { name: 'Open', exact: true }));
	await expect.poll(panel).not.toBeNull();
	await expect.poll(() => layer()!.hasAttribute('data-starting-style')).toBe(false);
	await finished(layer()!);
	return screen.component;
}

/** The part of the exit of the layer in which the panel must be there, as it was. */
async function expectPanelToStay() {
	const node = panel()!;
	const sheet = layer()!;
	const sizes = [height(node), height(sheet)];
	await frames(3);
	expect(sheet.isConnected).toBe(true);
	expect(sheet.getAttribute('data-state')).toBe('closed');
	expect(panel()).toBe(node);
	expect([height(node), height(sheet)]).toEqual(sizes);
}

const gone = async () => {
	await expect.poll(panel).toBeNull();
	await expect.poll(layer).toBeNull();
};

describe.each([
	['menu', 'drawer'],
	['popover', 'drawer'],
	['select', 'drawer'],
	['combobox', 'drawer'],
	['menu', 'dialog'],
	['popover', 'dialog']
] as const)('a %s panel in place in a %s', (kind, around) => {
	it('stays until the layer has left, closed and out of reach', async () => {
		const harness = await open({ panel: kind, layer: around });
		const node = panel()!;

		harness.set({ panel: false });
		await tick();
		await frames(2);

		await expectPanelToStay();
		expect(node.getAttribute('data-state')).toBe('closed');
		expect(node.hasAttribute('inert')).toBe(true);
		expect(node.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(node).visibility).toBe('visible');
		expect(getComputedStyle(node).opacity).toBe('1');
		await gone();
	});
});

describe.each(['menu', 'popover'] as const)('a %s panel in place in a drawer', (kind) => {
	it('gives the focus back to the trigger', async () => {
		const harness = await open({ panel: kind });
		await expect.poll(() => layer()!.contains(document.activeElement)).toBe(true);

		harness.set({ panel: false });

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Open');
		await gone();
		expect(document.activeElement?.textContent?.trim()).toBe('Open');
	});

	it('goes at once when only the panel closes', async () => {
		const harness = await open({ panel: kind, shared: false });

		harness.set({ panel: false });
		await frames(1);

		expect(panel()).toBeNull();
		expect(layer()!.getAttribute('data-state')).toBe('open');
	});

	it('does not come back when the layer leaves later', async () => {
		const harness = await open({ panel: kind, shared: false });
		harness.set({ panel: false });
		await expect.poll(panel).toBeNull();

		harness.set({ layer: false });
		await tick();
		await frames(3);

		expect(layer()).not.toBeNull();
		expect(panel()).toBeNull();
		await gone();
	});

	it('goes with a layer that has no exit', async () => {
		const harness = await open({ panel: kind, motion: false });

		harness.set({ panel: false });
		await frames(1);

		expect(panel()).toBeNull();
		expect(layer()).toBeNull();
	});

	it('is the same panel when both open again in the middle of the exit', async () => {
		const harness = await open({ panel: kind });
		const node = panel()!;
		harness.set({ panel: false });
		await frames(5);

		harness.set({ panel: true });
		await tick();

		expect(panel()).toBe(node);
		expect(node.getAttribute('data-state')).toBe('open');
		expect(node.hasAttribute('inert')).toBe(false);
		expect(node.hasAttribute('data-exiting')).toBe(false);
		await finished(layer()!);
		await wait(100);
		expect(panel()).toBe(node);

		// And it leaves as it did the first time.
		harness.set({ panel: false });
		await tick();
		await frames(2);
		await expectPanelToStay();
		await gone();
	});

	it('goes when the layer opens again and the panel stays closed', async () => {
		const harness = await open({ panel: kind, shared: false });
		harness.set({ panel: false, layer: false });
		await frames(5);
		expect(panel()).not.toBeNull();

		harness.set({ layer: true });

		await expect.poll(panel).toBeNull();
		expect(layer()!.getAttribute('data-state')).toBe('open');
	});

	it.each(['fades-by-transition', 'fades-by-keyframes'])(
		'keeps the end of its own shorter exit: %s',
		async (panelClass) => {
			const harness = await open({ panel: kind, panelClass });
			const node = panel()!;

			harness.set({ panel: false });
			await tick();
			// Well past the exit of the panel, well before the one of the layer.
			await wait(250);

			expect(layer()).not.toBeNull();
			expect(panel()).toBe(node);
			expect(getComputedStyle(node).opacity).toBe('0');

			// Open again: nothing of the exit stays.
			harness.set({ panel: true });
			await tick();
			await expect.poll(() => getComputedStyle(node).opacity).toBe('1');
		}
	);

	// What a consumer did before: an exit of the panel that moves nothing, to keep it in place.
	it.each([
		'stays-by-visibility',
		'stays-by-visibility shorter',
		'stays-by-visibility longer',
		'stays-by-animation',
		'stays-by-animation shorter',
		'stays-by-animation longer'
	])('is no different with a trick of the consumer: %s', async (panelClass) => {
		const harness = await open({ panel: kind, panelClass });
		const node = panel()!;
		const size = height(layer()!);

		harness.set({ panel: false });
		await tick();
		await expectPanelToStay();

		// Past a shorter exit, well before the end of the one of the layer.
		await wait(250);
		expect(panel()).toBe(node);
		expect(height(layer()!)).toBe(size);
		if (!panelClass.endsWith('visibility shorter')) {
			expect(getComputedStyle(node).visibility).toBe('visible');
		}
		expect(getComputedStyle(node).opacity).toBe('1');

		// An exit of the panel that lasts longer does not make the one of the layer longer.
		await expect.poll(layer, { timeout: 600 }).toBeNull();
		expect(panel()).toBeNull();
	});
});

describe.each(['date', 'range', 'time'] as const)('the %s picker as a sheet', (kind) => {
	it('keeps its panel until the drawer has left', async () => {
		const style = document.head.appendChild(document.createElement('style'));
		style.textContent = `
			[data-side][role='dialog'] { transition: opacity 500ms linear; }
			[data-side][role='dialog'][data-state='closed'] { opacity: 0; }
		`;
		await render(PickerInSheet, { kind });
		await userEvent.click(page.getByRole('button', { name: 'Open', exact: true }));
		const sheet = () => document.querySelector<HTMLElement>('[data-side][role="dialog"]');
		await expect.poll(sheet).not.toBeNull();
		await expect.poll(() => sheet()!.querySelector('[data-top-layer]')).not.toBeNull();
		await finished(sheet()!);
		const size = height(sheet()!);

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => sheet()!.getAttribute('data-state')).toBe('closed');
		await frames(3);

		expect(height(sheet()!)).toBe(size);
		await expect.poll(sheet).toBeNull();
		style.remove();
	});
});
