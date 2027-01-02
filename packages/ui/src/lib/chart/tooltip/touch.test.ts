import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TouchTest from './touch-test.svelte';

const plot = () => document.querySelector<SVGSVGElement>('svg[data-plot]')!;
const series = () => document.querySelector('[data-tooltip-series]')?.textContent;

/** What a browser sends for a tap at a position in the plot. */
async function tap(x: number, y: number) {
	const box = plot().getBoundingClientRect();
	const init = { bubbles: true, clientX: box.left + x, clientY: box.top + y };
	for (const type of ['pointerdown', 'pointerup', 'pointerleave']) {
		plot().dispatchEvent(new PointerEvent(type, { ...init, pointerType: 'touch' }));
	}
	plot().dispatchEvent(new MouseEvent('click', init));
	await tick();
}

describe('a finger on the chart', () => {
	it.each([
		['on the dot', 50, 50, 'Target'],
		['near the dot', 56, 46, 'Target'],
		['on the bar', 50, 80, 'Value']
	])('finds the mark under it, not the one behind: %s', async (_, x, y, found) => {
		await render(TouchTest);
		await tap(x, y);
		expect(series()).toBe(found);
		expect(document.querySelector('[data-testid="selected"]')!.textContent).toBe(found);
	});

	it('selects the point of the tooltip, not the element that the browser gives', async () => {
		// A browser can move the click of a tap to an element near the finger. Here that is the bar.
		await render(TouchTest);
		const box = plot().getBoundingClientRect();
		const at = (y: number) => ({ bubbles: true, clientX: box.left + 50, clientY: box.top + y });
		const bar = document.querySelector('[data-point]')!;
		const selected = () => document.querySelector('[data-testid="selected"]')!.textContent;
		for (const found of ['Target', '']) {
			bar.dispatchEvent(new PointerEvent('pointerup', { ...at(50), pointerType: 'touch' }));
			bar.dispatchEvent(new MouseEvent('click', { ...at(62), detail: 1 }));
			await tick();
			expect(selected()).toBe(found);
		}
		// A screen reader clicks the element, and the position has no meaning.
		bar.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await tick();
		expect(selected()).toBe('Value');
	});

	it('keeps the handler of the consumer for the finger that lifts', async () => {
		await render(TouchTest);
		await tap(50, 50);
		expect(document.querySelector('[data-testid="lifts"]')!.textContent).toBe('1');
	});

	it('finds the mark on top when the pointer is in two of them', async () => {
		await render(TouchTest, { second: 'bar' });
		await tap(50, 80);
		expect(series()).toBe('Target');
		await tap(50, 20);
		expect(series()).toBe('Value');
	});

	it('takes the nearest of two dots', async () => {
		await render(TouchTest);
		await tap(148, 58);
		expect(document.querySelector('[data-tooltip-key]')!.textContent).toContain('b');
		expect(series()).toBe('Target');
	});

	it('scrolls the page up and down, and not to the side when there is a tooltip', async () => {
		const { unmount } = await render(TouchTest);
		expect(getComputedStyle(plot()).touchAction).toBe('pan-y pinch-zoom');
		unmount();
		await render(TouchTest, { tooltip: false });
		expect(getComputedStyle(plot()).touchAction).toBe('auto');
	});

	it('does not select the text of the chart', async () => {
		await render(TouchTest);
		const style = getComputedStyle(plot());
		// WebKit has the prefixed name only.
		expect(style.userSelect ?? style.webkitUserSelect).toBe('none');
	});

	it('keeps the styles of the consumer', async () => {
		await render(TouchTest, {
			style: 'touch-action: auto; -webkit-user-select: text; user-select: text'
		});
		const style = getComputedStyle(plot());
		expect(style.touchAction).toBe('auto');
		expect(style.userSelect ?? style.webkitUserSelect).toBe('text');
	});

	it('listens to the page for a tap outside only while the tooltip is open', async () => {
		const [add, remove] = (['addEventListener', 'removeEventListener'] as const).map((name) =>
			vi.spyOn(document, name)
		);
		const count = () =>
			[add, remove].map((spy) => spy.mock.calls.filter(([type]) => type === 'pointerdown').length);
		await render(TouchTest);
		expect(count()).toEqual([0, 0]);
		await tap(50, 80);
		expect(count()).toEqual([1, 0]);
		document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await tick();
		expect(series()).toBeUndefined();
		expect(count()).toEqual([1, 1]);
		add.mockRestore();
		remove.mockRestore();
	});
});
