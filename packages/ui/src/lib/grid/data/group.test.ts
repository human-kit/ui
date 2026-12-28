import { describe, expect, it } from 'vitest';
import { GROUP_ENTRY, ROW_ENTRY, TOTAL_ENTRY, toggleExpanded, type FlatList } from './flat.js';
import { groupRows, type GroupBy } from './group.js';
import { makeRows, random, type Row } from './random.test.fixtures.js';

const FIELDS = ['city', 'kind', 'qty', 'ok', 'name', 'day'] as const;

/** Each entry as a short text, to compare two lists. */
function texts(list: FlatList) {
	return Array.from(
		{ length: list.length },
		(_, i) => `${list.kind[i]}:${list.depth[i]}:${list.row[i]}:${list.parent[i]}`
	);
}

type Options = {
	open: number;
	toggled: Set<string>;
	totals: 'top' | 'bottom' | 'none';
	grand: 'top' | 'bottom' | 'none';
	sort: 'ascending' | 'descending' | undefined;
	leaves: boolean;
};

const collator = new Intl.Collator(undefined, { numeric: true });

function naive(rows: readonly Row[], indexes: number[], by: readonly (keyof Row)[], o: Options) {
	const out: string[] = [];
	const value = (i: number, d: number) => (rows[i][by[d]] === '' ? null : rows[i][by[d]]);
	const emit = (members: number[], depth: number, parent: number, path: unknown[]) => {
		if (depth === by.length) {
			if (o.leaves) for (const i of members) out.push(`${ROW_ENTRY}:${depth}:${i}:${parent}`);
			return;
		}
		const groups = new Map<unknown, number[]>();
		for (const i of members) {
			const v = value(i, depth);
			if (!groups.has(v)) groups.set(v, []);
			groups.get(v)!.push(i);
		}
		const list = [...groups];
		if (o.sort)
			list.sort(([a], [b]) => {
				if (a === null || b === null) return (a === null ? 1 : 0) - (b === null ? 1 : 0);
				const order =
					typeof a === 'string'
						? collator.compare(a, b as string)
						: Number(a) - Number(b as number);
				return o.sort === 'ascending' ? order : -order;
			});
		for (const [v, inside] of list) {
			const at = out.push(`${GROUP_ENTRY}:${depth}:-1:${parent}`) - 1;
			const key = [...path, v]
				.map((part) => `\u001f${typeof part === 'string' ? JSON.stringify(part) : String(part)}`)
				.join('');
			if (depth < o.open === o.toggled.has(key)) continue;
			const total = `${TOTAL_ENTRY}:${depth + 1}:-1:${at}`;
			if (o.totals === 'top') out.push(total);
			emit(inside, depth + 1, at, [...path, v]);
			if (o.totals === 'bottom') out.push(total);
		}
	};
	if (o.grand === 'top') out.push(`${TOTAL_ENTRY}:0:-1:-1`);
	emit(indexes, 0, -1, []);
	if (o.grand === 'bottom') out.push(`${TOTAL_ENTRY}:0:-1:-1`);
	return out;
}

describe('groupRows', () => {
	it('gives the same list as a simple version, for random options and changes', () => {
		const r = random(21);
		for (let run = 0; run < 150; run++) {
			const rows = makeRows(run, r.pick([0, 1, 40, 200]));
			const by = Array.from(new Set(Array.from({ length: r.int(4) }, () => r.pick(FIELDS))));
			const indexes = rows
				.map((_, i) => i)
				.filter(() => r.chance(0.9))
				.reverse();
			const keep = (row: Row) => row.id % 7 !== 2;
			const grouping = groupRows(rows, by as GroupBy<Row>[], {
				indexes: Uint32Array.from(indexes),
				filter: keep
			});
			const keys = Array.from({ length: grouping.groupCount }, (_, g) => grouping.group(g).key);
			const options: Options = {
				open: r.pick([0, 1, 2, 9]),
				toggled: new Set(keys.filter(() => r.chance(0.2))),
				totals: r.pick(['top', 'bottom', 'none'] as const),
				grand: r.pick(['top', 'bottom', 'none'] as const),
				sort: r.pick(['ascending', 'descending', undefined]),
				leaves: r.chance(0.8)
			};
			const flat = () =>
				grouping.flatten({
					expanded: { open: options.open, toggled: options.toggled },
					totals: options.totals,
					grandTotal: options.grand,
					sort: options.sort,
					leaves: options.leaves
				});
			const passing = () => indexes.filter((i) => keep(rows[i]));
			expect(texts(flat()), `run ${run}`).toEqual(naive(rows, passing(), by, options));

			// A change moves rows. Without a sort, a new group goes to the end, so compare sorted lists.
			if (!rows.length || !options.sort) continue;
			for (let step = 0; step < 20; step++) {
				const i = r.pick(indexes.length ? indexes : [0]);
				rows[i] = { ...makeRows(run * 100 + step, 1)[0], id: rows[i].id };
				grouping.update(i);
				if (!indexes.includes(i)) indexes.push(i);
			}
			expect(texts(flat()), `run ${run} after changes`).toEqual(
				naive(rows, passing(), by, options)
			);
		}
	});

	it('gives the group of each entry, with its count, value and key', () => {
		const rows = [
			{ country: 'AR', year: new Date(2024, 0, 1) },
			{ country: 'AR', year: new Date(2023, 5, 1) },
			{ country: 'PE', year: new Date(2024, 3, 1) }
		];
		const grouping = groupRows(rows, [
			'country',
			{ field: 'year', by: (date) => date.getFullYear() }
		]);
		const list = grouping.flatten();
		const groups = Array.from(list.group, (g, i) =>
			list.kind[i] === GROUP_ENTRY ? grouping.group(g) : undefined
		).filter((g) => g !== undefined);
		expect(groups.map((g) => [g.field, g.value, g.count, g.depth])).toEqual([
			['country', 'AR', 2, 0],
			['year', 2024, 1, 1],
			['year', 2023, 1, 1],
			['country', 'PE', 1, 0],
			['year', 2024, 1, 1]
		]);
		const closed = toggleExpanded(undefined, groups[0].key);
		expect(grouping.flatten({ expanded: closed }).length).toBe(list.length - 4);
		expect(toggleExpanded(closed, groups[0].key).toggled).toEqual([]);
	});

	it('hides a group that lost all its rows', () => {
		const rows = [{ g: 'a' }, { g: 'b' }];
		const grouping = groupRows(rows, ['g']);
		grouping.remove(0);
		expect(grouping.flatten().length).toBe(2);
		grouping.update(0, { g: 'b' });
		expect(grouping.flatten().length).toBe(3);
		expect(grouping.group(1).count).toBe(2);
	});

	it('adds a row that was not in the indexes', () => {
		const rows = [{ g: 'a' }, { g: 'a' }];
		const grouping = groupRows(rows, ['g'], { indexes: Uint32Array.of(1) });
		grouping.update(0);
		expect(Array.from(grouping.flatten().row)).toEqual([-1, 1, 0]);
	});
});
