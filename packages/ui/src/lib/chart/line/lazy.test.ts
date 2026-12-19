import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import LazyTest, { rows } from './lazy-test.svelte';

const points = () => [...document.querySelectorAll<SVGCircleElement>('[data-point]')];
const names = () => points().map((p) => p.getAttribute('aria-label'));
const active = () => document.activeElement as SVGCircleElement;
const focusedText = () => document.querySelector('[data-testid="focused"]')?.textContent;
const before = () => document.querySelector<HTMLElement>('[data-testid="before"]')!;

describe.each(['line', 'area'] as const)('Chart: a long %s with hidden points', (mark) => {
	it('makes an element only for the tab stop', () => {
		render(LazyTest, { mark });
		expect(names()).toEqual(['0, A, 0']);
		expect(points()[0].getAttribute('tabindex')).toBe('0');
		expect(points()[0].id).toBe('chart-t-m0-0-0');
	});

	it('makes an element for each point of a short series, and of a series with visible points', () => {
		const { rerender } = render(LazyTest, { mark, data: rows(50) });
		expect(points()).toHaveLength(100);
		rerender({ mark, data: rows(60), r: 2 });
		expect(points()).toHaveLength(120);
	});

	it('moves the focus with the keys, one element at a time', async () => {
		render(LazyTest, { mark });
		before().focus();
		await userEvent.tab();
		expect(active().getAttribute('aria-label')).toBe('0, A, 0');
		expect(active().dataset.focusVisible).toBe('true');
		expect(focusedText()).toBe('A:0');

		await userEvent.keyboard('{ArrowRight}');
		expect(active().getAttribute('aria-label')).toBe('1, A, 7');
		expect(active().id).toBe('chart-t-m0-0-1');
		expect(active().getAttribute('tabindex')).toBe('0');
		expect(active().dataset.focused).toBe('true');
		expect(focusedText()).toBe('A:1');
		await tick();
		expect(names()).toEqual(['1, A, 7']);

		await userEvent.keyboard('{PageDown}');
		expect(active().getAttribute('aria-label')).toBe('11, A, 12');
		await userEvent.keyboard('{End}');
		expect(active().getAttribute('aria-label')).toBe('59, A, 10');
		await userEvent.keyboard('{ArrowDown}');
		expect(active().getAttribute('aria-label')).toBe('59, B, 30');
		expect(active().id).toBe('chart-t-m0-1-59');
		await userEvent.keyboard('{Home}');
		expect(active().getAttribute('aria-label')).toBe('0, B, 20');
		await tick();
		expect(names()).toEqual(['0, B, 20']);

		// The tab stop stays on the last point, and it is the only element.
		await userEvent.tab();
		expect(document.activeElement).toBe(document.querySelector('[data-testid="after"]'));
		await tick();
		expect(names()).toEqual(['0, B, 20']);
		expect(points()[0].getAttribute('tabindex')).toBe('0');
		expect(focusedText()).toBe('');
	});

	it('shows the tooltip of the focused point', async () => {
		render(LazyTest, { mark });
		before().focus();
		await userEvent.tab();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.querySelector('[data-tooltip]')!.textContent).toContain('7');
	});

	it('selects with the keyboard and with a click near a point, and keeps the selected point', async () => {
		const onSelect = vi.fn();
		render(LazyTest, { mark, onSelect });
		before().focus();
		await userEvent.tab();
		await userEvent.keyboard('{ArrowRight}{Enter}{ArrowRight}{ArrowRight}');
		await tick();
		expect(names()).toEqual(['1, A, 7', '3, A, 8']);
		expect(points()[0].getAttribute('aria-current')).toBe('true');
		expect(points()[0].dataset.selected).toBe('true');
		expect(points()[1].getAttribute('aria-current')).toBeNull();

		// A click on the plot at the place of the focused point selects it.
		const point = points()[1];
		await userEvent.click(document.querySelector('svg')!, {
			position: { x: Number(point.getAttribute('cx')), y: Number(point.getAttribute('cy')) }
		});
		expect(onSelect.mock.calls.map(([p]) => `${p.series}:${p.x}`)).toEqual(['A:1', 'A:3']);
	});

	it('keeps the focus on the same row when rows move', async () => {
		const data = rows(60);
		const { rerender } = render(LazyTest, { mark, data, key: 'x' });
		before().focus();
		await userEvent.tab();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		const element = active();
		expect(element.getAttribute('aria-label')).toBe('2, A, 1');

		// A row before the focused row.
		await rerender({ mark, key: 'x', data: [{ x: -1, y: 5, s: 'A' }, ...data] });
		expect(document.activeElement).toBe(element);
		expect(element.getAttribute('aria-label')).toBe('2, A, 1');
		expect(element.id).toBe('chart-t-m0-0-3');
		expect(element.dataset.focused).toBe('true');
		expect(names()).toEqual(['2, A, 1']);
		expect(focusedText()).toBe('A:2');

		// The focused row goes out of the data: the focus goes to the point at the same place.
		await rerender({ mark, key: 'x', data: data.filter((row) => row.x !== 2) });
		expect(active().id).toBe('chart-t-m0-0-3');
		expect(active().getAttribute('aria-label')).toBe('4, A, 2');
		expect(names()).toEqual(['4, A, 2']);

		await userEvent.keyboard('{ArrowRight}');
		expect(active().getAttribute('aria-label')).toBe('5, A, 9');
	});

	it('does not move the focus into the chart on a data update', async () => {
		const data = rows(60);
		const { rerender } = render(LazyTest, { mark, data, key: 'x' });
		before().focus();
		await userEvent.tab();
		await userEvent.keyboard('{ArrowRight}');
		before().focus();

		await rerender({ mark, key: 'x', data: [{ x: -1, y: 5, s: 'A' }, ...data] });
		expect(document.activeElement).toBe(before());
		expect(names()).toEqual(['1, A, 7']);
		expect(points()[0].getAttribute('tabindex')).toBe('0');
	});
});
