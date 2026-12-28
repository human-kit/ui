/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/** The fields that a pivot can use, their values as levels, and their texts. */
import type { ColumnDef } from '../core.js';
import { isBlank, read } from '../data/values.js';
import type { LevelSpec, LevelValue } from './engine.js';
import type { GridPivotMessages } from './messages.js';
import type { AnyPivotModel, DatePart } from './model.js';

export type FieldKind = 'text' | 'number' | 'bigint' | 'boolean' | 'date';

export type PivotFieldInfo = {
	id: string;
	label: string;
	kind: FieldKind;
	/** The column of the grid with this field, for its format. */
	column?: ColumnDef<any>;
	get(row: unknown): unknown;
};

const ISO = /^\d{4}-\d\d-\d\d($|[T ])/;

const kindOf = (v: unknown): FieldKind | undefined =>
	typeof v === 'number'
		? 'number'
		: typeof v === 'bigint'
			? 'bigint'
			: typeof v === 'boolean'
				? 'boolean'
				: v instanceof Date
					? 'date'
					: typeof v === 'string'
						? ISO.test(v)
							? 'date'
							: 'text'
						: undefined;

/** `firstName` and `first_name` give `First name`. */
const words = (field: string) => {
	const text = field
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.trim()
		.toLowerCase();
	return text ? text[0].toUpperCase() + text.slice(1) : field;
};

/** The first value of a field that is not empty, in the first rows. */
function sample(items: readonly unknown[], get: (row: unknown) => unknown): unknown {
	for (let i = 0; i < Math.min(items.length, 1000); i++) {
		const v = get(items[i]);
		if (!isBlank(v)) return v;
	}
}

/** The fields of the columns first, in their order, and then the other fields of the rows. */
export function fieldsOf(
	columns: readonly ColumnDef<any>[],
	items: readonly unknown[]
): PivotFieldInfo[] {
	const out: PivotFieldInfo[] = [];
	const taken = new Set<string>();
	const add = (id: string, column: ColumnDef<any> | undefined, get: (row: unknown) => unknown) => {
		if (taken.has(id)) return;
		const kind = kindOf(sample(items, get));
		if (!kind) return;
		taken.add(id);
		out.push({ id, label: column?.textValue ?? column?.header ?? words(id), kind, column, get });
	};
	for (const c of columns) {
		if (c.kind === 'selection') continue;
		const accessor = c.accessor as ((row: unknown) => unknown) | undefined;
		if (accessor) add(c.id, c, accessor);
		else {
			const field = c.accessorKey ?? c.id;
			add(field, c, (row) => read(row, field));
		}
	}
	const first = items[0];
	if (first && typeof first === 'object')
		for (const field of Object.keys(first))
			if (field !== 'id') add(field, undefined, (row) => read(row, field));
	return out;
}

type Parts = { y: number; m: number; d: number };
/** The day of a `Date`, in local time, or of a text of a date as it is written. */
function partsOf(v: unknown): Parts | undefined {
	if (v instanceof Date)
		return Number.isNaN(v.getTime())
			? undefined
			: { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
	if (typeof v === 'string' && ISO.test(v))
		return { y: +v.slice(0, 4), m: +v.slice(5, 7), d: +v.slice(8, 10) };
}
const two = (n: number) => (n < 10 ? `0${n}` : String(n));
const day = ({ y, m, d }: Parts) => `${y}-${two(m)}-${two(d)}`;

/** The ISO week: its year is the year of its Thursday. */
function week({ y, m, d }: Parts): string {
	const date = new Date(Date.UTC(y, m - 1, d));
	const weekday = (date.getUTCDay() + 6) % 7;
	date.setUTCDate(date.getUTCDate() - weekday + 3);
	const year = date.getUTCFullYear();
	const n = 1 + Math.floor((date.getTime() - Date.UTC(year, 0, 1)) / 6048e5);
	return `${year}-W${two(n)}`;
}

/** The value of a level for one value of a field. */
export function levelValue(v: unknown, by?: DatePart): LevelValue {
	if (by) {
		const parts = partsOf(v);
		if (!parts) return null;
		if (by === 'year') return parts.y;
		if (by === 'quarter') return Math.ceil(parts.m / 3);
		if (by === 'month') return parts.m;
		return by === 'week' ? week(parts) : day(parts);
	}
	if (typeof v === 'string') return v === '' ? null : v;
	if (typeof v === 'number') return Number.isNaN(v) ? null : v;
	if (typeof v === 'boolean') return v;
	if (typeof v === 'bigint') return String(v);
	if (v instanceof Date) {
		const parts = partsOf(v);
		return parts ? day(parts) : null;
	}
	return null;
}

export const levelSpec = (field: PivotFieldInfo, by?: DatePart): LevelSpec => ({
	get: (row) => levelValue(field.get(row), by)
});

/** The text of a value of a level. */
export function levelText(
	value: LevelValue,
	field: PivotFieldInfo,
	by: DatePart | undefined,
	words: GridPivotMessages,
	locale: string | undefined,
	yesNo: { yes: string; no: string }
): string {
	if (value === null) return words.blank;
	if (by === 'year') return String(value);
	if (by === 'quarter') return words.quarter(value as number);
	if (by === 'month') {
		const name = new Date(2001, (value as number) - 1, 1).toLocaleDateString(locale, {
			month: 'long'
		});
		return name[0].toLocaleUpperCase(locale) + name.slice(1);
	}
	if (by === 'week') {
		const [year, n] = (value as string).split('-W');
		return words.week(+n, +year);
	}
	if (by === 'day' || field.kind === 'date') {
		const parts = partsOf(value);
		if (parts) return new Date(parts.y, parts.m - 1, parts.d).toLocaleDateString(locale);
	}
	if (typeof value === 'boolean') return value ? yesNo.yes : yesNo.no;
	const format = field.column?.format;
	// A format with a second parameter needs a row, and a level has none.
	if (format && format.length < 2)
		return format(field.kind === 'bigint' ? BigInt(value) : value, undefined as never);
	return typeof value === 'number' ? value.toLocaleString(locale) : String(value);
}

/** The items that pass the filters of the model. */
export function filterItems(
	items: readonly unknown[],
	model: AnyPivotModel,
	fields: ReadonlyMap<string, PivotFieldInfo>
): readonly unknown[] {
	const tests: ((row: unknown) => boolean)[] = [];
	for (const filter of model.filters ?? []) {
		const field = fields.get(filter.field);
		if (!field || !filter.values) continue;
		const keep = new Set(filter.values);
		const by = filter.by;
		tests.push((row) => keep.has(levelValue(field.get(row), by)));
	}
	return tests.length ? items.filter((row) => tests.every((test) => test(row))) : items;
}
