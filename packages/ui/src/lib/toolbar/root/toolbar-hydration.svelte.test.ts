import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { hydrate, unmount } from 'svelte';
import ToolbarTest from './toolbar-test.svelte';

const FIXTURE = '/src/lib/toolbar/root/toolbar-test.svelte';

describe('Toolbar hydration', () => {
	const target = document.createElement('div');
	document.body.append(target);
	afterEach(() => {
		target.replaceChildren();
	});

	it('keeps the server markup, and leaves one tab stop', async () => {
		const warn = vi.spyOn(console, 'warn');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		const undo = target.querySelector('[data-testid="undo"]');
		const component = hydrate(ToolbarTest, { target });
		expect(target.querySelector('[data-testid="undo"]')).toBe(undo);
		const toolbar = target.querySelector('[role="toolbar"]')!;
		await expect.poll(() => toolbar.querySelectorAll('[tabindex="0"]').length).toBe(1);
		expect(warn).not.toHaveBeenCalled();
		await unmount(component);
	});
});
