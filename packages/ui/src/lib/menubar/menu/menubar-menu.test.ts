import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { MenuOpenChangeDetails } from '../../menu/index.js';
import { openNames, restCursor, trigger } from '../../test-utils/menubar.js';
import MenubarContent from '../content/menubar-content.svelte';
import MenubarTest from '../root/menubar-test.svelte';
import MenubarTrigger from '../trigger/menubar-trigger.svelte';
import MenubarMenu from './menubar-menu.svelte';

restCursor();

describe('Menubar.Menu', () => {
	it('reports its own open state with the reason', async () => {
		const seen: [boolean, string][] = [];
		await render(MenubarTest, {
			onFileOpenChange: (open: boolean, details: MenuOpenChangeDetails) =>
				seen.push([open, details.reason])
		});
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await userEvent.keyboard('{Escape}');
		await expect.poll(openNames).toEqual([]);
		expect(seen).toEqual([
			[true, 'trigger-press'],
			[false, 'escape-key']
		]);
	});

	it('keeps one menu open when the consumer refuses its close', async () => {
		const onChange = vi.fn();
		await render(MenubarTest, {
			onChange,
			onFileOpenChange: (open, details) => {
				if (!open) details.cancel();
			}
		});
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await userEvent.hover(trigger('Edit'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openNames()).toEqual(['File']);
		// The bar asked for `edit`, and then tells that `file` stays open.
		expect(onChange.mock.calls.map(([value]) => value)).toEqual(['file', 'edit', 'file']);
	});

	it('names the part that is outside a Menubar.Root', async () => {
		await expect(render(MenubarMenu)).rejects.toThrow(
			'Menubar.Menu must be used inside a Menubar.Root'
		);
		await expect(render(MenubarTrigger)).rejects.toThrow(
			'Menubar.Trigger must be used inside a Menubar.Root'
		);
		await expect(render(MenubarContent)).rejects.toThrow(
			'Menubar.Content must be used inside a Menubar.Root'
		);
	});
});
