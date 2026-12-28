/**
 * From the cube to what the grid shows: the generated columns with their header groups, the tree of rows,
 * the line of the grand total, and the value and the text of each cell.
 */
import type { ColumnDef, Width } from '../core.js';
import { showPivotAs, type ShowPivotAs } from '../data/show-as.js';
import { compareValues, isBlank } from '../data/values.js';
import type { ColumnGroupDef } from '../types.js';
import type { Cube, LevelValue, Node } from './engine.js';
import { levelText, type PivotFieldInfo } from './fields.js';
import type { GridPivotMessages } from './messages.js';
import { levelOf, type AnyPivotModel } from './model.js';

export const ROWS = 'pv:rows';
const TOTAL = 'pv:total';

/** One row of the pivot. It is a row of the inner grid. */
export type PivotRow = {
	id: string;
	/** The row node of the cube, or -1 for the grand total. */
	node: number;
	label: string;
	children?: PivotRow[];
};

/** One generated column of values. */
export type PivotColumnInfo = {
	id: string;
	/** The column node of the cube, or -1 for the grand total or a pivot without column fields. */
	node: number;
	/** The position of the value in `model.values`. */
	measure: number;
	/** `'leaf'`, the total of a column group, or the grand total. */
	kind: 'leaf' | 'subtotal' | 'total';
	/** The texts of the column levels, from the first one. */
	path: string[];
	/** The values of the column levels. */
	values: LevelValue[];
	/** The text of the value, such as `Sum of Total`. */
	label: string;
};

export type PivotView = {
	columns: ColumnDef<PivotRow>[];
	groups: ColumnGroupDef<string, string>[];
	/** The rows of the first level, sorted. */
	rows: PivotRow[];
	total: PivotRow | undefined;
	/** The generated columns of values, in their order. */
	info: PivotColumnInfo[];
	byId: Map<string, PivotColumnInfo>;
	/** The row node of each row id. The grand total has -1. */
	byKey: Map<string, number>;
	/** The names of the row levels and of the column levels. */
	rowNames: string[];
	columnNames: string[];
	/** The value of a cell as it shows: the aggregate, or what `showAs` makes of it. */
	value(row: number, column: PivotColumnInfo): unknown;
	/** The aggregate of a cell. */
	raw(row: number, column: PivotColumnInfo): unknown;
	text(value: unknown, column: PivotColumnInfo): string;
	/** The number of row nodes. */
	rowCount: number;
};

export type ViewInput = {
	cube: Cube;
	model: AnyPivotModel;
	fields: ReadonlyMap<string, PivotFieldInfo>;
	/** The items that the cube read, for a format that needs a row. */
	items: readonly unknown[];
	words: GridPivotMessages;
	locale: string | undefined;
	yesNo: { yes: string; no: string };
	/** `false` hides the totals of a group row while it is open. */
	isOpen?: (row: PivotRow) => boolean;
};

/** The levels of one side: the field of each one, and its name in the headers. */
export function levelsOf(
	side: AnyPivotModel['rows'],
	fields: ReadonlyMap<string, PivotFieldInfo>,
	words: GridPivotMessages
) {
	return (side ?? []).flatMap((given) => {
		const { field, by } = levelOf(given);
		const info = fields.get(field);
		if (!info) return [];
		return [
			{
				info,
				by,
				name: by ? words.level(info.label, words.part[by]) : info.label
			}
		];
	});
}

/** The values of the model whose fields exist, with their texts. */
export function measuresOf(
	model: AnyPivotModel,
	fields: ReadonlyMap<string, PivotFieldInfo>,
	words: GridPivotMessages
) {
	return (model.values ?? []).flatMap((value) => {
		const info = value.field === undefined ? undefined : fields.get(value.field);
		if (value.field !== undefined && !info) return [];
		const base = value.label ?? (info ? words.measure(value.fn, info.label) : words.rowCount);
		const label =
			value.showAs && !value.label ? words.shownAs(base, words.show[value.showAs]) : base;
		return [{ ...value, info, label }];
	});
}

const PERCENT = new Set<ShowPivotAs>([
	'percentOfTotal',
	'percentOfRowTotal',
	'percentOfColumnTotal',
	'percentOfParent',
	'percentDifference',
	'percentRunningTotal'
]);

