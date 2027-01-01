import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ToolbarTest from '../root/toolbar-test.svelte';
import ToolbarGroup from './toolbar-group.svelte';

describe('Toolbar.Group', () => {
	it('is a group with the name and the orientation of its toolbar', async () => {
		const screen = await render(ToolbarTest, { orientation: 'vertical' });
		const group = screen.getByRole('group', { name: 'History' }).element() as HTMLElement;
		expect(group.dataset.toolbarGroup).toBe('true');
		expect(group.dataset.orientation).toBe('vertical');
		expect(group.hasAttribute('data-disabled')).toBe(false);
		await screen.rerender({ groupDisabled: true });
		expect(group.dataset.disabled).toBe('true');
	});

	it('says that it needs a toolbar', async () => {
		await expect(render(ToolbarGroup)).rejects.toThrow(
			'Toolbar.Group must be used inside a Toolbar.Root'
		);
	});
});
