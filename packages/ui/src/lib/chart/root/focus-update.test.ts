import { tick, type ComponentProps } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points } from '../../test-utils/chart.js';
import { scaleBand } from '../scales/band.js';
import LayersTest from './layers-test.svelte';

type Row = { id: string; k: string; v: number; s: string };
const row = (id: string, v: number, s = 'A'): Row => ({ id, k: id, v, s });
const rows = [row('a', 1), row('b', 2, 'B'), row('c', 3), row('d', 4, 'B')];

const root = { x: 'k', y: 'v', series: 's', key: 'id' };
const nodes = { key: 'id', parent: () => null, value: 'v' };
const cells = { x: 'k', y: 's', value: 'v', key: 'id' };
const band = { type: scaleBand };
type Props = ComponentProps<typeof LayersTest>;
/** The props of a chart with one mark, which has the rows. */
const chart = (mark: Props['layers'][number]['mark'], data: Row[]): Props =>
	mark === 'Treemap' || mark === 'Pack'
		? { layers: [{ mark, props: { data, ...nodes } }] }
		: mark === 'Cell'
			? { root: { yScale: band }, layers: [{ mark, props: { data, ...cells } }] }
			: { root: { ...root, data }, layers: [{ mark, props: {} }] };
const MARKS = ['Area', 'Bar', 'Lollipop', 'Radar', 'Cell', 'Treemap', 'Pack'] as const;
const focused = () => document.querySelectorAll('[data-focused]');

afterEach(() => scrollTo(0, 0));

describe('Chart: the focus after an update of the rows', () => {
	it.each(MARKS)('stays on its row when the rows change their order: %s', async (mark) => {
		const { rerender } = await render(LayersTest, chart(mark, rows));
		const start = names().findIndex((name) => /\b[bB]\b.*2/.test(name!));
		points()[start].focus();
		const name = focusedName();
		const text = (value: string | null) => value?.replace(/, [\d.]+%$/, '');

		for (const next of [[...rows].reverse(), [row('z', 9, 'C'), ...rows], rows.slice(1), rows]) {
			await rerender(chart(mark, next));
			await tick();
			expect(text(focusedName())).toBe(text(name));
			expect(focused()).toHaveLength(1);
			expect(focused()[0]).toBe(document.activeElement);
		}
		// The keyboard goes on from there.
		await userEvent.keyboard('{End}{Home}');
		expect(focused()[0]).toBe(document.activeElement);
	});

	it('goes to the point at the same place when its row goes, and the page does not scroll', async () => {
		const spacer = document.body.appendChild(document.createElement('div'));
		spacer.style.height = '300vh';
		try {
			const { rerender } = await render(LayersTest, chart('Lollipop', rows));
			points()[0].focus();
			scrollTo(0, 500);
			await rerender(chart('Lollipop', rows.slice(1)));
			await tick();
			expect(focused()).toHaveLength(1);
			expect(focused()[0]).toBe(document.activeElement);
			expect(scrollY).toBe(500);
		} finally {
			spacer.remove();
		}
	});

	it('has no ring and no tooltip when a pointer gave the focus', async () => {
		const { rerender } = await render(LayersTest, chart('Lollipop', rows));
		await userEvent.click(points()[0]);
		await userEvent.unhover(points()[0]);
		expect(focused()).toHaveLength(1);
		// The browser takes a focus without a recent press for one of a script.
		await new Promise((resolve) => setTimeout(resolve, 100));
		await rerender(chart('Lollipop', [...rows].reverse()));
		await tick();
		expect(focused()[0]).toBe(document.activeElement);
		expect(document.querySelector('[data-focus-visible]')).toBeNull();
		expect(document.querySelector('[data-tooltip]')).toBeNull();
	});

	it('does not come back to the chart after the user leaves it', async () => {
		const { rerender } = await render(LayersTest, chart('Lollipop', rows));
		points()[0].focus();
		points()[0].blur();
		await tick();
		await rerender(chart('Lollipop', [...rows].reverse()));
		await tick();
		expect(document.activeElement).toBe(document.body);
		expect(focused()).toHaveLength(0);
	});

	it('clears when all of the points go', async () => {
		const { rerender } = await render(LayersTest, chart('Lollipop', rows));
		points()[0].focus();
		await rerender(chart('Lollipop', []));
		await tick();
		expect(document.querySelector('figure')!.hasAttribute('data-focus-within')).toBe(false);
		await rerender(chart('Lollipop', rows));
		await tick();
		expect(focused()).toHaveLength(0);
		expect(document.querySelectorAll('[data-point][tabindex="0"]')).toHaveLength(1);
	});
});
