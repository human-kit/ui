/* eslint-disable @typescript-eslint/no-explicit-any -- the input of a model has no type. */
/** The tools that let an agent read and set the selected cells. A grid without ranges does not load them. */
import type { ToolKit } from '../agent.js';
import type { CellRange, GridRangeApi } from '../core.js';

export function rangeTools(kit: ToolKit, ranges: GridRangeApi): void {
	const limit = kit.options.maxRows ?? 200;
	const plain = (v: unknown) =>
		v instanceof Date
			? Number.isNaN(v.getTime())
				? null
				: v.toISOString()
			: typeof v === 'bigint'
				? String(v)
				: (v ?? null);
	/** The values of the columns that the agent can see. */
	const visible = (values: Partial<Record<string, unknown>>) => {
		const out: Record<string, unknown> = {};
		for (const [id, value] of Object.entries(values)) if (kit.field(id)) out[id] = plain(value);
		return out;
	};
	type Row = ReturnType<GridRangeApi['read']>[number];
	/** The totals of the values that the agent can see, when the selection also has other columns. */
	function totals(rows: readonly Row[]) {
		let count = 0,
			numbers = 0,
			sum = 0,
			min = Infinity,
			max = -Infinity;
		for (const row of rows)
			for (const [id, value] of Object.entries(row.values as Record<string, unknown>)) {
				if (!kit.field(id) || value === null || value === undefined || value === '') continue;
				const n = typeof value === 'bigint' ? Number(value) : value;
				if (typeof n !== 'number') count++;
				else if (!Number.isNaN(n)) {
					count++;
					numbers++;
					sum += n;
					if (n < min) min = n;
					if (n > max) max = n;
				}
			}
		return {
			count,
			numbers,
			sum,
			avg: numbers ? sum / numbers : null,
			min: numbers ? min : null,
			max: numbers ? max : null
		};
	}
	kit.add(
		'selection',
		`Read the cells that the user selected: the ranges, the values of each row, and the count, sum, average, minimum and maximum. Max ${limit} rows per call.`,
		{
			type: 'object',
			properties: { offset: { type: 'integer', minimum: 0 } },
			required: [],
			additionalProperties: false
		},
		true,
		(input) => {
			const from = Math.max(0, (input.offset as number) | 0);
			const selected = ranges.selected;
			// A range can go over a column that the agent cannot see, also between two that it can.
			const some = ranges.read(1)[0];
			const hides =
				!!some &&
				(Object.keys(some.values).some((id) => !kit.field(id)) ||
					selected.some((r) => !kit.field(r.anchor.column) || !kit.field(r.focus.column)));
			const all = hides || kit.secret();
			const rows = kit.order(ranges.read(all ? undefined : from + limit + 1), (r) => r.key);
			const page = rows.slice(from, from + limit);
			return {
				ranges: selected.filter((r) => kit.field(r.anchor.column) && kit.field(r.focus.column)),
				rows: page.map((r) => ({ key: r.key, values: visible(r.values as any) })),
				truncated: rows.length > from + limit,
				...(rows.length > from + limit && { nextOffset: from + limit }),
				summary: hides ? totals(rows) : (ranges.summary ?? null)
			};
		}
	);
	if (kit.options.access === 'read') return;
	const cell = {
		type: 'object',
		properties: { key: { type: ['string', 'number'] }, column: { type: 'string' } },
		required: ['key', 'column'],
		additionalProperties: false
	};
	kit.add(
		'select_cells',
		'Select rectangles of cells, so that the user sees them. An empty list clears the selection.',
		{
			type: 'object',
			properties: {
				ranges: {
					type: 'array',
					items: {
						type: 'object',
						properties: { from: cell, to: cell },
						required: ['from'],
						additionalProperties: false
					}
				}
			},
			required: ['ranges'],
			additionalProperties: false
		},
		false,
		(input) => {
			const given = input.ranges as any[];
			if (!Array.isArray(given)) return kit.fail('ranges must be an array');
			const next: CellRange[] = given.map((r) => {
				const anchor = r?.from,
					focus = r?.to ?? r?.from;
				for (const ref of [anchor, focus]) kit.column(ref?.column);
				return {
					anchor: { key: anchor.key, column: anchor.column },
					focus: { key: focus.key, column: focus.column }
				};
			});
			ranges.select(next);
			const done = ranges.selected.length;
			if (done !== next.length) kit.fail('A key is not in the rows that the grid shows');
			return { selected: done };
		}
	);
}
