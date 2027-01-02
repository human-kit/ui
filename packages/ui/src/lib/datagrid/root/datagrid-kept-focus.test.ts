import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import KeptFocusTest from './datagrid-kept-focus-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
/** A change that comes from a different place than the user: it does not move the focus. */
const run = (id: string) => get(id).click();
const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

/** The cell or the button with the focus, or the key of the row that has it. */
function focused() {
	const active = document.activeElement;
	const row = active?.getAttribute('role') === 'row' || active?.tagName === 'TR';
	if (row) return `row ${active!.querySelector('[data-testid]')?.getAttribute('data-testid')}`;
	return active?.getAttribute('data-testid') ?? active?.tagName;
}

describe.each([false, true])('DataGrid focus (rows of the consumer: %s)', (manual) => {
	it.each(['a', 'b', 'c', 'd'])(
		'stays on a cell of row %s when the rows turn around',
		async (id) => {
			await render(KeptFocusTest, { manual });
			await userEvent.click(get(`${id}-city`));
			expect(focused()).toBe(`${id}-city`);

			run('reverse');
			await settled();
			expect(focused()).toBe(`${id}-city`);
			expect(get(`${id}-city`).tabIndex).toBe(0);
			expect(document.querySelector('[role="grid"]')!.getAttribute('data-focus-within')).toBe(
				'true'
			);
		}
	);

	it('follows the new order of the rows with the arrow keys and the row index', async () => {
		await render(KeptFocusTest, { manual });
		run('reverse');
		await settled();
		expect(
			['d', 'c', 'b', 'a'].map((id) =>
				get(`${id}-name`).parentElement!.getAttribute('aria-rowindex')
			)
		).toEqual(['2', '3', '4', '5']);

		await userEvent.click(get('c-city'));
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('b-city');
	});

	it('goes to the row that takes the place of a removed one, in the same column', async () => {
		await render(KeptFocusTest, { manual });
		await userEvent.click(get('b-city'));

		run('remove-b');
		await expect.poll(focused).toBe('c-city');
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('d-city');

		// The last row leaves: the one before it takes the focus.
		run('remove-d');
		await expect.poll(focused).toBe('c-city');

		run('clear');
		await expect.poll(focused).toBe('header-name');
	});

	it('goes to the next row when a button removes its own row', async () => {
		await render(KeptFocusTest, { manual });
		await userEvent.click(get('b-city'));
		await userEvent.keyboard('{Tab}');
		expect(focused()).toBe('delete-b');

		await userEvent.keyboard('{Enter}');
		await expect.poll(focused).toBe('c-zip');
	});

	it('goes to the next row that can take it under row navigation', async () => {
		await render(KeptFocusTest, { manual, keyboardNavigation: 'row', disabledKeys: ['c'] });
		await userEvent.click(get('b-city'));
		expect(focused()).toBe('row b-name');

		run('remove-b');
		await expect.poll(focused).toBe('row d-name');
	});

	it.each([
		['grid', { disabledRow: 'b' }, 'c-city', 'd-city'],
		['grid', { disabledKeys: ['b'] }, 'c-city', 'd-city'],
		['row', { disabledRow: 'b' }, 'row c-name', 'row d-name'],
		['row', { disabledKeys: ['b', 'c'] }, 'row d-name', 'row d-name']
	] as const)('goes to the next row when its row becomes disabled (%s, %o)', async (...args) => {
		const [keyboardNavigation, change, next, afterNext] = args;
		const screen = await render(KeptFocusTest, { manual, keyboardNavigation, disabledKeys: [] });
		await userEvent.click(get('b-city'));

		await screen.rerender(change);
		await expect.poll(focused).toBe(next);
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe(afterNext);
	});

	it('stays on a button of a row that becomes disabled', async () => {
		const screen = await render(KeptFocusTest, { manual });
		await userEvent.click(get('b-city'));
		await userEvent.keyboard('{Tab}');
		expect(focused()).toBe('delete-b');

		await screen.rerender({ disabledRow: 'b' });
		await settled();
		expect(focused()).toBe('delete-b');
	});

	it('stays where the application puts it, and comes back for no user that left', async () => {
		await render(KeptFocusTest, { manual });
		await userEvent.click(get('b-city'));
		run('remove-b-and-focus');
		await settled();
		expect(focused()).toBe('other');

		await userEvent.click(get('c-city'));
		(document.activeElement as HTMLElement).blur();
		await settled();
		run('reverse');
		await settled();
		expect(document.activeElement).toBe(document.body);
	});
});

describe('DataGrid focus when the columns change', () => {
	it('stays on the header cell and on the body cell of a column that moves', async () => {
		await render(KeptFocusTest);
		for (const id of ['header-name', 'header-zip', 'b-name']) {
			await userEvent.click(get(id));
			expect(focused()).toBe(id);
			run('reverse-columns');
			await settled();
			expect(focused()).toBe(id);
		}
	});

	it('goes to the nearest column when the one with the focus leaves', async () => {
		await render(KeptFocusTest);
		await userEvent.click(get('b-city'));
		run('drop-city');
		await expect.poll(focused).toBe('b-zip');
	});
});
