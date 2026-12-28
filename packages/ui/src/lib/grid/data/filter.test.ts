import { describe, expect, it } from 'vitest';
import { createFilter, filterIndexes, parseFilter, type FilterModel } from './filter.js';
import { makeRows, random, type Row } from './random.test.fixtures.js';

const fold = (s: string) =>
	s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
const rows = makeRows(1, 400);
const kept = (model: FilterModel<Row>) =>
	Array.from(filterIndexes(rows, createFilter(rows, model)));

/** A group without conditions, and a quick filter without words, filter nothing. */
function empty(model: FilterModel<Row>): boolean {
	if ('and' in model) return model.and.every(empty);
	if ('or' in model) return model.or.every(empty);
	if ('not' in model) return empty(model.not);
	return 'quick' in model && !model.quick.trim();
}

/** The same meaning, written without any care for speed. */
function naive(row: Row, model: FilterModel<Row>): boolean {
	if (empty(model)) return true;
	if ('and' in model) return model.and.every((m) => naive(row, m));
	if ('or' in model) return model.or.filter((m) => !empty(m)).some((m) => naive(row, m));
	if ('not' in model) return !naive(row, model.not);
	if ('quick' in model) {
		const texts = (model.fields ?? (Object.keys(row) as (keyof Row)[]))
			.map((f) => row[f])
			.filter((v) => ['string', 'number', 'bigint'].includes(typeof v))
			.map((v) => fold(String(v)));
		return fold(model.quick)
			.split(' ')
			.filter(Boolean)
			.every((word) => texts.some((t) => t.includes(word)));
	}
	const v = row[model.field];
	if (model.op === 'blank') return v === null || v === '';
	if (model.op === 'notBlank') return !(v === null || v === '');
	const number = (x: unknown): number | bigint | null => {
		if (x === null) return null;
		if (typeof x === 'number' || typeof x === 'bigint') return x;
		if (x instanceof Date) return x.getTime();
		return /^-?\d+$/.test(String(x)) ? BigInt(String(x)) : Date.parse(String(x));
	};
	const compare = (value: unknown): number => {
		let a = number(v);
		let b = number(value);
		// A date without a time compares days. The test runs in UTC.
		if (typeof value === 'string' && value.length === 10 && a !== null) {
			a = Math.floor(Number(a) / 86400000);
			b = Math.floor(Number(b) / 86400000);
		}
		if (a === null || b === null) return NaN;
		return a < b ? -1 : a > b ? 1 : 0;
	};
	const text = typeof v === 'string' ? fold(v) : null;
	const needle = 'value' in model && typeof model.value === 'string' ? fold(model.value) : '';
	switch (model.op) {
		case 'contains':
			return text !== null && text.includes(needle);
		case 'notContains':
			return !(text !== null && text.includes(needle));
		case 'equals':
			return text === needle;
		case 'notEquals':
			return text !== needle;
		case 'startsWith':
			return text !== null && text.startsWith(needle);
		case 'endsWith':
			return text !== null && text.endsWith(needle);
		case '=':
			return typeof model.value === 'boolean' ? v === model.value : compare(model.value) === 0;
		case '!=':
			return typeof model.value === 'boolean' ? v !== model.value : compare(model.value) !== 0;
		case '<':
			return compare(model.value) < 0;
		case '<=':
			return compare(model.value) <= 0;
		case '>':
			return compare(model.value) > 0;
		case '>=':
			return compare(model.value) >= 0;
		case 'between':
			return compare(model.value[0]) >= 0 && compare(model.value[1]) <= 0;
		case 'in':
		case 'notIn': {
			const has = (model.value as readonly unknown[]).some((x) =>
				v instanceof Date ? x instanceof Date && x.getTime() === v.getTime() : x === v
			);
			return has === (model.op === 'in');
		}
	}
}

