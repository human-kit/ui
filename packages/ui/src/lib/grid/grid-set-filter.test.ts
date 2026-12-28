import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Harness from './grid-set-filter-test.svelte';

type Test = {
	grid: { count: number; filtering: import('./filter/index.js').GridFilterApi };
	add(team: string): void;
};
const test_ = () => (globalThis as unknown as { setFilterTest: Test }).setFilterTest;
const boxes = (role: string) =>
	[...document.querySelectorAll<HTMLElement>(`.hkg-values [role=${role}]`)].map((e) =>
		e.querySelector('.hkg-label')!.textContent!.trim()
	);
async function open(column: string) {
	await page.viewport(1100, 800);
	render(Harness);
	await vi.waitFor(() => expect(test_().grid.filtering).toBeTruthy());
	test_().grid.filtering.open(column as never);
	await vi.waitFor(
		() => expect(document.querySelector('.hkg-values .hkg-label')).toBeTruthy(),
		8000
	);
}
const option = (name: string) =>
	page.getByRole('option', { name: new RegExp(`^${name}`) }).element() as HTMLElement;
afterEach(() => document.querySelectorAll('[data-grid-panels]').forEach((e) => e.remove()));

describe('Grid set filter', () => {
	it('shows the values of a column with `path` as a tree, and filters by a branch', async () => {
		await open('place');
		expect(boxes('treeitem')).toEqual(['America', 'Europe']);
		await userEvent.click(page.getByRole('treeitem', { name: /Europe/ }));
		await vi.waitFor(() => expect(test_().grid.count).toBe(1));
		expect(await axeViolations()).toBe('');
	});

	it('shows new values after values were unchecked', async () => {
		await open('team');
		await userEvent.click(option('Red'));
		await vi.waitFor(() => expect(test_().grid.count).toBe(2));
		expect(test_().grid.filtering.model).toEqual({ field: 'team', op: 'notIn', value: ['Red'] });
		test_().add('Black');
		await vi.waitFor(() => expect(test_().grid.count).toBe(3));
	});

	it('keeps only the results of a search, adds others, and hides new values', async () => {
		await open('team');
		await userEvent.fill(page.getByRole('searchbox'), 'gre');
		await userEvent.click(page.getByRole('button', { name: 'Only these results' }));
		await vi.waitFor(() => expect(test_().grid.count).toBe(1));
		await userEvent.fill(page.getByRole('searchbox'), 'blu');
		await userEvent.click(page.getByRole('button', { name: 'Add these results' }));
		await vi.waitFor(() => expect(test_().grid.count).toBe(2));
		test_().add('Black');
		await new Promise((r) => setTimeout(r, 100));
		expect(test_().grid.count).toBe(2);
	});
});
