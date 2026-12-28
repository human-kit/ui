import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Test from './grid-focus-look-test.svelte';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const grid = () => document.querySelector<HTMLElement>('.hkg')!;
const row = (key: number) => document.querySelector<HTMLElement>(`[data-key="${key}"]`)!;
const drawn = () => document.querySelectorAll('[data-grid-body] [role=row]').length;
const ring = (element: Element) => getComputedStyle(element, '::after');

describe('Grid focus', () => {
	it('draws the ring of a row over all of its cells, also the pinned ones', async () => {
		render(Test);
		row(1).focus();
		await userEvent.keyboard('{ArrowDown}');
		const active = row(2);
		expect(document.activeElement).toBe(active);
		const after = ring(active);
		expect(after.outlineStyle).toBe('solid');
		expect(after.outlineColor).toBe(getComputedStyle(active).outlineColor);
		expect(Number(after.zIndex)).toBeGreaterThan(
			Number(getComputedStyle(active.querySelector('[data-pinned]')!).zIndex)
		);
		expect(ring(row(1)).content).toBe('none');
	});

	it('moves the marks of the focus and does not write the ones that stay', async () => {
		render(Test);
		row(1).focus();
		await userEvent.keyboard('{ArrowDown}');
		const writes: string[] = [];
		const observer = new MutationObserver((list) =>
			list.forEach((change) => writes.push(change.attributeName!))
		);
		observer.observe(grid(), { attributes: true });
		await userEvent.keyboard('{ArrowDown}');
		await pause(20);
		observer.disconnect();
		expect(writes.filter((name) => name.startsWith('data-focus'))).toEqual([]);
		expect(row(3).getAttribute('data-focus-visible-within')).toBe('true');
		expect(row(2).hasAttribute('data-focused')).toBe(false);
	});

	it('stops a focused row below what the application puts at the top', async () => {
		render(Test);
		row(1).focus();
		await userEvent.keyboard('{End}');
		for (let i = 0; i < 12; i++) await userEvent.keyboard('{ArrowUp}');
		const top = () =>
			document.activeElement!.getBoundingClientRect().top -
			grid().querySelector('[data-grid-header]')!.getBoundingClientRect().bottom;
		expect(document.activeElement).toBe(row(27));
		expect(top()).toBeGreaterThanOrEqual(31);
	});
});

describe('Grid rows that are used again', () => {
	it('do not run the transition from the record before', async () => {
		render(Test, { count: 400 });
		await pause(300);
		grid().scrollTop = 33 * 40;
		await pause(60);
		const running = grid()
			.getAnimations({ subtree: true })
			.filter((animation) => animation instanceof CSSTransition);
		expect(running).toHaveLength(0);
	});

	it('are all there at rest when they are few, and the application still knows which are in view', async () => {
		let last = 0;
		render(Test, { count: 40, seen: (to: number) => (last = to) });
		expect(drawn()).toBeLessThan(15);
		await expect.poll(drawn).toBe(40);
		grid().scrollTop = 1e4;
		await expect.poll(() => last).toBe(40);
	});

	it('stay only the ones in view when they are many', async () => {
		render(Test, { count: 1000 });
		await pause(500);
		expect(drawn()).toBeLessThan(15);
	});
});

describe('Grid resize handle with the content of the application', () => {
	const head = (at: number) => document.querySelectorAll<HTMLElement>('[role=columnheader]')[at];

	it('has its class, is centered on the line, and has no look of the grid', () => {
		render(Test);
		const handle = head(0).querySelector<HTMLElement>('[data-grid-column-resizer]')!;
		expect(handle.classList.contains('own-handle')).toBe(true);
		const box = handle.getBoundingClientRect(),
			line = head(0).getBoundingClientRect().right;
		expect(Math.abs((box.left + box.right) / 2 - line)).toBeLessThanOrEqual(1);
		handle.focus();
		expect(getComputedStyle(handle).backgroundColor).toBe('rgba(0, 0, 0, 0)');
	});

	it('answers the pointer on both sides of the line', () => {
		render(Test);
		const line = head(1).getBoundingClientRect().right,
			handle = head(1).querySelector('[data-grid-column-resizer]')!;
		const over = (target: Element, x: number) =>
			target.dispatchEvent(
				new PointerEvent('pointermove', { bubbles: true, clientX: x, pointerType: 'mouse' })
			);
		over(head(2), line + 3);
		expect(handle.getAttribute('data-hovered')).toBe('true');
		over(head(2), line + 20);
		expect(handle.hasAttribute('data-hovered')).toBe(false);
	});
});
