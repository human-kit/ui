import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { createToastManager } from '../index.js';
import FloatingStyleTest from './floating-style-test.svelte';

const PARTS = [
	'Popover',
	'Menu',
	'Tooltip',
	'PreviewCard',
	'Select',
	'ComboBox',
	'DatePicker',
	'DateRangePicker',
	'TimePicker',
	'Mention',
	'Toast'
];

// The pointer stays where the test file before this one left it. On the tooltip, it was outside
// when the panel became smaller, and the tooltip closed in the middle of the test.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));
afterEach(() => cleanup());

const panel = () => document.querySelector<HTMLElement>('[data-testid="panel"]')!;

/** The place of the panel, once the position is there. */
async function place() {
	await vi.waitFor(() => {
		expect(panel()).not.toBeNull();
		expect(panel().style.left).not.toBe('');
	});
	await new Promise((resolve) => setTimeout(resolve, 60));
	const { left, top } = panel().getBoundingClientRect();
	return [Math.round(left), Math.round(top)];
}

async function open(part: string, props: { style?: string } = {}) {
	const toasts = part === 'Toast' ? createToastManager() : undefined;
	const screen = await render(FloatingStyleTest, { part, toasts, ...props });
	if (part === 'ComboBox') await userEvent.click(page.getByRole('combobox'));
	if (part === 'Mention') {
		await userEvent.click(page.getByRole('textbox'));
		await userEvent.keyboard('@');
	}
	toasts?.add({
		title: 'Copied',
		placement: 'bottom-start',
		anchor: document.querySelector<HTMLElement>('[data-testid="anchor"]')!
	});
	return { rerender: screen.rerender, at: await place() };
}

describe.each(PARTS)('The style of a floating panel: %s', (part) => {
	it('keeps its position with a style of the application, with undefined, and with a change', async () => {
		const plain = await open(part);
		const start = plain.at;
		expect(getComputedStyle(panel()).position).toBe('fixed');
		const { zIndex } = getComputedStyle(panel());
		expect(Number(zIndex)).toBeGreaterThan(0);
		cleanup();

		const { rerender } = await open(part, { style: 'color: rgb(1, 2, 3); min-height: 90px' });
		const styles = () => getComputedStyle(panel());
		expect(styles().color).toBe('rgb(1, 2, 3)');
		expect(panel().offsetHeight).toBe(90);
		expect(styles().position).toBe('fixed');
		expect(styles().zIndex).toBe(zIndex);
		expect((await place())[1]).toBe(start[1]);

		// The change takes nothing else away, and the panel does not move for a frame.
		await rerender({ part, style: 'color: rgb(4, 5, 6)' });
		await new Promise(requestAnimationFrame);
		expect(styles().color).toBe('rgb(4, 5, 6)');
		expect(styles().minHeight).not.toBe('90px');
		expect(await place()).toEqual(start);
		expect(panel().style.getPropertyValue('--available-width')).not.toBe('');

		await rerender({ part, style: undefined });
		await new Promise(requestAnimationFrame);
		expect(styles().position).toBe('fixed');
		expect(styles().zIndex).toBe(zIndex);
		expect(await place()).toEqual(start);
	});

	it('wins with its position styles, and keeps all the others', async () => {
		const plain = await open(part);
		const start = plain.at;
		cleanup();

		const { at } = await open(part, {
			style:
				'position: absolute !important; inset: 0; top: 7px; z-index: 1234; min-width: 220px; max-width: 260px; max-height: 80px'
		});
		const { position, zIndex, right } = panel().style;
		expect([position, zIndex, right]).toEqual(['fixed', '1234', 'auto']);
		expect(at[1]).toBe(start[1]);
		expect(panel().offsetWidth).toBeGreaterThanOrEqual(220);
		expect(panel().offsetWidth).toBeLessThanOrEqual(260);
		expect(getComputedStyle(panel()).maxHeight).toContain('80px');
	});

	it('limits an inline `max-width` with the available space, also a keyword', async () => {
		// The indent makes the content wider than the page.
		const wide = 'width: max-content; white-space: nowrap; text-indent: 3000px; max-width: ';
		for (const limit of ['max-content', 'fit-content', 'none', '4000px']) {
			const { rerender } = await open(part, { style: wide + limit });
			expect(panel().offsetWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
			await rerender({ part, style: 'width: 5000px; max-width: 150px' });
			await new Promise(requestAnimationFrame);
			expect(panel().offsetWidth).toBe(150);
			cleanup();
		}
	});
});
