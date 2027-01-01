import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

it('is a list with the orientation of the menu', async () => {
	const screen = await render(NavigationMenuTest);
	const list = document.querySelector('[data-navigation-menu-list]')!;
	expect(list.tagName).toBe('UL');
	expect(list.getAttribute('role')).toBe('list');
	expect(list.getAttribute('data-orientation')).toBe('horizontal');
	await screen.rerender({ orientation: 'vertical' });
	expect(list.getAttribute('data-orientation')).toBe('vertical');
});
