/** The changes that the panel makes to a model. Each one gives a new model. */
import type { FieldKind } from './fields.js';
import { levelOf, type AnyPivotModel, type DatePart } from './model.js';

export const AREAS = ['filters', 'columns', 'rows', 'values'] as const;
export type Area = (typeof AREAS)[number];
export type Aggregate = NonNullable<AnyPivotModel['values']>[number]['fn'];

/** One field in one area. */
export type Entry = {
	/** It stays the same when the entry changes in its place. */
	id: string;
	area: Area;
	index: number;
	/** Not there for the number of rows. */
	field?: string;
	by?: DatePart;
};

export function entries(model: AnyPivotModel, area: Area): Entry[] {
	const seen = new Map<string, number>();
	return (model[area] ?? []).map((given, index) => {
		const item = typeof given === 'string' ? { field: given } : given;
		const field = item.field;
		const count = seen.get(field ?? '') ?? 0;
		seen.set(field ?? '', count + 1);
		return {
			id: `${area}:${field ?? ''}:${count}`,
			area,
			index,
			field,
			by: 'by' in item ? item.by : undefined
		};
	});
}

export const aggregatesOf = (kind: FieldKind | undefined): Aggregate[] =>
	kind === 'number'
		? ['sum', 'avg', 'min', 'max', 'count', 'first', 'last']
		: kind === 'bigint'
			? ['sum', 'min', 'max', 'count', 'first', 'last']
			: kind === 'date' || kind === 'text'
				? ['count', 'min', 'max', 'first', 'last']
				: ['count', 'first', 'last'];

/** A list of an area without one of its entries. */
const without = <T>(list: readonly T[] | undefined, index: number) =>
	(list ?? []).filter((_, i) => i !== index);
const within = <T>(list: readonly T[], item: T, at = list.length) => [
	...list.slice(0, at),
	item,
	...list.slice(at)
];

export function remove(model: AnyPivotModel, entry: Pick<Entry, 'area' | 'index'>): AnyPivotModel {
	const next = { ...model, [entry.area]: without<unknown>(model[entry.area], entry.index) };
	return tidy(next as AnyPivotModel);
}

/** Without a level or a value, the sort by one of its columns says nothing. */
function tidy(model: AnyPivotModel): AnyPivotModel {
	if (model.sort && model.sort.column !== 'pv:rows') delete model.sort;
	return model;
}

/**
 * Puts a field in an area, at a position. `from` is its entry, when it is in an area already. A level is one
 * time in the rows and the columns, and a field has one filter.
 */
export function place(
	model: AnyPivotModel,
	{ field, kind }: { field?: string; kind?: FieldKind },
	area: Area,
	at?: number,
	from?: Pick<Entry, 'area' | 'index'>
): AnyPivotModel {
	const given = from && model[from.area]?.[from.index];
	const item = typeof given === 'string' ? { field: given } : (given ?? { field });
	// The number of rows is only a value.
	if (field === undefined && area !== 'values') return model;
	let next: AnyPivotModel = { ...model };
	let target = at;
	const take = (side: Area, index: number) => {
		next = { ...next, [side]: without<unknown>(next[side], index) };
		if (side === area && target !== undefined && index < target) target--;
	};
	const by = 'by' in item ? item.by : undefined;
	const level = kind === 'date' ? (by ?? (area === 'filters' ? undefined : 'year')) : undefined;
	// Moving inside one area: `at` is the position that the entry has at the end.
	if (from && from.area === area) {
		const list = without<unknown>(model[area], from.index);
		return tidy({ ...model, [area]: within(list, given, at) } as AnyPivotModel);
	}
	if (from) take(from.area, from.index);
	if (area === 'rows' || area === 'columns')
		for (const side of ['rows', 'columns'] as const) {
			const index = (next[side] ?? []).findIndex((other) => {
				const o = levelOf(other);
				return o.field === field && o.by === level;
			});
			if (index >= 0) take(side, index);
		}
	if (area === 'filters') {
		const index = (next.filters ?? []).findIndex((other) => other.field === field);
		if (index >= 0) take('filters', index);
	}
	const made =
		area === 'values'
			? field === undefined
				? { fn: 'count' as const }
				: { field, fn: aggregatesOf(kind)[0] }
			: area === 'filters'
				? {
						field: field!,
						...(level && { by: level }),
						...(from && 'values' in item && { values: item.values })
					}
				: level
					? { field: field!, by: level }
					: field!;
	return tidy({
		...next,
		[area]: within<unknown>(next[area] ?? [], made, target)
	} as AnyPivotModel);
}

/** Changes one entry in its place. */
export function change(
	model: AnyPivotModel,
	entry: Pick<Entry, 'area' | 'index'>,
	patch: Record<string, unknown>
): AnyPivotModel {
	const list = (model[entry.area] ?? []).map((given, i) => {
		if (i !== entry.index) return given;
		const item: Record<string, unknown> = {
			...(typeof given === 'string' ? { field: given } : given),
			...patch
		};
		for (const key in item) if (item[key] === undefined) delete item[key];
		return item;
	});
	return tidy({ ...model, [entry.area]: list } as AnyPivotModel);
}

/** A field goes away from all the areas. */
export function drop(model: AnyPivotModel, field: string): AnyPivotModel {
	const next: Record<string, unknown> = { ...model };
	for (const area of AREAS)
		if (model[area])
			next[area] = (model[area] as (string | { field?: string })[]).filter(
				(item) => (typeof item === 'string' ? item : item.field) !== field
			);
	return tidy(next as AnyPivotModel);
}