function randomModel(r: ReturnType<typeof random>, depth: number): FilterModel<Row> {
	if (depth < 3 && r.chance(0.35)) {
		const list = Array.from({ length: r.int(3) }, () => randomModel(r, depth + 1));
		if (r.chance(0.3)) return { not: randomModel(r, depth + 1) };
		// An empty group filters nothing, and `not` of it filters nothing too.
		if (!list.length) list.push(randomModel(r, depth + 1));
		return r.chance(0.5) ? { and: list } : { or: list };
	}
	const compare = r.pick(['=', '!=', '<', '<=', '>', '>='] as const);
	const text = r.pick(['a', 'AN', 'zo', 'item', 'é', ' ', 'sao']);
	const operator = r.pick([
		'contains',
		'notContains',
		'equals',
		'notEquals',
		'startsWith',
		'endsWith'
	] as const);
	const at = new Date(Date.UTC(2024, r.int(3), 10 + r.int(5), r.int(24)));
	const day = r.pick([
		'2024-01-10',
		'2024-01-13',
		'2024-02-11',
		'2024-02-14',
		'2024-03-12'
	] as const);
	return r.pick<() => FilterModel<Row>>([
		() => ({ field: 'name', op: operator, value: text }),
		() => ({ field: 'city', op: operator, value: text }),
		() => ({ field: 'qty', op: compare, value: r.int(20) - 5 }),
		() => ({ field: 'price', op: 'between', value: [r.int(100) - 100, r.int(100)] }),
		() => ({ field: 'day', op: compare, value: day }),
		() => ({ field: 'at', op: compare, value: at }),
		() => ({ field: 'at', op: compare, value: day }),
		() => ({ field: 'big', op: compare, value: r.pick(['-10', '-1', '0', '7', '39'] as const) }),
		() => ({ field: 'big', op: compare, value: BigInt(r.int(50) - 10) }),
		() => ({ field: 'ok', op: r.pick(['=', '!='] as const), value: r.chance(0.5) }),
		() => ({ field: 'kind', op: r.pick(['in', 'notIn'] as const), value: ['a', null] }),
		() => ({ field: 'qty', op: r.pick(['in', 'notIn'] as const), value: [1, 2, 3] }),
		() => ({ field: r.pick(['name', 'qty', 'at'] as const), op: 'blank' }),
		() => ({ field: r.pick(['name', 'qty', 'at'] as const), op: 'notBlank' }),
		() => ({ quick: r.pick(['an lima', 'ZOE', 'sao 1', '  ']) })
	])();
}

describe('createFilter', () => {
	it('gives the same rows as a simple version, for random filters', () => {
		const r = random(7);
		for (let i = 0; i < 600; i++) {
			const model = randomModel(r, 0);
			const expected = rows.flatMap((row, at) => (naive(row, model) ? [at] : []));
			expect(kept(model), String(i)).toEqual(expected);
		}
	});

	it('ignores case and accents, unless the options say otherwise', () => {
		const list = [{ city: 'São Paulo' }, { city: 'Año' }];
		const model = { field: 'city', op: 'contains', value: 'SAO' } as const;
		expect(list.filter(createFilter(list, model))).toHaveLength(1);
		expect(list.filter(createFilter(list, model, { accentSensitive: true }))).toHaveLength(0);
		expect(
			list.filter(
				createFilter(list, { field: 'city', op: 'equals', value: 'año' }, { caseSensitive: true })
			)
		).toHaveLength(0);
	});

	it('keeps all rows without a filter or with an empty group', () => {
		expect(rows.filter(createFilter(rows, null))).toHaveLength(rows.length);
		expect(kept({ and: [] })).toHaveLength(rows.length);
		expect(kept({ not: { or: [] } })).toHaveLength(rows.length);
	});

	it('compares calendar days for a date without a time', () => {
		const list = [{ at: new Date(2024, 2, 5, 23, 30), iso: '2024-03-05T23:30:00-03:00' }];
		expect(createFilter(list, { field: 'at', op: '=', value: '2024-03-05' })(list[0])).toBe(true);
		expect(createFilter(list, { field: 'iso', op: '=', value: '2024-03-05' })(list[0])).toBe(true);
		expect(createFilter(list, { field: 'at', op: 'in', value: ['2024-03-05'] })(list[0])).toBe(
			true
		);
	});

	it('matches a list of dates by day or by instant', () => {
		const list = [{ at: new Date(Date.UTC(2024, 2, 5, 12)) }, { at: null as Date | null }];
		const passes = (value: (Date | '2024-03-05' | '2024-03-05T12:00:00Z' | null)[]) =>
			list.map(createFilter(list, { field: 'at', op: 'in', value }, { timeZone: 'utc' }));
		expect(passes(['2024-03-05'])).toEqual([true, false]);
		expect(passes(['2024-03-05T12:00:00Z', null])).toEqual([true, true]);
		expect(passes([new Date(0)])).toEqual([false, false]);
	});

	it('survives JSON', () => {
		const model: FilterModel<Row> = {
			or: [
				{ field: 'big', op: '>', value: '10' },
				{ field: 'at', op: '<', value: new Date(Date.UTC(2024, 1, 1)) },
				{ quick: 'quito', fields: ['city'] }
			]
		};
		const read = parseFilter(rows, JSON.parse(JSON.stringify(model, (_, v) => v)));
		expect(read).toBeDefined();
		expect(kept(read as FilterModel<Row>)).toEqual(kept(model));
	});

	it('refuses a filter that does not agree with the rows', () => {
		const bad: unknown[] = [
			null,
			{},
			{ field: 'nope', op: '=', value: 1 },
			{ field: 'qty', op: 'contains', value: 'a' },
			{ field: 'qty', op: '=', value: '1' },
			{ field: 'qty', op: 'between', value: [1] },
			{ field: 'ok', op: '>', value: true },
			{ field: 'name', op: 'like', value: 'a' },
			{ field: 'name', op: '<', value: 'a' },
			{ and: [{ field: 'qty', op: 'in', value: 3 }] },
			{ quick: 'a', fields: ['nope'] }
		];
		for (const model of bad)
			expect(parseFilter(rows, model), JSON.stringify(model)).toBeUndefined();
	});
});
