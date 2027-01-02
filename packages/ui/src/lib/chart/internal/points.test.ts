import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CustomMark from './custom-mark-test.svelte';
import PointsTest, { rows } from './points-test.svelte';

const points = () => [...document.querySelectorAll<SVGElement>('[data-point]')];
const names = () => points().map((p) => p.getAttribute('aria-label'));
const ids = () => points().map((p) => p.id);
const active = () => document.activeElement as SVGElement;
const attributes = (element: Element) => element.getAttributeNames().sort();
/** The place of a point: the centre of a circle, or the start of the path of a dot. */
const place = (p: Element) =>
	p.getAttribute('d')?.match(/^M[\d.]+,[\d.]+/)?.[0] ??
	`${p.getAttribute('cx')},${p.getAttribute('cy')}`;

describe.each(['line', 'area', 'dot'] as const)('Chart: the points of a %s', (mark) => {
	const shape = mark === 'dot' ? ['data-glyph', 'd'] : ['cx', 'cy', 'r'];
	// The name of a dot starts with its series.
	const label = (series: string, x: number, y: number) =>
		mark === 'dot' ? `${series}, ${x}, ${y}` : `${x}, ${series}, ${y}`;

	it('makes an element for each point, with the attributes of a point', async () => {
		await render(PointsTest, { mark, data: rows(0, 60) });
		expect(points()).toHaveLength(120);
		expect(ids().slice(0, 2)).toEqual(['chart-t-m0-0-0', 'chart-t-m0-0-1']);
		expect(ids()[60]).toBe('chart-t-m0-1-0');
		expect(names().slice(0, 2)).toEqual([label('A', 0, 0), label('A', 1, 7)]);
		const [first, second] = points();
		expect(attributes(first)).toEqual(
			[...shape, 'aria-label', 'data-point', 'fill', 'id', 'role', 'tabindex'].sort()
		);
		expect(first.getAttribute('role')).toBe('img');
		expect(first.getAttribute('fill')).toBe('currentColor');
		expect(first.getAttribute('tabindex')).toBe('0');
		expect(second.getAttribute('tabindex')).toBe('-1');
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		// The points come after the paths of the series, in the order of the data.
		expect(first.parentElement?.getAttribute('data-series')).toBe('A');
		expect(first.nextElementSibling).toBe(second);
		expect(first.parentElement?.lastElementChild).toBe(points()[59]);
	});

	it('keeps the element of a point when the data change', async () => {
		const { rerender } = await render(PointsTest, { mark });
		const old = points();
		const places = old.map(place);
		// The first point of each series goes, and a new point comes at the end.
		await rerender({ mark, data: rows(1, 5) });
		const next = points();
		expect(next).toHaveLength(8);
		expect(next.slice(0, 3)).toEqual(old.slice(1, 4));
		expect(next.slice(4, 7)).toEqual(old.slice(5, 8));
		expect(old[0].isConnected).toBe(false);
		expect(ids()).toEqual([0, 1].flatMap((si) => [0, 1, 2, 3].map((i) => `chart-t-m0-${si}-${i}`)));
		expect(names().slice(0, 4)).toEqual([
			label('A', 1, 7),
			label('A', 2, 1),
			label('A', 3, 8),
			label('A', 4, 2)
		]);
		expect(attributes(next[3])).toEqual(attributes(next[2]));
		// The scale has a new domain: the points that stay have a new place.
		expect(next.slice(0, 3).map(place)).not.toEqual(places.slice(1, 4));
		expect(new Set(next.map(place)).size).toBe(8);
	});

	// The dots of a series are in the order of their values, not of the data.
	it.skipIf(mark === 'dot')('puts the elements in the order of the new data', async () => {
		const { rerender } = await render(PointsTest, { mark });
		const old = points();
		const data = rows(0, 4);
		await rerender({ mark, data: [data[2], data[0], ...data.slice(3)] });
		expect(points().slice(0, 2)).toEqual([old[2], old[0]]);
		expect(names().slice(0, 3)).toEqual([label('A', 2, 1), label('A', 0, 0), label('A', 3, 8)]);
		expect(ids().slice(0, 3)).toEqual(['chart-t-m0-0-0', 'chart-t-m0-0-1', 'chart-t-m0-0-2']);
		expect(old[1].isConnected).toBe(false);
	});

	it('has the right elements after a series goes away', async () => {
		const { rerender } = await render(PointsTest, { mark });
		// The ends of each series change first, then the series A goes away.
		await rerender({ mark, data: rows(1, 5) });
		await rerender({ mark, data: rows(2, 6) });
		await rerender({ mark, data: rows(2, 6).filter((row) => row.s === 'B') });
		expect(names()).toEqual([
			label('B', 2, 21),
			label('B', 3, 28),
			label('B', 4, 22),
			label('B', 5, 29)
		]);
		expect(ids()).toEqual([0, 1, 2, 3].map((i) => `chart-t-m0-0-${i}`));
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		await rerender({ mark, data: rows(2, 6) });
		expect(points()).toHaveLength(8);
		expect(new Set(ids()).size).toBe(8);
		await rerender({ mark, data: [] });
		expect(points()).toHaveLength(0);
	});

	it('shows the tab stop, the focus and the selection on one element', async () => {
		await render(PointsTest, { mark });
		document.querySelector<HTMLElement>('[data-testid="before"]')!.focus();
		await userEvent.tab();
		const [first, second] = points();
		expect(active()).toBe(first);
		expect(first.dataset.focused).toBe('true');
		expect(first.dataset.focusVisible).toBe('true');

		await userEvent.keyboard('{ArrowRight}');
		await tick();
		expect(active()).toBe(second);
		expect(second.getAttribute('tabindex')).toBe('0');
		expect(second.dataset.focused).toBe('true');
		expect(second.dataset.focusVisible).toBe('true');
		expect(attributes(first)).toEqual(
			[...shape, 'aria-label', 'data-point', 'fill', 'id', 'role', 'tabindex'].sort()
		);
		expect(first.getAttribute('tabindex')).toBe('-1');
		if (mark === 'area') {
			// A hidden point of an area grows when it has the focus.
			expect(first.getAttribute('r')).toBe('0');
			expect(second.getAttribute('r')).toBe('4');
		}

		await userEvent.keyboard('{Enter}');
		await tick();
		expect(second.getAttribute('aria-current')).toBe('true');
		expect(second.dataset.selected).toBe('true');
		expect(document.querySelectorAll('[data-selected]')).toHaveLength(1);
		await userEvent.keyboard('{Enter}');
		await tick();
		expect(second.hasAttribute('aria-current')).toBe(false);
		expect(second.hasAttribute('data-selected')).toBe(false);
	});

	it('keeps the focus and the selection on a point that moves', async () => {
		const { rerender } = await render(PointsTest, { mark });
		points()[2].focus();
		await userEvent.keyboard('{Enter}');
		await tick();
		const focused = points()[2];
		await rerender({ mark, data: rows(1, 5) });
		expect(points()[1]).toBe(focused);
		expect(active()).toBe(focused);
		expect(focused.id).toBe('chart-t-m0-0-1');
		expect(focused.getAttribute('tabindex')).toBe('0');
		expect(focused.dataset.focused).toBe('true');
		expect(focused.dataset.selected).toBe('true');
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		expect(document.querySelectorAll('[data-focused]')).toHaveLength(1);
	});

	it('writes the name of a series as text, not as markup', async () => {
		const name = '<a b="c">&';
		await render(PointsTest, { mark, data: rows(0, 2, [name]) });
		expect(points()).toHaveLength(2);
		expect(names()[0]).toBe(label(name, 0, 0));
		expect(document.querySelector('[data-mark] a')).toBeNull();
	});

	it('gives the new radius to each point', async () => {
		const { rerender } = await render(PointsTest, { mark, r: 2 });
		const before = points().map((p) => p.getAttribute(shape.at(-1)!));
		await rerender({ mark, r: 5 });
		const after = points().map((p) => p.getAttribute(shape.at(-1)!));
		expect(new Set(mark === 'dot' ? [] : after)).toEqual(new Set(mark === 'dot' ? [] : ['5']));
		after.forEach((value, i) => expect(value).not.toBe(before[i]));
	});
});

