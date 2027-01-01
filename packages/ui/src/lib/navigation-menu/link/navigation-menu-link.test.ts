import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { isShown, link, openNames, restCursor } from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';

restCursor();

it('shows the page that the user is on', async () => {
	await render(NavigationMenuTest, { active: '#pricing' });
	expect(link('Pricing').getAttribute('aria-current')).toBe('page');
	expect(link('Pricing').getAttribute('data-active')).toBe('true');
	expect(link('Phones').hasAttribute('aria-current')).toBe(false);
	expect(link('Phones').hasAttribute('data-active')).toBe(false);
});

it('closes the panel after a press', async () => {
	const onLink = vi.fn();
	const onChange = vi.fn();
	await render(NavigationMenuTest, { onLink, onChange, defaultValue: 'products' });
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	await userEvent.click(link('Phones'));
	await expect.poll(openNames).toEqual([]);
	expect(onLink).toHaveBeenCalledOnce();
	expect(onChange.mock.calls[0][1].reason).toBe('link-press');
});

it('leaves the panel open for a new tab, and with closeOnClick={false}', async () => {
	const screen = await render(NavigationMenuTest, { defaultValue: 'products' });
	await expect.poll(() => isShown(link('Phones'))).toBe(true);
	link('Phones').dispatchEvent(
		new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
	);
	expect(openNames()).toEqual(['Products']);
	await screen.rerender({ closeOnClick: false });
	await userEvent.click(link('Phones'));
	expect(openNames()).toEqual(['Products']);
});