export function pivotView(input: ViewInput): PivotView {
	const { cube, model, fields, items, words, locale, yesNo, isOpen } = input;
	const rowLevels = levelsOf(model.rows, fields, words);
	const columnLevels = levelsOf(model.columns, fields, words);
	const measures = measuresOf(model, fields, words);
	const several = measures.length > 1;
	const depth = columnLevels.length;
	const labels = (levels: typeof rowLevels, node: Node) =>
		levelText(node.value, levels[node.depth].info, levels[node.depth].by, words, locale, yesNo);
	const columnLabel = (node: number) => labels(columnLevels, cube.columns[node]);

	// ───── the generated columns ─────
	const info: PivotColumnInfo[] = [];
	const byId = new Map<string, PivotColumnInfo>();
	const chain = (node: number) => {
		const out: number[] = [];
		for (let at = node; at >= 0; at = cube.columns[at].parent) out.unshift(at);
		return out;
	};
	const add = (node: number, measure: number, kind: PivotColumnInfo['kind']) => {
		const id = `${kind === 'total' ? TOTAL : `pv:${node < 0 ? '' : cube.columns[node].key}`}:${measure}`;
		const path = chain(node);
		const column: PivotColumnInfo = {
			id,
			node,
			measure,
			kind,
			path: path.map(columnLabel),
			values: path.map((n) => cube.columns[n].value),
			label: measures[measure].label
		};
		info.push(column);
		byId.set(id, column);
		return column;
	};
	const headers = new Map<string, string>();
	const leaf = (node: number, measure: number, kind: PivotColumnInfo['kind'], header: string) => {
		const column = add(node, measure, kind);
		headers.set(column.id, header);
		return column.id;
	};
	type Child = ColumnGroupDef<string, string>['columns'][number];
	const groups: ColumnGroupDef<string, string>[] = [];
	const always = !!model.subtotals?.columns;
	const each = measures.map((_, m) => m);

	const walk = (node: number): Child[] => {
		const current = cube.columns[node];
		if (current.depth === depth - 1) {
			if (!several) return each.map((m) => leaf(node, m, 'leaf', columnLabel(node)));
			return [
				{
					id: `pv:l:${current.key}`,
					header: columnLabel(node),
					columns: each.map((m) => leaf(node, m, 'leaf', measures[m].label))
				}
			];
		}
		const inside = current.children
			.flatMap(walk)
			.map((child): Child =>
				typeof child === 'string'
					? { column: child, show: 'open' }
					: 'columns' in child
						? { ...child, show: 'open' }
						: child
			);
		const sums: Child[] = several
			? [
					{
						id: `pv:t:${current.key}`,
						header: words.total,
						columns: each.map((m) => leaf(node, m, 'subtotal', measures[m].label)),
						...(!always && { show: 'closed' as const })
					}
				]
			: each.map((m) => {
					const id = leaf(node, m, 'subtotal', words.total);
					return always ? id : { column: id, show: 'closed' as const };
				});
		return [
			{ id: `pv:g:${current.key}`, header: columnLabel(node), columns: [...inside, ...sums] }
		];
	};

	let top: Child[] = [];
	if (depth) {
		top = cube.columnRoots.flatMap(walk);
		if (model.totals?.columns !== false && measures.length) {
			if (several)
				top.push({
					id: 'pv:total',
					header: words.grandTotal,
					columns: each.map((m) => leaf(-1, m, 'total', measures[m].label))
				});
			else top.push(leaf(-1, 0, 'total', words.grandTotal));
		}
		if (measures.length === 1 && cube.columnRoots.length)
			// One value: a title above all the columns says what the numbers are.
			groups.push({ id: 'pv:value', header: measures[0].label, columns: top });
		else
			for (const child of top)
				if (typeof child !== 'string' && 'columns' in child) groups.push(child);
	} else for (const m of each) leaf(-1, m, 'leaf', measures[m].label);

	// ───── the values ─────
	const raw = (row: number, column: PivotColumnInfo) =>
		cube.value(row, column.node, column.measure);
	let shown: ((row: number, column: PivotColumnInfo) => unknown) | undefined;
	if (measures.some((m) => m.showAs)) {
		const parents = Int32Array.from(cube.rows, (node) => node.parent);
		// The order of the rows for a difference and a running total: the order of their values, or of
		// their names when the user sorts by name.
		const down = model.sort?.column === ROWS && model.sort.direction === 'descending';
		const order: number[] = [];
		const visit = (nodes: readonly number[]) => {
			for (let k = 0; k < nodes.length; k++) {
				const node = nodes[down ? nodes.length - 1 - k : k];
				order.push(node);
				visit(cube.rows[node].children);
			}
		};
		visit(cube.rowRoots);
		const list = { length: order.length, group: order };
		const given = info.map((c) => ({
			id: c.id,
			measure: `m${c.measure}`,
			// The column of the grand total is in no family.
			path: c.kind === 'total' ? [TOTAL, ''] : c.values,
			leaf: c.node
		}));
		const position = new Map(info.map((c, k) => [c.id, k]));
		const calculator = showPivotAs({
			rows: { parents, flatten: () => list },
			columns: given,
			value: (row: number, column: { leaf: number; measure: string }) =>
				cube.value(row, column.leaf, +column.measure.slice(1)),
			total: (row: number) =>
				Object.fromEntries(measures.map((_, m) => [`m${m}`, cube.value(row, -1, m)]))
		} as never);
		shown = (row, column) => {
			const measure = measures[column.measure];
			if (!measure.showAs) return raw(row, column);
			if (column.kind === 'total' && measure.along === 'columns') return null;
			return calculator.value(row, given[position.get(column.id)!] as never, measure.showAs, {
				along: measure.along
			});
		};
	}
	const value = shown ?? raw;

	// ───── the texts ─────
	const first = new Map<number, unknown>();
	const text = (v: unknown, column: PivotColumnInfo): string => {
		if (v === null || v === undefined) return '';
		const measure = measures[column.measure];
		const as = measure.showAs;
		if (typeof v === 'number' && as && PERCENT.has(as))
			return v.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 });
		if (as === 'rank' || (measure.fn === 'count' && !as))
			return (v as number).toLocaleString(locale);
		const field = measure.info;
		const format = field?.column?.format;
		if (format) {
			if (format.length < 2) return format(v, undefined as never);
			// A format that needs a row gets the first one of the column.
			let row = first.get(column.measure);
			if (row === undefined) {
				row = items.find((r) => !isBlank(field!.get(r)));
				first.set(column.measure, row);
			}
			if (row !== undefined) return format(v, row as never);
		}
		if (v instanceof Date) return v.toLocaleDateString(locale);
		if (typeof v === 'number') return v.toLocaleString(locale, { maximumFractionDigits: 2 });
		if (typeof v === 'bigint') return v.toLocaleString(locale);
		if (typeof v === 'boolean') return v ? yesNo.yes : yesNo.no;
		return String(v);
	};

	// ───── the rows ─────
	const sorted = model.sort;
	const by = sorted && sorted.column !== ROWS ? byId.get(sorted.column) : undefined;
	const sign = sorted?.direction === 'descending' ? -1 : 1;
	const byKey = new Map<string, number>([[TOTAL, -1]]);
	const make = (nodes: readonly number[]): PivotRow[] => {
		const out = nodes.map((node): PivotRow => {
			const current = cube.rows[node];
			const row: PivotRow = {
				id: `r:${current.key}`,
				node,
				label: labels(rowLevels, current)
			};
			byKey.set(row.id, node);
			if (current.children.length) row.children = make(current.children);
			return row;
		});
		if (by) {
			const values = new Map(out.map((row) => [row, value(row.node, by)]));
			out.sort((a, b) => {
				const x = values.get(a),
					y = values.get(b);
				if (isBlank(x) || isBlank(y)) return Number(isBlank(x)) - Number(isBlank(y));
				return compareValues(x as never, y as never) * sign;
			});
		} else if (sorted?.column === ROWS && sign < 0) {
			// Empty names stay last.
			const blanks = out.filter((row) => cube.rows[row.node].value === null);
			return [...out.filter((row) => cube.rows[row.node].value !== null).reverse(), ...blanks];
		}
		return out;
	};
	const rows = make(cube.rowRoots);
	const total: PivotRow | undefined =
		rowLevels.length && model.totals?.rows === false
			? undefined
			: { id: TOTAL, node: -1, label: words.grandTotal };

	// ───── the columns of the inner grid ─────
	const groupTotals = model.subtotals?.rows !== false;
	const columns: ColumnDef<PivotRow>[] = [
		{
			id: ROWS,
			header: rowLevels.map((l) => l.name).join(' / ') || words.values,
			accessor: (row) => row.label,
			rowHeader: true,
			sortable: rowLevels.length > 0,
			pin: 'left',
			tree: true,
			defaultWidth: '1.4fr' as Width,
			// Narrow enough to leave room for a value on a phone.
			minWidth: rowLevels.length > 1 ? 160 : 140
		},
		...info.map((column): ColumnDef<PivotRow> => ({
			id: column.id,
			header: headers.get(column.id),
			textValue: [...column.path, column.label].join(', '),
			accessor: (row) =>
				!groupTotals && row.children && (isOpen?.(row) ?? true) ? null : value(row.node, column),
			format: (v) => text(v, column),
			align: 'right',
			sortable: true,
			defaultWidth: '1fr' as Width,
			// "Grand total" is longer than the other titles of one word.
			minWidth: column.kind === 'total' && !several ? 136 : 112,
			...(column.kind !== 'leaf' && { class: 'hkg-pv-total', headerClass: 'hkg-pv-total' })
		}))
	];

	return {
		columns,
		groups,
		rows,
		total,
		info,
		byId,
		byKey,
		rowNames: rowLevels.map((l) => l.name),
		columnNames: columnLevels.map((l) => l.name),
		value,
		raw,
		text,
		rowCount: cube.rows.length
	};
}