describe('Chart: the points of bars and slices', () => {
	const box = (p: Element) => ['x', 'y', 'width', 'height'].map((name) => p.getAttribute(name));

	it('keeps the element of a bar when the data change, and moves it', async () => {
		const { rerender } = await render(PointsTest, { mark: 'bar' });
		const old = points();
		const places = old.map(box);
		expect(old.map((p) => p.tagName)).toEqual(Array(8).fill('rect'));
		expect(attributes(old[1])).toEqual(
			// prettier-ignore
			['aria-label', 'data-bar', 'data-point', 'fill', 'height', 'id', 'role', 'tabindex', 'width', 'x', 'y']
		);
		await rerender({ mark: 'bar', data: rows(1, 5) });
		expect(points()).toHaveLength(8);
		expect(points().slice(0, 3)).toEqual(old.slice(1, 4));
		expect(points().slice(0, 3).map(box)).not.toEqual(places.slice(1, 4));
		expect(names()[3]).toBe('c4, A, 2');
	});

	it('changes the element of a bar with its shape, and keeps the focus in the chart', async () => {
		const { rerender } = await render(PointsTest, { mark: 'bar' });
		await rerender({ mark: 'bar', radius: 4 });
		expect(points().map((p) => p.tagName)).toEqual(Array(8).fill('path'));
		expect(points()[1].getAttribute('d')).toMatch(/^M.*a4,4/);
		expect(points()[1].hasAttribute('width')).toBe(false);
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		await rerender({ mark: 'bar', radius: 0 });
		expect(points().map((p) => p.tagName)).toEqual(Array(8).fill('rect'));
		expect(new Set(ids()).size).toBe(8);
	});

	it('marks a negative bar, and takes the mark away with a new value', async () => {
		const down = rows(0, 2, ['A']).map((row) => ({ ...row, y: -5 }));
		const { rerender } = await render(PointsTest, { mark: 'bar', data: down });
		const [first] = points();
		expect(first.dataset.negative).toBe('true');
		await rerender({ mark: 'bar', data: down.map((row) => ({ ...row, y: 5 })) });
		expect(points()[0]).toBe(first);
		expect(first.hasAttribute('data-negative')).toBe(false);
	});

	it('keeps the element of a slice when the data change', async () => {
		const { rerender } = await render(PointsTest, { mark: 'arc', data: rows(1, 4, ['A']) });
		const old = points();
		expect(old.map((p) => p.dataset.category)).toEqual(['c1', 'c2', 'c3']);
		await rerender({ mark: 'arc', data: rows(2, 5, ['A']) });
		expect(points().slice(0, 2)).toEqual(old.slice(1));
		expect(points().map((p) => p.dataset.category)).toEqual(['c2', 'c3', 'c4']);
		expect(names()[0]).toMatch(/^c2, A, 1, /);
	});
});

