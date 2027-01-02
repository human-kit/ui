import { it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from '../root/datagrid-many-rows-test.svelte';

const focused = () => document.activeElement?.getAttribute('data-testid');

it('goes past a hidden column with the arrows, from a handle and back to it', async () => {
	const screen = await render(ManyRowsTest, { resizer: true, hiddenColumns: ['city', 'zip'] });
	await userEvent.click(screen.getByTestId('header-name'), { position: { x: 4, y: 4 } });
	expect(focused()).toBe('header-name');

	await userEvent.keyboard('{ArrowRight}');
	expect(focused()).toBe('resizer-name');
	await userEvent.keyboard('{ArrowRight}');
	expect(focused()).toBe('header-phone');

	await userEvent.keyboard('{ArrowLeft}');
	expect(focused()).toBe('resizer-name');
	await userEvent.keyboard('{ArrowLeft}');
	expect(focused()).toBe('header-name');
});
