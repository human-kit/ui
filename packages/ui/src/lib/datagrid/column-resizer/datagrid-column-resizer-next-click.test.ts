import { it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from '../root/datagrid-many-rows-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

it('takes the first click on a header cell after a drag with the mouse', async () => {
	// The checkbox of the first header cell takes the focus for its cell.
	await render(ManyRowsTest, { resizer: true, checkbox: true });
	const width = () => Math.round(get('header-name').getBoundingClientRect().width);
	const before = width();

	await userEvent.dragAndDrop(get('resizer-name'), get('header-city'), {
		targetPosition: { x: 50, y: 6 }
	});
	await expect.poll(width).toBeGreaterThan(before + 20);
	(get('row-1').children[1] as HTMLElement).focus();

	await userEvent.click(get('header-name'), { position: { x: before - 10, y: 6 } });
	await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('checkbox');
});
