import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { bar, openNames, restCursor, trigger } from '../../test-utils/menubar.js';
import MenubarRemovedTest from './menubar-removed-test.svelte';

restCursor();

async function setup() {
	const onChange = vi.fn();
	const screen = await render(MenubarRemovedTest, { onChange });
	const { component } = screen as unknown as {
		component: { setNames: (next: string[]) => void; refresh: () => void };
	};
	await userEvent.click(trigger('File'));
	await expect.poll(openNames).toEqual(['File']);
	onChange.mockClear();
	return { screen, component, onChange };
}

describe('The open menu of a menubar that goes away', () => {
	it('closes the bar: the pointer does not open a different menu', async () => {
		const { component, onChange } = await setup();
		component.setNames(['Edit', 'View']);
		await expect.poll(() => bar().dataset.state).toBe('closed');
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toBeNull();

		await userEvent.hover(trigger('View'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openNames()).toEqual([]);

		await userEvent.click(trigger('View'));
		await expect.poll(openNames).toEqual(['View']);
	});

	it('stays open when the part comes back in the same update', async () => {
		const { component, onChange } = await setup();
		component.refresh();
		flushSync();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openNames()).toEqual(['File']);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('tells nobody when the whole bar goes away', async () => {
		const { screen, onChange } = await setup();
		await screen.unmount();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onChange).not.toHaveBeenCalled();
	});
});
