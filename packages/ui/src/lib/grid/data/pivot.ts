import {
	aggregate,
	type Aggregated,
	type Aggregates,
	type Hierarchy,
	type MeasureMap
} from './aggregate.js';
import type { ComputedColumn, WithComputed } from './computed.js';
import { groupRows, type Group, type GroupBy, type Grouping, type GroupOptions } from './group.js';

export type PivotColumn<N, V> = {
	readonly id: string;
	/** The name of the measure. */
	readonly measure: N;
	/** The value of each pivot field. */
	readonly path: readonly V[];
	/** The group of this column in the pivot fields, or -1 without pivot fields. */
	readonly leaf: number;
};

export type Pivot<R, E, P, Out, V = R> = {
	/** The row groups. Use `rows.flatten` for the list to show. */
	readonly rows: Grouping<R, E, V>;
	/** One column for each value of the pivot fields and for each measure, in ascending order. */
	readonly columns: readonly PivotColumn<keyof Out & string, Group<V, P>['value']>[];
	/** The value of one cell, or `null` when no row is in it. Group -1 is the total of the column. */
	value<N extends keyof Out>(
		group: number,
		column: { readonly measure: N; readonly leaf: number }
	): Out[N] | null;
	/** The total of a row group for each measure, through all columns. */
	total(group: number): Out;
};

/** Row groups by pivot fields, with one or more measures. */
export function pivot<
	R,
	const G extends readonly GroupBy<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>>[],
	const P extends readonly GroupBy<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>>[],
	const M extends MeasureMap<WithComputed<NoInfer<R>, NoInfer<C>>, M>,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	{ rows: by, columns: across, values }: { rows: G; columns: P; values: M },
	options: GroupOptions<NoInfer<R>> & { computed?: C } = {}
): Pivot<R, G[number], P[number], Aggregated<WithComputed<R, C>, M>, WithComputed<R, C>> {
	type V = WithComputed<R, C>;
	type Out = Aggregated<V, M>;
	// The inner calls take the specs as they are: this signature already checked them.
	const group = groupRows as unknown as (
		list: readonly R[],
		by: readonly unknown[],
		options: object
	) => Grouping<R, never, V>;
	const measure = aggregate as unknown as (
		hierarchy: Hierarchy,
		list: readonly R[],
		values: object,
		options: object
	) => Aggregates<R, Out>;
	const rows = group(items, by, options) as unknown as Grouping<R, G[number], V>;
	const cross = group(items, across, options) as unknown as Grouping<R, P[number], V>;
	const names = Object.keys(values) as (keyof Out & string)[];
	type Value = Group<V, P[number]>['value'];
	type Column = PivotColumn<keyof Out & string, Value>;
	const columns: Column[] = [];
	// TypeScript does not read the members of a group while the row type is not known.
	const info = (g: number) => cross.group(g) as unknown as { key: string; value: Value };
	const addColumns = (leaf: number) => {
		const path: Value[] = [];
		let key = '';
		if (leaf >= 0) {
			key = info(leaf).key;
			for (let g = leaf; g >= 0; g = cross.parents[g]) path.unshift(info(g).value);
		}
		for (const name of names)
			columns.push({ id: `${key}\u001f${name}`, measure: name, path, leaf });
	};
	if (across.length) {
		const list = cross.flatten({ sort: 'ascending', leaves: false });
		for (let i = 0; i < list.length; i++)
			if (list.depth[i] === across.length - 1) addColumns(list.group[i]);
	} else addColumns(-1);

	// A cell is a row group in one column. Its parent is the parent row group in the same column.
	const width = cross.groupCount + 1;
	const cells = new Map<number, number>();
	const parents: number[] = [];
	const cellOf = (at: number, leaf: number): number => {
		const key = (at + 1) * width + leaf + 1;
		let cell = cells.get(key);
		if (cell === undefined) {
			const above = at < 0 ? -1 : cellOf(rows.parents[at], leaf);
			cell = parents.push(above) - 1;
			cells.set(key, cell);
		}
		return cell;
	};
	const cellRow = new Int32Array(items.length).fill(-2);
	for (let k = 0; k < rows.order.length; k++) {
		const i = rows.order[k];
		if (rows.rowGroup[i] !== -2) cellRow[i] = cellOf(rows.rowGroup[i], cross.rowGroup[i]);
	}
	const crossing: Hierarchy = {
		groupCount: parents.length,
		parents: Int32Array.from(parents),
		rowGroup: cellRow,
		order: rows.order
	};
	const inside = measure(crossing, items, values, options);
	const sums = measure(rows, items, values, options);
	return {
		rows,
		columns,
		value(at, column) {
			const cell = cells.get((at + 1) * width + column.leaf + 1);
			return cell === undefined ? null : inside.value(cell, column.measure);
		},
		total: sums.get
	};
}