describe('Chart: a mark of the consumer', () => {
	it('updates the points that it makes with the context', async () => {
		await render(CustomMark);
		const [first, second] = points();
		expect(names().slice(0, 2)).toEqual(['0, 1', '1, 3']);
		expect(first.getAttribute('tabindex')).toBe('0');
		first.focus();
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await tick();
		expect(active()).toBe(second);
		expect(first.getAttribute('tabindex')).toBe('-1');
		expect(first.hasAttribute('data-focused')).toBe(false);
		expect(second.getAttribute('tabindex')).toBe('0');
		expect(second.dataset.focused).toBe('true');
		expect(second.dataset.focusVisible).toBe('true');
		expect(second.dataset.selected).toBe('true');
		expect(second.getAttribute('aria-current')).toBe('true');
	});

	it('finds its nearest point with only an anchor for each one', async () => {
		await render(CustomMark);
		const box = points()[2].getBoundingClientRect();
		const plot = document.querySelector('svg')!;
		// Ten pixels from the centre: outside the circle, and the point is the nearest one.
		const at = { clientX: box.x + box.width / 2 + 10, clientY: box.y + box.height / 2 };
		plot.dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
		await tick();
		expect(points().map((p) => p.dataset.selected)).toEqual([
			undefined,
			undefined,
			'true',
			undefined
		]);
	});

	it('updates only the points whose state changes', async () => {
		await render(CustomMark);
		points()[0].focus();
		await tick();
		const changed = new Set<Node>();
		const observer = new MutationObserver((list) => list.forEach((m) => changed.add(m.target)));
		for (const point of points()) observer.observe(point, { attributes: true });
		await userEvent.keyboard('{ArrowRight}');
		await tick();
		await new Promise(requestAnimationFrame);
		observer.disconnect();
		expect(changed).toEqual(new Set(points().slice(0, 2)));
	});
});
