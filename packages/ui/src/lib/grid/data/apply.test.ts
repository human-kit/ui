import { describe, expect, it } from 'vitest';
import { applyEdits } from './apply.js';

type Row = { id: number; price: number; note?: string };
const rows = (): Row[] => [
	{ id: 1, price: 10 },
	{ id: 2, price: 20 }
];

describe('applyEdits', () => {
	it('changes the rows of the edits and keeps the other objects', () => {
		const items = rows();
		const next = applyEdits(items, [{ row: items[1], key: 2, changes: { price: 25 } }]);
		expect(next).not.toBe(items);
		expect(next[0]).toBe(items[0]);
		expect(next[1]).toEqual({ id: 2, price: 25 });
		expect(items[1].price).toBe(20);
	});

	it('joins two edits of one row', () => {
		const items = rows();
		const next = applyEdits(items, [
			{ row: items[0], key: 1, changes: { price: 1 } },
			{ row: items[0], key: 1, changes: { note: 'a' } }
		]);
		expect(next[0]).toEqual({ id: 1, price: 1, note: 'a' });
	});

	it('finds a row that is a new object by its id, or by `getKey`', () => {
		const items = rows();
		const edit = [{ row: { ...items[0] }, key: 1, changes: { price: 5 } }];
		expect(applyEdits(items, edit)[0].price).toBe(5);
		expect(applyEdits(items, [{ ...edit[0], key: 'p10' }], (r) => `p${r.price}`)[0].price).toBe(5);
	});

	it('keeps the class of a row', () => {
		class Order {
			id = 1;
			price = 2;
			total() {
				return this.price * 2;
			}
		}
		const items = [new Order()];
		const [next] = applyEdits(items, [{ row: items[0], key: 1, changes: { price: 4 } }]);
		expect(next.total()).toBe(8);
	});

	it('returns a mutable array of the type of the rows', () => {
		let orders: Row[] = rows();
		orders = applyEdits(orders as readonly Row[], []);
		orders.push({ id: 3, price: 3 });
		expect(orders).toHaveLength(3);
	});
});
