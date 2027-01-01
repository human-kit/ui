import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ChildrenSwapTest from './children-swap-test.svelte';

const content = (root: string) =>
	document.querySelector(`#${root} [data-content], #${root} [data-toggle-root]`)?.textContent;

describe('a children snippet that changes after the mount', () => {
	for (const root of [
		'dialog',
		'popover',
		'drawer',
		'group',
		'panel',
		'button',
		'toggle',
		'tab',
		'trigger'
	]) {
		it(`is rendered by the ${root}`, async () => {
			const screen = await render(ChildrenSwapTest);
			expect(content(root)).toBe('First');
			await screen.rerender({ second: true });
			expect(content(root)).toBe('Second');
			await screen.rerender({ second: false });
			expect(content(root)).toBe('First');
		});
	}

	it('keeps the element of a button across the change', async () => {
		const screen = await render(ChildrenSwapTest);
		const toggle = document.querySelector('#toggle button');
		await screen.rerender({ second: true });
		expect(document.querySelector('#toggle button')).toBe(toggle);
		await screen.rerender({ second: false });
		expect(document.querySelector('#toggle button')).toBe(toggle);
		expect(toggle?.querySelectorAll('[data-content]').length).toBe(1);
		expect(toggle?.textContent).toBe('First');
	});
});
