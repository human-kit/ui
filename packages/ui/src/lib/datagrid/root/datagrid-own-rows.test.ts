import { it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import OwnRowsTest from './datagrid-own-rows-test.svelte';

const row = (id: string) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;

it('works with a row that the application makes with the public context', async () => {
	await render(OwnRowsTest);
	await expect.poll(() => row('b').getAttribute('aria-rowindex')).toBe('3');

	await userEvent.click(row('a').children[1]);
	await userEvent.keyboard('{ArrowDown}');
	const cell = row('b').children[1] as HTMLElement;
	expect(document.activeElement).toBe(cell);
	await expect.poll(() => cell.getAttribute('data-focused')).toBe('true');
	expect(cell.tabIndex).toBe(0);
	expect(row('a').children[1].getAttribute('data-row-selected')).toBe('true');
});
