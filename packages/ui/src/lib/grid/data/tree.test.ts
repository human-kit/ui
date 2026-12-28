import { describe, expect, it } from 'vitest';
import { aggregate } from './aggregate.js';
import { GROUP_ENTRY, ROW_ENTRY, type FlatList } from './flat.js';
import { random } from './random.test.fixtures.js';
import { treeFromChildren, treeFromParents, treeFromPaths } from './tree.js';

const entries = (list: FlatList) =>
	Array.from({ length: list.length }, (_, i) => [list.row[i], list.depth[i], list.kind[i]]);

const files = [
	{ path: ['src', 'a.ts'], size: 1 },
	{ path: ['src', 'lib', 'b.ts'], size: 2 },
	{ path: ['docs'], size: 100 },
	{ path: ['docs', 'c.md'], size: 4 },
	{ path: ['src', 'lib', 'd.ts'], size: 8 }
];

describe('treeFromPaths', () => {
	const tree = treeFromPaths(files, (file) => file.path);

	it('makes the levels that have no row', () => {
		expect(entries(tree.flatten())).toEqual([
			[-1, 0, GROUP_ENTRY],
			[0, 1, ROW_ENTRY],
			[-1, 1, GROUP_ENTRY],
			[1, 2, ROW_ENTRY],
			[4, 2, ROW_ENTRY],
			[2, 0, GROUP_ENTRY],
			[3, 1, ROW_ENTRY]
		]);
		expect([0, 1, 2].map((g) => tree.label(g))).toEqual(['src', 'lib', 'docs']);
	});

	it('gives each group the values of the rows below it', () => {
		const sizes = aggregate(tree, tree.rows, { size: 'sum' });
		expect([0, 1, 2].map((g) => sizes.get(g).size)).toEqual([11, 10, 4]);
		sizes.update(4, { ...files[4], size: 0 });
		expect([sizes.get(0).size, sizes.get(1).size, sizes.total().size]).toEqual([3, 2, 7]);
	});

	it('keeps the rows above a match, and closes the groups of the expansion', () => {
		const list = tree.flatten({ filter: (file) => file.size === 8 });
		expect(entries(list).map(([row]) => row)).toEqual([-1, -1, 4]);
		expect(Array.from(list.parent)).toEqual([-1, 0, 1]);
		expect(entries(tree.flatten({ expanded: 1 })).map(([row]) => row)).toEqual([-1, 0, -1, 2, 3]);
		expect(tree.flatten({ expanded: { open: false, toggled: [tree.key(0)] } }).length).toBe(4);
	});

	it('puts the rows that share a parent in the order of the indexes', () => {
		const order = Uint32Array.of(4, 3, 2, 1, 0);
		expect(entries(tree.flatten({ order })).map(([row]) => row)).toEqual([-1, -1, 4, 1, 0, 2, 3]);
	});
});

describe('treeFromChildren', () => {
	type Node = { name: string; children?: Node[] };
	const roots: Node[] = [{ name: 'a', children: [{ name: 'b', children: [{ name: 'c' }] }] }];

	it('lists all rows, parents first', () => {
		const tree = treeFromChildren(roots, (node) => node.children);
		expect(tree.rows.map((node) => node.name)).toEqual(['a', 'b', 'c']);
		expect(entries(tree.flatten()).map((e) => e[1])).toEqual([0, 1, 2]);
	});

	it('stops at a row that is below itself', () => {
		const loop: Node = { name: 'loop', children: [] };
		loop.children!.push(loop);
		const tree = treeFromChildren([loop], (node) => node.children);
		expect(tree.cycles).toEqual([0]);
		expect(tree.rows).toHaveLength(1);
	});

	it('does not use the call stack for a deep tree', () => {
		let node: Node = { name: 'end' };
		for (let i = 0; i < 20000; i++) node = { name: `${i}`, children: [node] };
		const tree = treeFromChildren([node], (n) => n.children);
		expect(tree.flatten().length).toBe(20001);
	});
});

describe('treeFromParents', () => {
	it('finds missing parents and cycles', () => {
		const rows: { id: number; boss: number | null }[] = [
			{ id: 1, boss: null },
			{ id: 2, boss: 9 },
			{ id: 3, boss: 4 },
			{ id: 4, boss: 3 },
			{ id: 5, boss: 4 },
			{ id: 6, boss: 6 }
		];
		const tree = treeFromParents(rows, { id: 'id', parent: 'boss' });
		expect(tree.missing).toEqual([1]);
		expect([...tree.cycles].sort()).toEqual([2, 3, 5]);
		expect(entries(tree.flatten()).map(([row, depth]) => [row, depth])).toEqual([
			[0, 0],
			[1, 0],
			[2, 0],
			[3, 1],
			[4, 2],
			[5, 0]
		]);
	});

	it('gives the same list and sums as a simple version', () => {
		const r = random(31);
		for (let run = 0; run < 100; run++) {
			const n = 1 + r.int(60);
			const rows = Array.from({ length: n }, (_, id) => ({
				id,
				// Only an earlier row can be the parent, so there are no cycles.
				parent: id && r.chance(0.7) ? r.int(id) : null,
				size: r.int(10)
			}));
			const tree = treeFromParents(rows, { id: 'id', parent: 'parent' });
			const match = (row: (typeof rows)[number]) => row.size > 6;
			const children = (id: number | null) => rows.filter((row) => row.parent === id);
			const has = (row: (typeof rows)[number]): boolean => match(row) || children(row.id).some(has);
			const expected: number[][] = [];
			const walk = (id: number | null, depth: number, filtered: boolean) => {
				for (const row of children(id)) {
					if (filtered && !has(row)) continue;
					expected.push([row.id, depth]);
					walk(row.id, depth + 1, filtered);
				}
			};
			walk(null, 0, false);
			expect(entries(tree.flatten()).map(([a, b]) => [a, b])).toEqual(expected);
			expected.length = 0;
			walk(null, 0, true);
			expect(entries(tree.flatten({ filter: match })).map(([a, b]) => [a, b])).toEqual(expected);

			const sums = aggregate(tree, rows, { size: 'sum' });
			const leaves = (id: number): number => {
				const below = children(id);
				return below.length ? below.reduce((s, row) => s + leaves(row.id), 0) : rows[id].size;
			};
			for (let g = 0; g < tree.groupCount; g++)
				expect(sums.get(g).size).toBe(leaves(tree.groupRow[g]));
		}
	});
});
