/**
 * How the filters of the columns live in the one filter model of the grid. The model is the only state: the
 * popover, the filter row and the builder read it and write it.
 *
 * The filter of a column is a part of the top `and` whose conditions are all of that column. The builder owns
 * the other parts, and the filters of the columns keep them.
 */
import type { FilterModel } from '../data/filter.js';

/** A node of a model, without the types of the rows. */
export type FilterNode = {
	and?: readonly FilterNode[];
	or?: readonly FilterNode[];
	not?: FilterNode;
	quick?: string;
	fields?: readonly string[];
	field?: string;
	op?: string;
	value?: unknown;
};
export type AnyFilter = FilterModel<Record<string, never>> | FilterNode;

/** The parts of the top `and`. A model that is not an `and` is one part. */
export function partsOf(model: FilterNode | null | undefined): FilterNode[] {
	if (!model) return [];
	return model.and ? [...model.and] : [model];
}

/** The field of a part when all its conditions are of one field. */
export function fieldOf(node: FilterNode): string | undefined {
	if (node.field !== undefined) return node.field;
	const list = node.and ?? node.or;
	if (!list?.length) return undefined;
	const first = list[0].field;
	return first !== undefined && list.every((c) => c.field === first) ? first : undefined;
}

/** Each field that the model reads, for the sign on the column. */
export function fieldsOf(
	node: FilterNode | null | undefined,
	out: Set<string> = new Set()
): Set<string> {
	if (!node) return out;
	if (node.field !== undefined) out.add(node.field);
	for (const child of node.and ?? node.or ?? []) fieldsOf(child, out);
	if (node.not) fieldsOf(node.not, out);
	return out;
}

/** The filter of one column, or `undefined`. */
export function columnPart(
	model: FilterNode | null | undefined,
	field: string
): FilterNode | undefined {
	const found = partsOf(model).filter((part) => fieldOf(part) === field);
	return found.length > 1 ? { and: found } : found[0];
}

const join = (parts: FilterNode[]): FilterNode | undefined =>
	parts.length > 1 ? { and: parts } : parts[0];

/** Puts `next` in the place of the filter of a column. `undefined` removes it. */
export function withColumn(
	model: FilterNode | null | undefined,
	field: string,
	next: FilterNode | undefined
): FilterNode | undefined {
	const parts = partsOf(model),
		at = parts.findIndex((part) => fieldOf(part) === field),
		rest = parts.filter((part) => fieldOf(part) !== field);
	// The conditions and the list of values of one column are two parts of the top `and`.
	if (next) rest.splice(at < 0 ? rest.length : at, 0, ...(next.and ?? [next]));
	return join(rest);
}

/** A condition without a value filters nothing. */
export function complete(node: FilterNode): boolean {
	if (node.op === 'blank' || node.op === 'notBlank') return true;
	const v = node.value;
	if (node.op === 'between') return Array.isArray(v) && v.length === 2 && v.every(present);
	return present(v);
}
const present = (v: unknown) =>
	v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && Number.isNaN(v));

/** The model without the conditions that are not complete. */
export function prune(node: FilterNode | null | undefined): FilterNode | undefined {
	if (!node) return undefined;
	if (node.quick !== undefined) return node.quick.trim() ? node : undefined;
	const key = node.and ? 'and' : node.or ? 'or' : undefined;
	if (key) {
		const list = node[key]!.map(prune).filter((c) => c !== undefined);
		if (!list.length) return undefined;
		return list.length === 1 && key === 'and' ? list[0] : { [key]: list };
	}
	if (node.not) {
		const inner = prune(node.not);
		return inner && { not: inner };
	}
	return complete(node) ? node : undefined;
}

export type FilterType = 'text' | 'number' | 'bigint' | 'date' | 'boolean' | 'set' | 'custom';

export const OPERATORS: Record<Exclude<FilterType, 'set' | 'custom'>, readonly string[]> = {
	text: [
		'contains',
		'notContains',
		'equals',
		'notEquals',
		'startsWith',
		'endsWith',
		'blank',
		'notBlank'
	],
	number: ['=', '!=', '<', '<=', '>', '>=', 'between', 'blank', 'notBlank'],
	bigint: ['=', '!=', '<', '<=', '>', '>=', 'between', 'blank', 'notBlank'],
	date: ['=', '!=', '<', '<=', '>', '>=', 'between', 'blank', 'notBlank'],
	boolean: ['=', 'blank', 'notBlank']
};

/** The operators of a field of this type, also the ones of a list of values. */
export function operatorsOf(type: FilterType): readonly string[] {
	if (type === 'set' || type === 'custom') return ['in', 'notIn', 'blank', 'notBlank'];
	return type === 'boolean' ? OPERATORS.boolean : [...OPERATORS[type], 'in', 'notIn'];
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/** The type of the filter of a column, from its first value that is not empty. */
export function typeOfValue(v: unknown): Exclude<FilterType, 'set' | 'custom'> {
	return typeof v === 'number'
		? 'number'
		: typeof v === 'bigint'
			? 'bigint'
			: typeof v === 'boolean'
				? 'boolean'
				: v instanceof Date || (typeof v === 'string' && ISO_DAY.test(v))
					? 'date'
					: 'text';
}

/** Reads the text of the filter row: `>5`, `<=10`, `!=3`, `1..5` or a plain number. */
export function quickNumber(
	text: string,
	big: boolean
): { op: string; value: unknown } | undefined {
	const read = (s: string): number | string | undefined => {
		const t = s.trim().replace(',', '.');
		if (!t) return undefined;
		if (big) return /^-?\d+$/.test(t) ? t : undefined;
		const n = Number(t);
		return Number.isFinite(n) ? n : undefined;
	};
	const range = text.split('..');
	if (range.length === 2) {
		const from = read(range[0]),
			to = read(range[1]);
		if (from !== undefined && to !== undefined) return { op: 'between', value: [from, to] };
		if (from !== undefined) return { op: '>=', value: from };
		return to === undefined ? undefined : { op: '<=', value: to };
	}
	const m = /^\s*(<=|>=|!=|<|>|=)?(.*)$/.exec(text)!;
	const value = read(m[2]);
	return value === undefined ? undefined : { op: m[1] ?? '=', value };
}
