/**
 * Shows an aggregate in relation to other aggregates: a part of a total, the difference from the member
 * before, a running total or a rank. A part is a fraction, so `0.25` is 25 %.
 */
import type { Aggregates } from './aggregate.js';
import type { Group, Grouping, GroupSort } from './group.js';
import type { Pivot, PivotColumn } from './pivot.js';

/** The measures of numbers and big integers. */
export type NumericMeasure<Out> = {
	[N in keyof Out]-?: [NonNullable<Out[N]>] extends [never]
		? never
		: [NonNullable<Out[N]>] extends [number | bigint]
			? N
			: never;
}[keyof Out];

export type ShowAs =
	| 'percentOfTotal'
	/** Of the group that holds this one. */
	| 'percentOfParent'
	| 'difference'
	| 'percentDifference'
	| 'runningTotal'
	| 'percentRunningTotal'
	/** 1 is the largest. Equal values have the same rank. */
	| 'rank';
/** A pivot also has the total of a row and of a column. */
export type ShowPivotAs = ShowAs | 'percentOfRowTotal' | 'percentOfColumnTotal';

export type ShowOptions = {
	/** The member for a difference. The default is the one before. */
	from?: 'previous' | 'first';
	/** The order of a rank. The default is `'descending'`. */
	order?: 'ascending' | 'descending';
};
export type ShowPivotOptions = ShowOptions & {
	/** The members of a difference, a running total and a rank. The default is `'rows'`. */
	along?: 'rows' | 'columns';
};

/** A difference and a running total have the type of the measure. Each other result is a number. */
export type Shown<T, M> = M extends 'difference' | 'runningTotal'
	? Extract<T, number | bigint> | null
	: number | null;

type Value = number | bigint | null;
const numeric = (v: unknown): Value =>
	typeof v === 'bigint' || (typeof v === 'number' && Number.isFinite(v)) ? v : null;

function part(value: Value, total: Value): number | null {
	if (value === null || total === null) return null;
	const out = Number(value) / Number(total);
	return Number.isFinite(out) ? out : null;
}

const plus = (a: Value, b: Value): Value =>
	a === null ? b : b === null ? a : (a as number) + (b as number);

/** What the members that are next to each other share. It is made one time. */
export type Series = { values: Value[]; running?: Value[]; ascending?: number[] };

export function among(series: Series, at: number, as: ShowAs, options: ShowOptions): Value {
	const { values } = series;
	const value = values[at];
	if (as === 'difference' || as === 'percentDifference') {
		const from = options.from === 'first' ? 0 : at - 1;
		const base = from < 0 ? null : values[from];
		if (value === null || base === null) return null;
		const difference = (value as number) - (base as number);
		return as === 'difference' ? difference : part(difference, base);
	}
	if (as === 'runningTotal' || as === 'percentRunningTotal') {
		if (!series.running) {
			let sum: Value = null;
			series.running = values.map((v) => (sum = plus(sum, v)));
		}
		const sum = series.running[at];
		return as === 'runningTotal' ? sum : part(sum, series.running[values.length - 1]);
	}
	if (value === null) return null;
	const list = (series.ascending ??= values
		.filter((v) => v !== null)
		.map(Number)
		.sort((a, b) => a - b));
	const target = Number(value);
	const ascending = options.order === 'ascending';
	// The number of values before this one in the order of the rank.
	let low = 0;
	for (let high = list.length; low < high;) {
		const middle = (low + high) >> 1;
		if (ascending ? list[middle] < target : list[middle] <= target) low = middle + 1;
		else high = middle;
	}
	return (ascending ? low : list.length - low) + 1;
}

type Rows = Pick<Grouping<unknown, unknown, unknown>, 'parents' | 'flatten'>;

/** The groups next to each other, in the order of the grouping. */
function siblings(rows: Rows, sort: GroupSort<never> | undefined) {
	const list = rows.flatten({ leaves: false, sort: sort as GroupSort<unknown> | undefined });
	const members = new Map<number, number[]>();
	const position = new Map<number, number>();
	for (let i = 0; i < list.length; i++) {
		const group = list.group[i];
		const parent = rows.parents[group];
		let found = members.get(parent);
		if (!found) members.set(parent, (found = []));
		position.set(group, found.push(group) - 1);
	}
	return { members, position };
}

/**
 * The values of a grouping in relation to each other. `sort` is the order of the groups, as for
 * `flatten`. Make it again after a change of the rows.
 */
