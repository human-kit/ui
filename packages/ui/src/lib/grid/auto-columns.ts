/** Columns from the fields of the first rows, for a grid without `columns`. */
import type { Width } from './core.js';
import type { Source } from './source.js';

export type AutoColumn<K extends string = string> = {
	accessorKey: K;
	header: string;
	sortable: boolean;
	resizable: boolean;
	defaultWidth: Width;
	minWidth?: number;
	align?: 'right';
	rowHeader?: boolean;
	format?: (value: unknown) => string;
};

/** What a column of one field changes. `false` removes the column. */
export type AutoColumnOptions =
	false | Partial<Omit<AutoColumn, 'accessorKey' | 'format'>> | undefined;

type Field<A> = A extends unknown ? Extract<keyof A, string> : never;

/** How many rows give the fields and their types. */
const SAMPLE = 20;

/** `'unitPrice'` and `'unit_price'` give `'Unit price'`. */
const title = (key: string) => {
	const words = key
		.replace(/([a-z\d])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.trim()
		.toLowerCase();
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A field with the name of an id is a name of a thing, not a quantity. */
const isId = (key: string) => /^id$|[a-z]Id$|_id$/.test(key);

function grow(column: { defaultWidth: Width; minWidth?: number }) {
	column.defaultWidth = '1fr';
	column.minWidth = 160;
}

/**
 * One column for each field with simple values: texts, numbers, booleans and dates. `options` changes or
 * removes columns, by the name of the field. A grid without `columns` uses this function.
 */
export function autoColumns<A>(
	items: readonly A[] | Source<A> | (() => readonly A[] | Source<A>),
	options: { [K in Field<NoInfer<A>>]?: AutoColumnOptions } = {},
	locale?: string
): AutoColumn<Field<A>>[] {
	const data = typeof items === 'function' ? items() : items;
	const array = Array.isArray(data) ? (data as readonly A[]) : undefined;
	/** The type of the first value of each field, or `''` while there is none. */
	const fields = new Map<string, string>();
	for (let i = 0; i < Math.min(SAMPLE, data.length); i++) {
		const row = array ? array[i] : (data as Source<A>).row(i);
		for (const [key, value] of Object.entries(row ?? {})) {
			if (fields.get(key)) continue;
			const type = value instanceof Date ? 'date' : typeof value;
			fields.set(key, value === null || value === undefined ? '' : type);
		}
	}
	const columns: AutoColumn<Field<A>>[] = [];
	for (const [key, type] of fields) {
		const own = (options as Record<string, AutoColumnOptions>)[key];
		if (own === false || type === 'object' || type === 'function' || type === 'symbol') continue;
		const column: AutoColumn<Field<A>> = {
			accessorKey: key as Field<A>,
			header: title(key),
			sortable: true,
			resizable: true,
			defaultWidth: 160
		};
		if ((type === 'number' || type === 'bigint') && !isId(key)) {
			column.align = 'right';
			column.format = (value) => (value as number | null | undefined)?.toLocaleString(locale) ?? '';
		} else if (type === 'date')
			column.format = (value) =>
				(value as Date | null | undefined)?.toLocaleDateString(locale) ?? '';
		// Texts share the width that is free, so the grid has no empty part at its end.
		else if ((type === 'string' || type === '') && !isId(key)) grow(column);
		columns.push({ ...column, ...own });
	}
	// Without a column of text, the last one takes the free width.
	const last = columns.at(-1);
	if (last && !columns.some((c) => c.defaultWidth === '1fr')) grow(last);
	const first = columns.find((c) => !c.align);
	if (first && !columns.some((c) => c.rowHeader)) first.rowHeader = true;
	return columns;
}
