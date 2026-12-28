import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { resetTooltipGroup } from './tooltip-group.js';
import TooltipRemovedTest from './tooltip-removed-test.svelte';

const content = () => document.querySelector('[data-testid="removed-content"]');

describe('Tooltip that leaves the page with the focus', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};

	beforeEach(() => {
		resetTooltipGroup();
		errors.length = 0;
		window.addEventListener('error', onError);
		// Svelte warns, and does not throw, for a read of what is gone.
		vi.spyOn(console, 'warn').mockImplementation((...args) => {
			if (String(args[0]).includes('derived_inert')) errors.push('derived_inert');
		});
	});
	afterEach(() => {
		window.removeEventListener('error', onError);
		vi.restoreAllMocks();
	});

	it.each(['trigger', 'tooltip'] as const)('throws nothing when the %s goes away', async (gone) => {
		const changes: boolean[] = [];
		const screen = render(TooltipRemovedTest, {
			props: { onOpenChange: (open: boolean) => changes.push(open) }
		});
		document.querySelector('button')!.focus();
		await userEvent.tab();
		await expect.poll(content).not.toBeNull();

		await screen.rerender({ gone });

		expect(errors).toEqual([]);
		if (gone === 'tooltip') await expect.poll(content).toBeNull();
		// Only Chromium sends `blur` for an element that leaves the page.
		if (server.browser !== 'chromium') return;
		await expect.poll(content).toBeNull();
		expect(changes).toEqual([true, false]);
	});
});
