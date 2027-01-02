import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	isShown,
	openNames,
	restCursor,
	trigger,
	viewport,
	wait
} from '../../test-utils/navigation-menu.js';
import NavigationMenuRemovedTest from './navigation-menu-removed-test.svelte';

restCursor();

async function setup() {
	const onChange = vi.fn();
	const screen = await render(NavigationMenuRemovedTest, { onChange });
	const { component } = screen as unknown as {
		component: { setNames: (next: string[]) => void; refresh: () => void };
	};
	await userEvent.click(trigger('Products'));
	await expect.poll(openNames).toEqual(['Products']);
	await expect.poll(() => isShown(viewport())).toBe(true);
	onChange.mockClear();
	return { screen, component, onChange };
}

describe('The open item of a navigation menu that goes away', () => {
	it('closes the menu, and the viewport goes', async () => {
		const { component, onChange } = await setup();
		component.setNames(['Company', 'Docs']);
		await expect.poll(() => isShown(viewport())).toBe(false);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toBeNull();
	});

	it('stays open when the part comes back in the same update', async () => {
		const { component, onChange } = await setup();
		component.refresh();
		flushSync();
		await wait(50);
		expect(openNames()).toEqual(['Products']);
		expect(isShown(viewport())).toBe(true);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('tells nobody when the whole menu goes away', async () => {
		const { screen, onChange } = await setup();
		await screen.unmount();
		await wait(50);
		expect(onChange).not.toHaveBeenCalled();
	});
});
