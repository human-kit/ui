import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ToolbarTest from '../root/toolbar-test.svelte';

describe('Toolbar.Separator', () => {
	it('crosses the toolbar, and it is not an item', async () => {
		const screen = await render(ToolbarTest);
		const separator = screen.getByTestId('separator').element() as HTMLElement;
		expect(separator.getAttribute('role')).toBe('separator');
		expect(separator.getAttribute('aria-orientation')).toBe('vertical');
		expect(separator.dataset.toolbarSeparator).toBe('true');
		expect(separator.hasAttribute('tabindex')).toBe(false);
		await screen.rerender({ orientation: 'vertical' });
		expect(separator.dataset.orientation).toBe('horizontal');
	});
});
