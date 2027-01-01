import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { restCursor, trigger } from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from '../root/navigation-menu-test.svelte';
import { NavigationMenuItem } from '../index.js';

restCursor();

it('shows its state, and gives its value to the menu', async () => {
	const onChange = vi.fn();
	await render(NavigationMenuTest, { onChange });
	const item = trigger('Company').closest('li')!;
	expect(item.getAttribute('data-state')).toBe('closed');
	await userEvent.click(trigger('Company'));
	await expect.poll(() => item.getAttribute('data-state')).toBe('open');
	expect(onChange.mock.calls[0][0]).toBe('company');
});

it('throws outside a root', async () => {
	await expect(render(NavigationMenuItem)).rejects.toThrow(
		'NavigationMenu.Item must be used inside a NavigationMenu.Root'
	);
});
