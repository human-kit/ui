/**
 * Computed columns: values that a function makes from a row. Each module takes them in the `computed`
 * option, and then its field names, operators and aggregates include them.
 */
import { read } from './values.js';

export type ComputedColumn<R> = {
	id: string;
	header?: string;
	accessor: (row: R) => unknown;
};
/** Computed columns of rows of any type, for the code that only calls them. */
export type Computed = readonly {
	readonly id: string;
	readonly header?: string;
	readonly accessor: (row: never) => unknown;
}[];

type One<E> = E extends { id: infer I; accessor: (row: never) => infer V }
	? string extends I
		? never
		: { id: I; value: V }
	: never;
type Entry<C> = C extends readonly (infer E)[] ? One<E> : never;
type Virtual<C> = { [E in Entry<C> as E['id'] & string]: E['value'] };

/** The row with one more field for each computed column. Field names and value types come from it. */
export type WithComputed<R, C> = [Entry<C>] extends [never]
	? R
	: R extends unknown
		? Omit<R, keyof Virtual<C>> & Virtual<C>
		: never;

/** Keeps the ids and the value types of the columns. The type of `row` comes from the items. */
export function defineComputed<R, const C extends readonly ComputedColumn<R>[]>(
	_items: readonly R[],
	columns: C
): C {
	return columns;
}

/** The function that gives the value of a field or of a computed column. */
export function getter(field: string, computed?: Computed): (row: unknown) => unknown {
	const column = computed?.find((c) => c.id === field);
	if (column) return column.accessor as (row: unknown) => unknown;
	return (row) => read(row, field);
}
