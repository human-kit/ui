/** The tools of an agent for the pivot: one reads it and one sets it. */
import type { ToolKit } from '../agent.js';
import type { GridPivotApi } from './index.js';
import type { AnyPivotModel } from './model.js';

const PARTS = ['year', 'quarter', 'month', 'week', 'day'];
const FNS = ['sum', 'avg', 'min', 'max', 'count', 'first', 'last'];
const SHOWS = [
	'percentOfTotal',
	'percentOfRowTotal',
	'percentOfColumnTotal',
	'percentOfParent',
	'difference',
	'percentDifference',
	'runningTotal',
	'percentRunningTotal',
	'rank'
];
/** The aggregates that need numbers. */
const NUMBERS = new Set(['sum', 'avg']);

const levels = {
	type: 'array',
	items: {
		type: 'object',
		properties: { field: { type: 'string' }, by: { type: 'string', enum: PARTS } },
		required: ['field'],
		additionalProperties: false
	}
};

export function tools<T>(pivot: GridPivotApi<T>, kit: ToolKit): void {
	const max = kit.options.maxRows ?? 200;
	/** Only the fields of the columns that the agent can see: a row can have data without a column. */
	const own = () => pivot.fields.filter((f) => kit.field(f.id));
	const info = () => own().map((f) => ({ id: f.id, label: f.label, type: f.kind }));
	type Area = 'rows' | 'columns' | 'values' | 'filters';
	const hides = (model: AnyPivotModel, areas: readonly Area[]) =>
		areas.some((area) =>
			(model[area] ?? []).some((entry) => {
				const field = typeof entry === 'string' ? entry : entry.field;
				return field !== undefined && !kit.field(field);
			})
		);
	const AREAS = ['rows', 'columns', 'values', 'filters'] as const;

	kit.add(
		'pivot',
		'Reads the pivot: the fields that it can use, the model and the values that the user sees. ' +
			'The values can depend on filters of the grid.',
		{
			type: 'object',
			properties: { limit: { type: 'integer', minimum: 1, maximum: max } },
			required: [],
			additionalProperties: false
		},
		true,
		async (input) => {
			await pivot.settled();
			const view = pivot.controller.view;
			if (hides(pivot.model as AnyPivotModel, AREAS))
				return {
					active: pivot.active,
					fields: info(),
					note: 'The pivot on screen uses columns that you cannot see.'
				};
			const out = { active: pivot.active, model: pivot.model, fields: info() };
			if (!pivot.active || !view) return { ...out, ...pivot.result };
			const limit = Math.min(max, (input.limit as number) ?? 50);
			const rows: unknown[][] = [];
			const walk = (list: typeof view.rows, path: string[]) => {
				for (const row of list) {
					if (rows.length >= limit) return;
					const names = [...path, row.label];
					rows.push([names, ...view.info.map((c) => view.value(row.node, c) ?? null)]);
					if (row.children) walk(row.children, names);
				}
			};
			walk(view.rows, []);
			return {
				...out,
				rowFields: view.rowNames,
				columns: view.info.map((c) => [...c.path, c.label].join(' / ')),
				rows,
				total: view.total ? view.info.map((c) => view.value(-1, c) ?? null) : null,
				rowCount: view.rowCount,
				truncated: view.rowCount > rows.length
			};
		}
	);
	if (kit.options.access === 'read') return;
	kit.add(
		'set_pivot',
		'Changes the pivot that the user sees. Each member that you give replaces that member of the ' +
			'model. "active": false shows the plain rows again. Read the fields with the tool "pivot".',
		{
			type: 'object',
			properties: {
				active: { type: 'boolean' },
				rows: levels,
				columns: levels,
				values: {
					type: 'array',
					items: {
						type: 'object',
						properties: {
							field: { type: 'string', description: 'Omit it to count the rows.' },
							fn: { type: 'string', enum: FNS },
							showAs: { type: 'string', enum: SHOWS },
							along: { type: 'string', enum: ['rows', 'columns'] }
						},
						required: ['fn'],
						additionalProperties: false
					}
				},
				filters: {
					type: 'array',
					items: {
						type: 'object',
						properties: {
							field: { type: 'string' },
							by: { type: 'string', enum: PARTS },
							values: { type: 'array', description: 'The values that stay.' }
						},
						required: ['field'],
						additionalProperties: false
					}
				},
				sort: {
					type: ['object', 'null'],
					properties: {
						column: { type: 'string' },
						direction: { type: 'string', enum: ['ascending', 'descending'] }
					}
				}
			},
			required: [],
			additionalProperties: false
		},
		false,
		async (input) => {
			const fields = new Map(own().map((f) => [f.id, f]));
			const field = (id: unknown) =>
				fields.get(id as string) ??
				kit.fail(`Unknown field: ${String(id)}. Fields: ${[...fields.keys()].join(', ')}`);
			for (const key of ['rows', 'columns', 'values', 'filters'] as const)
				for (const entry of (input[key] ?? []) as {
					field?: string;
					by?: string;
					fn?: string;
					showAs?: string;
				}[]) {
					if (key === 'values' && entry.field === undefined) {
						if (entry.fn !== 'count') kit.fail('A value without a field can only count rows.');
						continue;
					}
					const found = field(entry.field);
					if (entry.by !== undefined && (found.kind !== 'date' || !PARTS.includes(entry.by)))
						kit.fail(`"by" is for fields of dates: ${found.id} is not one.`);
					if (key !== 'values') continue;
					if (!FNS.includes(entry.fn!)) kit.fail(`Unknown aggregate: ${entry.fn}`);
					if (found.kind !== 'number' && (NUMBERS.has(entry.fn!) || entry.showAs))
						kit.fail(`${entry.fn} ${entry.showAs ?? ''} needs numbers: ${found.id} has none.`);
					if (entry.showAs && !SHOWS.includes(entry.showAs))
						kit.fail(`Unknown showAs: ${entry.showAs}`);
				}
			const next = { active: true, ...pivot.model, ...input } as AnyPivotModel;
			if (hides(next, AREAS))
				kit.fail(
					'The pivot uses columns that you cannot see. Give rows, columns, values and filters.'
				);
			if (input.sort === null) delete next.sort;
			if (input.active === undefined) next.active = true;
			pivot.set(next as never);
			await pivot.settled();
			return { active: pivot.active, model: pivot.model, ...pivot.result };
		}
	);
}
