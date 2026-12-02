import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ChildrenSwapTest from './children-swap-test.svelte';

const content = (root: string) =>
	document.querySelector(`#${root} [data-content], #${root} [data-toggle-root]`)?.textContent;

describe('a children snippet that changes after the mount', () => {
	for (const root of ['dialog', 'popover', 'drawer', 'group', 'panel']) {
		it(`is rendered by the ${root}`, async () => {
			const screen = render(ChildrenSwapTest);
			expect(content(root)).toBe('First');
			await screen.rerender({ second: true });
			expect(content(root)).toBe('Second');
			await screen.rerender({ second: false });
			expect(content(root)).toBe('First');
		});
	}

	it('is not rendered by a button, which warns in development; {#key} renders it', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		try {
			const screen = render(ChildrenSwapTest);
			await screen.rerender({ second: true });
			expect(content('button')).toBe('First');
			expect(warn).toHaveBeenCalledWith(
				expect.stringContaining('Button.Root renders the `children` snippet that it got at mount')
			);
			expect(content('keyed')).toBe('Second');
		} finally {
			warn.mockRestore();
		}
	});
});
