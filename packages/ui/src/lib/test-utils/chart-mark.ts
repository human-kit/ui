import type { ComponentProps } from 'svelte';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MarkTest from '../chart/composition/mark-test.svelte';
import { axeViolations } from './axe.js';
import { broken, focusedName, hydration, names, points, texts } from './chart.js';

type Props = ComponentProps<typeof MarkTest>;
type Rows = readonly object[];

/** Puts the rows in the props of the mark, or in the root for a mark without rows of its own. */
export const withRows = (base: Props, data: Rows): Props =>
	'data' in (base.markProps ?? {})
		? { ...base, markProps: { ...base.markProps, data } }
		: { ...base, root: { ...base.root, data } };

/**
 * The checks that all of the marks have in common: they do not know the geometry of a mark, only
 * what must be true for each one.
 */
export function markChecks(
	/** The props of the fixture, with some rows. */
	base: Props,
	{
		edges,
		many
	}: {
		/** Rows that are not usual, each with the number of points that they make. */
		edges: [name: string, rows: Rows, count: number][];
		/** Many rows, and the number of points that they make. */
		many: [rows: Rows, count: number];
	}
) {
	it.each(edges)('draws %s', async (_name, rows, count) => {
		await render(MarkTest, withRows(base, rows));
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
		expect(names().filter((name) => !name || /NaN|undefined|null|Infinity/.test(name))).toEqual([]);
		// A chart with points has one tab stop.
		const stops = points().filter((p) => p.getAttribute('tabindex') === '0');
		expect(stops).toHaveLength(count ? 1 : 0);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(MarkTest, { ...base, width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('has a different name for each point, and the arrows go to each one', async () => {
		await render(MarkTest, base);
		const all = names();
		expect(new Set(all).size).toBe(all.length);
		// From each point that the keyboard found, the four arrows find more points.
		const found = new Set<string>();
		const open = [points()[0]];
		while (open.length) {
			const from = open.pop()!;
			if (found.has(from.id)) continue;
			found.add(from.id);
			for (const arrow of ['Right', 'Left', 'Down', 'Up']) {
				from.focus();
				await userEvent.keyboard(`{Arrow${arrow}}`);
				const next = document.activeElement as SVGPathElement;
				expect(next.hasAttribute('data-point')).toBe(true);
				if (!found.has(next.id)) open.push(next);
			}
		}
		expect(found.size).toBe(all.length);
	});

	it('shows the texts of the name in the tooltip', async () => {
		await render(MarkTest, base);
		for (const point of [points()[0], points().at(-1)!]) {
			point.focus();
			await expect.poll(() => texts('[data-tooltip-key]').length).toBe(1);
			const name = focusedName()!;
			await expect.poll(() => name.includes(texts('[data-tooltip-key]')[0])).toBe(true);
			// A name can have the series before the value, thus the words are compared one by one.
			for (const word of texts('[data-tooltip-value]').join(' ').split(' ')) {
				expect(name).toContain(word);
			}
		}
	});

	it('draws many rows', async () => {
		await render(MarkTest, withRows(base, many[0]));
		expect(points()).toHaveLength(many[1]);
		expect(broken()).toEqual([]);
	});

	it('keeps one tab stop when the rows change', async () => {
		const screen = await render(MarkTest, base);
		points().at(-1)!.focus();
		const rows = ((base.markProps?.data ?? base.root?.data) as Rows).slice(0, 1);
		await screen.rerender(withRows(base, rows));
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		await screen.rerender(withRows(base, []));
		expect(points()).toHaveLength(0);
		await screen.rerender(base);
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(MarkTest, base);
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration(
			'src/lib/chart/composition/mark-test.svelte',
			MarkTest,
			base as Record<string, unknown>
		);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
		expect(result.count).toBeGreaterThan(0);
	}, 120_000);
}
