import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import FocusTrapScrollTest from './focus-trap-scroll-test.svelte';

describe('focus trap: the first focus when a panel opens', () => {
	afterEach(() => {
		document.querySelectorAll('[role="dialog"]').forEach((d) => d.remove());
		document.querySelectorAll('[data-dialog-overlay]').forEach((o) => o.remove());
	});

	for (const kind of ['popover', 'dialog', 'drawer'] as const) {
		it(`does not scroll a long ${kind} to its first control`, async () => {
			const screen = await render(FocusTrapScrollTest, { kind });
			await screen.getByRole('button', { name: 'Open' }).click();

			const panel = () => document.querySelector<HTMLElement>('.scroll-panel');
			await expect.poll(() => panel()?.contains(document.activeElement)).toBe(true);

			// The control at the end of the text holds the focus, and the panel still shows its start.
			expect(document.activeElement?.textContent).toBe('Accept');
			expect(panel()!.scrollHeight).toBeGreaterThan(panel()!.clientHeight);
			expect(panel()!.scrollTop).toBe(0);
		});
	}
});
