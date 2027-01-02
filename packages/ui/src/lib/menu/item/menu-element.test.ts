import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MenuElementTest from './menu-element-test.svelte';

type Elements = Record<string, HTMLElement | null | undefined>;

describe('The `element` binding of the menu parts', () => {
	it('gives the element, and `null` after the part goes away', async () => {
		let elements: Elements = {};
		const texts = () =>
			Object.fromEntries(
				Object.entries(elements).map(([part, element]) => [part, element?.textContent?.trim()])
			);
		const screen = await render(MenuElementTest, {
			onElements: (next: Elements) => (elements = next)
		});
		await expect.poll(texts).toEqual({
			trigger: 'Open',
			item: 'Item',
			checkbox: 'Checkbox',
			radio: 'Radio',
			submenu: 'Submenu',
			context: 'Context'
		});

		(screen as unknown as { component: { remove: () => void } }).component.remove();
		await expect.poll(() => Object.values(elements)).toEqual([null, null, null, null, null, null]);
	});
});
