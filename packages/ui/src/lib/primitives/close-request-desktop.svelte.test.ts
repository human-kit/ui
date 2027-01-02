import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CloseRequestTest from './close-request-test.svelte';

/**
 * A desktop has one close request, `Escape`, and the layers answer it in `keydown`. A watcher there
 * has no use, and it takes the key from a listener of the application that stops it.
 */
const host = window as unknown as { CloseWatcher?: new () => object };
const Native = host.CloseWatcher;
const made = vi.fn();
if (Native) {
	host.CloseWatcher = class extends Native {
		constructor() {
			super();
			made();
		}
	};
}

const isOpen = (label: string) => {
	const node = document.querySelector(`[aria-label="${label}"]`);
	return !!node && node.getAttribute('data-state') !== 'closed';
};
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 20));

async function open(screen: Awaited<ReturnType<typeof render>>, name: string, label: string) {
	await screen.getByRole('button', { name, exact: true }).click();
	await expect.poll(() => isOpen(label)).toBe(true);
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe('On a desktop', () => {
	// First in the file, thus the listener is older than each listener of the layers. It does not
	// call `preventDefault`, thus the platform still has its close request for the key.
	it('keeps the dialog when the application stops Escape before the layers', async () => {
		const stop = (event: KeyboardEvent) => {
			if (event.key === 'Escape') event.stopImmediatePropagation();
		};
		window.addEventListener('keydown', stop, true);
		try {
			const screen = await render(CloseRequestTest);
			await open(screen, 'Open dialog', 'First');

			await userEvent.keyboard('{Escape}');
			await nextTask();
			await userEvent.keyboard('{Escape}');
			await nextTask();

			expect(isOpen('First')).toBe(true);
		} finally {
			window.removeEventListener('keydown', stop, true);
		}
	});

	it('makes no CloseWatcher and no listener for one', async () => {
		made.mockClear();
		const listened = vi.spyOn(window, 'addEventListener');
		const screen = await render(CloseRequestTest);
		await open(screen, 'Open dialog', 'First');
		await open(screen, 'Open popover', 'Popover');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => isOpen('Popover')).toBe(false);
		await open(screen, 'Open menu', 'Menu');

		expect(made).not.toHaveBeenCalled();
		expect(listened.mock.calls.map(([type]) => type)).not.toContain('pagehide');
	});
});
