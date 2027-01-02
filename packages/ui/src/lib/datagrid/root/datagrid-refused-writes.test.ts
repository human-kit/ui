import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import RefusedWritesTest from './datagrid-refused-writes-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const selected = () =>
	['a', 'b', 'c'].filter((id) => get(`row-${id}`).getAttribute('aria-selected') === 'true');
const width = () => Math.round(get('header-name').getBoundingClientRect().width);

async function changeAll() {
	await userEvent.click(get('row-b').firstElementChild!);
	await userEvent.click(get('sort-city'));
	get('resizer-name').focus();
	await userEvent.keyboard('{Enter}{ArrowRight}{Enter}');
}

afterEach(() => vi.restoreAllMocks());

describe('DataGrid with bindings of the parent', () => {
	it('shows the values that the parent accepts, with no warning in the console', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(RefusedWritesTest);
		await changeAll();

		await expect.poll(selected).toEqual(['a', 'b']);
		await expect.poll(() => get('header-city').getAttribute('aria-sort')).toBe('ascending');
		await expect.poll(width).toBe(136);
		expect(warn).not.toHaveBeenCalled();
	});

	it('goes back to the values of a parent that refuses, each time', async () => {
		await render(RefusedWritesTest, { accepts: false });
		for (const _ of [1, 2]) {
			await changeAll();
			await expect.poll(selected).toEqual(['a']);
			await expect.poll(() => get('header-name').getAttribute('aria-sort')).toBe('ascending');
			expect(get('header-city').getAttribute('aria-sort')).toBeNull();
			await expect.poll(width).toBe(120);
		}
	});
});
