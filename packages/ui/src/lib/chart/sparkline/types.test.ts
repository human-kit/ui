/**
 * The types of the functions. `pnpm check` reads this file: each `@ts-expect-error` fails it when the
 * wrong use has no error. The markup is in `chart-sparkline-types-test.svelte`.
 */
import { describe, expect, it } from 'vitest';
import { sparklineCell, sparklineCellFor, sparklineDomain } from './index.js';

type Point = { day: Date; close: number | null; note: string };
type Row = { id: number; name: string; trend: number[]; history: Point[]; old?: Point[] };

/** The shape of a cell renderer of a grid: the renderers must fit it without a cast. */
type Renderer<C> = (
	element: HTMLElement,
	context: C
) => { update(context: C): void; destroy?(): void };
type Column<T> = { id: string; cell?: Renderer<{ row: T; value: unknown }> };

function types(rows: Row[]) {
	const columns: Column<Row>[] = [
		{ id: 'trend', cell: sparklineCell({ type: 'area', markers: ['last'] }) },
		{ id: 'history', cell: sparklineCellFor(rows, 'history', { y: 'close', x: 'day' }) },
		{ id: 'trend', cell: sparklineCellFor(rows, 'trend') },
		{ id: 'old', cell: sparklineCellFor(rows, 'old', { y: (p) => p.close }) },
		{
			id: 'history',
			cell: sparklineCellFor(rows, 'history', {
				y: 'close',
				name: (row) => row.name.toUpperCase()
			})
		}
	];
	const domain: [number, number] | undefined = sparklineDomain(
		rows.map((row) => row.history),
		'close'
	);
	sparklineDomain(rows.map((row) => row.trend));

	// @ts-expect-error: not a field of the rows
	sparklineCellFor(rows, 'trnd');
	// @ts-expect-error: the field does not hold a series
	sparklineCellFor(rows, 'name');
	// @ts-expect-error: objects need `y`
	sparklineCellFor(rows, 'history');
	// @ts-expect-error: not a field of the points
	sparklineCellFor(rows, 'history', { y: 'open' });
	// @ts-expect-error: a field of text is not a value
	sparklineCellFor(rows, 'history', { y: 'note' });
	// @ts-expect-error: numbers have no field
	sparklineCellFor(rows, 'trend', { y: 'close' });
	// @ts-expect-error: not a type of sparkline
	sparklineCell({ type: 'donut' });
	// @ts-expect-error: a domain has two numbers
	sparklineCell({ yScale: { domain: [1] } });
	// @ts-expect-error: the points are objects, thus `y` is necessary
	sparklineDomain(rows.map((row) => row.history));
	sparklineDomain(
		rows.map((row) => row.history),
		// @ts-expect-error: not a field of the points
		'open'
	);

	return { columns, domain };
}

describe('Sparkline types', () => {
	it('are checked by the type checker', () => {
		expect(types).toBeTypeOf('function');
	});
});
