import { describe, expect, it } from 'vitest';
import { applyChanges } from './changes.js';
import { random } from './random.test.fixtures.js';

describe('applyChanges', () => {
	it('removes, replaces and adds rows without a change to the input', () => {
		const items = [
			{ id: 1, v: 'a' },
			{ id: 2, v: 'b' },
			{ id: 3, v: 'c' }
		];
		const copy = structuredClone(items);
		const out = applyChanges(
			items,
			{
				remove: [1, 9],
				update: [
					{ id: 3, v: 'C' },
					{ id: 8, v: 'x' }
				],
				add: [
					{ id: 4, v: 'd' },
					{ id: 2, v: 'again' }
				]
			},
			{ at: 0 }
		);
		expect(items).toEqual(copy);
		expect(out.items.map((row) => row.v)).toEqual(['d', 'b', 'C']);
		expect([out.added, out.updated, out.removed]).toEqual([[0], [2], [0]]);
		expect([out.missing, out.duplicates]).toEqual([[9, 8], [2]]);
		expect(out.items[1]).toBe(items[1]);
		expect(applyChanges(items, {}).items).toBe(items);
	});

	it('takes a field or a function as the key', () => {
		const items = [{ sku: 'a', n: 1 }];
		expect(applyChanges(items, { remove: ['a'] }, { key: 'sku' }).items).toEqual([]);
		expect(
			applyChanges(items, { remove: ['a-1'] }, { key: (r) => `${r.sku}-${r.n}` }).removed
		).toEqual([0]);
	});

	it('gives the same list as a simple version', () => {
		const r = random(61);
		let items = Array.from({ length: 50 }, (_, id) => ({ id, v: 0 }));
		let next = 50;
		for (let step = 1; step <= 300; step++) {
			const some = () => items.filter(() => r.chance(0.05)).map((row) => row.id);
			const remove = some();
			const update = some().map((id) => ({ id, v: step }));
			const add = Array.from({ length: r.int(3) }, () => ({ id: next++, v: step }));
			const at = r.chance(0.5) ? r.int(items.length + 1) : undefined;
			const expected = items
				.filter((row) => !remove.includes(row.id))
				.map((row) => update.find((u) => u.id === row.id) ?? row);
			expected.splice(at ?? expected.length, 0, ...add);
			const out = applyChanges(items, { remove, update, add }, { at });
			expect(out.items).toEqual(expected);
			expect(out.added.map((i) => out.items[i])).toEqual(add);
			expect(out.updated.map((i) => out.items[i].v)).toEqual(out.updated.map(() => step));
			expect(out.removed.map((i) => items[i].id)).toEqual(remove);
			items = [...out.items];
		}
	});
});
