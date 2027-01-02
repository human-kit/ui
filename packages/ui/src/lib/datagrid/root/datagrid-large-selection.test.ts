import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const COUNT = 20_000;
const row = (id: number) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
const cell = (id: number) => row(id).children[1] as HTMLElement;

/** How many times `run` adds a key to a set or looks for one, for each row of the list. */
async function passesOf(run: () => void) {
	const add = vi.spyOn(Set.prototype, 'add');
	const has = vi.spyOn(Set.prototype, 'has');
	run();
	await tick();
	await tick();
	const passes = (add.mock.calls.length + has.mock.calls.length) / COUNT;
	vi.restoreAllMocks();
	return passes;
}

afterEach(() => vi.restoreAllMocks());

// A pass adds each key to a set or looks for it. A click took 15 passes with few rows selected and
// 41 with all of them, most of them through a signal for each row. An edit took 7.
describe('DataGrid selection in a long list', () => {
	it('goes few times through the rows for a click and for an edit', async () => {
		const onSelectionChange = vi.fn();
		const screen = await render(ManyRowsTest, {
			count: COUNT,
			virtual: true,
			checkbox: true,
			onSelectionChange
		});
		await expect.poll(() => row(1)?.getAttribute('aria-rowindex')).toBe('2');
		const selected = () => onSelectionChange.mock.lastCall?.[0] as Set<number>;
		const headerCheckbox = screen.getByRole('checkbox');

		await userEvent.click(cell(1));
		expect(selected().size).toBe(1);
		const withFew = await passesOf(() => cell(2).click());
		expect(selected().size).toBe(2);
		await expect.element(headerCheckbox).toHaveAttribute('aria-checked', 'mixed');

		await userEvent.keyboard('{Control>}a{/Control}');
		expect(selected().size).toBe(COUNT);
		await expect.element(headerCheckbox).toHaveAttribute('aria-checked', 'true');
		const withAll = await passesOf(() => cell(3).click());
		expect(selected().size).toBe(COUNT - 1);
		await expect.element(headerCheckbox).toHaveAttribute('aria-checked', 'mixed');

		const edit = screen.getByText('Edit').element() as HTMLElement;
		const withEdit = await passesOf(() => edit.click());

		expect(withFew).toBeLessThan(1);
		// The copies of the selection: one for the table, and one for each place that gets it.
		expect(withAll).toBeLessThan(12);
		expect(withEdit).toBeLessThan(1);
	});
});