export function showAs<R, E, V, Out>(
	grouping: Grouping<R, E, V>,
	totals: Pick<Aggregates<never, Out>, 'get'>,
	{ sort }: { sort?: GroupSort<Group<NoInfer<V>, NoInfer<E>>> } = {}
) {
	const rows = grouping as unknown as Rows;
	let tree: ReturnType<typeof siblings> | undefined;
	const known = new Map<string, Series>();
	const read = (group: number, name: PropertyKey) =>
		numeric((totals.get(group) as Record<PropertyKey, unknown>)[name]);
	return {
		/** `null` when the value does not exist. Group -1 is the total of all rows. */
		value<N extends NumericMeasure<Out>, const M extends ShowAs>(
			group: number,
			name: N,
			as: M,
			options: ShowOptions = {}
		): Shown<Out[N], M> {
			type Result = Shown<Out[N], M>;
			if (as === 'percentOfTotal' || as === 'percentOfParent') {
				const above = as === 'percentOfTotal' || group < 0 ? -1 : rows.parents[group];
				return part(read(group, name), read(above, name)) as Result;
			}
			tree ??= siblings(rows, sort as GroupSort<never> | undefined);
			const at = tree.position.get(group);
			if (at === undefined) return null as Result;
			const parent = rows.parents[group];
			const id = `${parent} ${String(name)}`;
			let series = known.get(id);
			if (!series) {
				const values = tree.members.get(parent)!.map((g) => read(g, name));
				known.set(id, (series = { values }));
			}
			return among(series, at, as, options) as Result;
		}
	};
}

/** The same for the cells of a pivot. */
export function showPivotAs<R, E, P, Out, V>(
	pivot: Pivot<R, E, P, Out, V>,
	{ sort }: { sort?: GroupSort<Group<NoInfer<V>, NoInfer<E>>> } = {}
) {
	const rows = pivot.rows as unknown as Rows;
	type Column = PivotColumn<keyof Out & string, unknown>;
	const cell = (group: number, column: Column): Value =>
		numeric(pivot.value(group, column as never));
	const total = (group: number, column: Column): Value =>
		numeric((pivot.total(group) as Record<string, unknown>)[column.measure]);
	let tree: ReturnType<typeof siblings> | undefined;
	let across: Map<string, Column[]> | undefined;
	const known = new Map<string, Series>();
	/** The columns of one measure with the same values of all pivot fields but the last one. */
	const family = (column: Column) => {
		const key = (c: Column) => JSON.stringify([c.measure, c.path.slice(0, -1).map(String)]);
		if (!across) {
			across = new Map();
			for (const c of pivot.columns as readonly Column[]) {
				const found = across.get(key(c));
				if (found) found.push(c);
				else across.set(key(c), [c]);
			}
		}
		return { id: key(column), members: across.get(key(column)) ?? [] };
	};
	return {
		value<N extends keyof Out & string, const M extends ShowPivotAs>(
			group: number,
			column: PivotColumn<N, unknown>,
			as: M,
			options: ShowPivotOptions = {}
		): Shown<Out[N], M> {
			type Result = Shown<Out[N], M>;
			const given = column as unknown as Column;
			const how: ShowPivotAs = as;
			if (how === 'percentOfTotal') return part(cell(group, given), total(-1, given)) as Result;
			if (how === 'percentOfRowTotal')
				return part(cell(group, given), total(group, given)) as Result;
			if (how === 'percentOfColumnTotal')
				return part(cell(group, given), cell(-1, given)) as Result;
			if (how === 'percentOfParent') {
				const above = group < 0 ? -1 : rows.parents[group];
				return part(cell(group, given), cell(above, given)) as Result;
			}
			let id: string;
			let at: number;
			let values: () => Value[];
			if (options.along === 'columns') {
				const { id: name, members } = family(given);
				id = `c ${group} ${name}`;
				at = members.findIndex((c) => c.id === given.id);
				values = () => members.map((c) => cell(group, c));
			} else {
				tree ??= siblings(rows, sort as GroupSort<never> | undefined);
				const parent = group < 0 ? undefined : rows.parents[group];
				id = `r ${parent} ${given.id}`;
				at = tree.position.get(group) ?? -1;
				values = () => tree!.members.get(parent!)!.map((g) => cell(g, given));
			}
			if (at < 0) return null as Result;
			let series = known.get(id);
			if (!series) known.set(id, (series = { values: values() }));
			return among(series, at, how, options) as Result;
		}
	};
}
