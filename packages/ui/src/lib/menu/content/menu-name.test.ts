import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuNameTest from './menu-name-test.svelte';

describe('The name of a menu panel', () => {
	it.each([
		['its trigger', {}, 'Actions'],
		['its trigger with an id of the page', { triggerId: 'actions' }, 'Actions'],
		['aria-label', { 'aria-label': 'File actions' }, 'File actions'],
		['aria-labelledby', { 'aria-labelledby': 'menu-heading' }, 'Heading']
	])('comes from %s', async (_, props, name) => {
		const screen = await render(MenuNameTest, props);
		await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
		await expect.element(screen.getByRole('menu', { name, exact: true })).toBeVisible();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
		await expect.element(screen.getByRole('menu', { name: 'Share', exact: true })).toBeVisible();
	});

	it('does not come from the surface of a context menu', async () => {
		const screen = await render(MenuNameTest, { surface: true });
		await userEvent.click(screen.getByText('A long text'), { button: 'right' });
		await expect.element(screen.getByRole('menu')).toBeVisible();
		expect(screen.getByRole('menu').element().hasAttribute('aria-labelledby')).toBe(false);
	});
});
