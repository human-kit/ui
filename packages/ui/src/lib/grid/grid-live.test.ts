import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Live from './grid-live-test.svelte';
import { apiOf } from './link.js';

type Row = { id: number; name: string; price: number };
type Handle = {
	grid: {
		refresh(): void;
		scrollToIndex?(i: number): void;
		transactions: {
			push(c: { add?: Row[]; update?: Row[]; remove?: number[] }): void;
			flush(): void;
			rows(): Row[];
		};
	};
};
const handle = () => (window as unknown as { liveTest: Handle }).liveTest;
/** After the next frame: the queue of changes waits for it, and a slow frame can take long. */
const settle = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 80)));
const row = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body]>.hkg-r')].find(
		(r) => r.querySelector('[data-column="name"]')!.textContent === name
	)!;
const price = (name: string) => row(name).querySelector<HTMLElement>('[data-column="price"]')!;
async function mount() {
	await page.viewport(900, 700);
	render(Live, {});
	await settle();
}

describe('Grid transactions and flash', () => {
	it('applies updates on the next frame, and marks the cells that change', async () => {
		await mount();
		const refresh = vi.spyOn(apiOf(handle().grid)!, 'refresh');
		handle().grid.transactions.push({ update: [{ id: 1, name: 'Row 1', price: 90 }] });
		handle().grid.transactions.push({ update: [{ id: 1, name: 'Row 1', price: 120 }] });
		await settle();
		expect(price('Row 1').textContent).toBe('120');
		expect(price('Row 1').getAttribute('data-grid-flash')).toBe('up');
		expect(
			row('Row 1').querySelector('[data-column="name"]')!.hasAttribute('data-grid-flash')
		).toBe(false);
		expect(price('Row 2').hasAttribute('data-grid-flash')).toBe(false);
		expect(refresh).toHaveBeenCalledTimes(1);
		// A row that is not on the screen costs no paint.
		handle().grid.transactions.push({ update: [{ id: 400, name: 'Row 400', price: 1 }] });
		handle().grid.transactions.flush();
		expect(refresh).toHaveBeenCalledTimes(1);
		expect(handle().grid.transactions.rows()[400].price).toBe(1);
		expect(await axeViolations()).toBe('');
	});

	it('adds and removes rows, and takes many changes in one frame', async () => {
		await mount();
		for (let i = 0; i < 5000; i++)
			handle().grid.transactions.push({
				update: [{ id: i % 500, name: `Row ${i % 500}`, price: i }]
			});
		handle().grid.transactions.push({ remove: [0], add: [{ id: 900, name: 'New', price: 5 }] });
		await settle();
		expect(handle().grid.transactions.rows()).toHaveLength(500);
		expect(price('Row 1').textContent).toBe('4501');
		expect(row('Row 0')).toBeUndefined();
		expect(document.querySelector('[data-grid]')!.getAttribute('aria-rowcount')).toBe('501');
	});
});
