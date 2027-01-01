import { pressBack } from '../test-utils/android-back.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import CloseRequestTest from './close-request-test.svelte';

// The DOM types of TypeScript do not have `CloseWatcher` yet.
interface Watcher extends EventTarget {
	onclose: ((event: Event) => void) | null;
	destroy(): void;
}
const host = window as unknown as { CloseWatcher?: new () => Watcher };
const Native = host.CloseWatcher;
const isSupported = Native !== undefined;
// The watchers that the library holds, real ones.
const watchers = new Set<object>();

const pressEscape = () => userEvent.keyboard('{Escape}');
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 20));
const panel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
// A dialog or a drawer stays in the DOM through its exit, with the closed state.
const isOpen = (label: string) => {
	const node = panel(label);
	return !!node && node.getAttribute('data-state') !== 'closed';
};

async function press(screen: Awaited<ReturnType<typeof render>>, name: string, label: string) {
	await screen.getByRole('button', { name, exact: true }).click();
	await expect.poll(() => isOpen(label)).toBe(true);
}

async function expectClosed(label: string) {
	await expect.poll(() => isOpen(label)).toBe(false);
}

/**
 * A watcher of the page, older than the layers. It hears Back only when the library keeps none, as
 * the history of the browser does.
 */
async function watchThePage() {
	const heard = vi.fn();
	const button = document.createElement('button');
	button.textContent = 'Watch the page';
	button.onclick = () => {
		const watcher = new Native!();
		watcher.onclose = heard;
		button.remove();
	};
	document.body.append(button);
	await userEvent.click(button);
	return heard;
}

beforeAll(() => {
	if (!Native) return;
	host.CloseWatcher = class extends Native {
		constructor() {
			super();
			watchers.add(this);
			this.addEventListener('close', () => watchers.delete(this));
		}
		override destroy() {
			watchers.delete(this);
			super.destroy();
		}
	};
});

afterAll(() => {
	if (Native) host.CloseWatcher = Native;
});

afterEach(async () => {
	cleanup();
	await nextTask();
});

describe.runIf(isSupported)('Back (the close request of the platform)', () => {
	it.each([
		['Open dialog', 'First'],
		['Open drawer', 'Drawer']
	])('closes the layer of "%s", and the next Back is for the page', async (name, label) => {
		const screen = await render(CloseRequestTest);
		const page = await watchThePage();

		await press(screen, name, label);
		await pressBack();

		await expectClosed(label);
		expect(page).not.toHaveBeenCalled();
		await expect.poll(() => watchers.size).toBe(0);
		await pressBack();
		expect(page).toHaveBeenCalledOnce();
	});

	it('gives the reason of Escape, and no focus ring after a press', async () => {
		const onPopoverChange = vi.fn();
		const screen = await render(CloseRequestTest, { onPopoverChange });
		await press(screen, 'Open dialog', 'First');
		await press(screen, 'Open popover', 'Popover');

		await pressBack();

		await expectClosed('Popover');
		expect(onPopoverChange.mock.lastCall?.[0]).toBe(false);
		expect(onPopoverChange.mock.lastCall?.[1].reason).toBe('escape-key');
		const trigger = screen.getByRole('button', { name: 'Open popover' }).element();
		await expect.poll(() => document.activeElement).toBe(trigger);
		expect(trigger.hasAttribute('data-focus-visible')).toBe(false);
	});

	it.each([
		['Open nested', 'Nested'],
		['Open popover', 'Popover'],
		['Open menu', 'Menu'],
		['Show countries', 'Country']
	])('closes the layer of "%s" before the dialog around it', async (name, label) => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await screen.getByRole('button', { name, exact: true }).click();
		const upper = () =>
			label === 'Country'
				? document.querySelector('[data-combobox-popover]')
				: document.querySelector(`[aria-label="${label}"]`);
		await expect.poll(upper).toBeTruthy();

		await pressBack();

		await expect.poll(upper).toBeNull();
		expect(isOpen('First')).toBe(true);
		await pressBack();
		await expectClosed('First');
		await expect.poll(() => watchers.size).toBe(0);
	});

	it('closes a select before the dialog around it', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await screen.getByRole('combobox', { name: /Fruit/ }).click();
		await expect.poll(() => document.querySelector('[data-select-popover]')).toBeTruthy();

		await pressBack();

		await expect.poll(() => document.querySelector('[data-select-popover]')).toBeNull();
		expect(isOpen('First')).toBe(true);
		await pressBack();
		await expectClosed('First');
	});

	// The platform takes this key for a close request too, thus the watcher must not be there.
	it.skipIf(server.browser !== 'chromium')(
		'gets no close request from the Escape of an IME composition',
		async () => {
			const screen = await render(CloseRequestTest);
			await press(screen, 'Open dialog', 'First');
			const field = document.createElement('input');
			const composing: boolean[] = [];
			// The dialog does not get the key, thus only a close request can close it.
			field.addEventListener('keydown', (event) => {
				composing.push(event.isComposing);
				event.stopPropagation();
			});
			panel('First')!.append(field);
			field.focus();
			await cdp().send('Input.imeSetComposition', {
				text: 'ni',
				selectionStart: 2,
				selectionEnd: 2
			});

			await pressEscape();
			await nextTask();

			expect(composing).toEqual([true]);
			expect(isOpen('First')).toBe(true);
		}
	);

	it('closes a submenu alone', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await press(screen, 'Open menu', 'Menu');
		await screen.getByRole('menuitem', { name: 'More' }).click();
		await expect.poll(() => panel('Submenu')).toBeTruthy();

		await pressBack();

		await expect.poll(() => panel('Submenu')).toBeNull();
		expect(isOpen('Menu')).toBe(true);
		await pressBack();
		await expect.poll(() => panel('Menu')).toBeNull();
		expect(isOpen('First')).toBe(true);
	});

	it('closes one layer for each Back when no user action opened them', async () => {
		const screen = await render(CloseRequestTest);
		await screen.rerender({ open: true });
		await expect.poll(() => isOpen('First')).toBe(true);
		await screen.rerender({ open: true, nestedOpen: true });
		await expect.poll(() => isOpen('Nested')).toBe(true);

		await pressBack();

		await expectClosed('Nested');
		await nextTask();
		expect(isOpen('First')).toBe(true);
		await pressBack();
		await expectClosed('First');
	});

	it.each([
		['shouldCloseOnEscape is false', { shouldCloseOnEscape: false }],
		['the owner of the open state refuses the close', { refuses: true }]
	])('keeps the dialog for one Back for each user action when %s', async (_, props) => {
		const screen = await render(CloseRequestTest, props);
		const page = await watchThePage();
		await press(screen, 'Open dialog', 'First');

		await pressBack();
		await nextTask();
		expect(isOpen('First')).toBe(true);
		expect(page).not.toHaveBeenCalled();
		// The platform does not let a page keep a second Back without a new user action.
		expect(watchers.size).toBe(0);

		await screen.getByText('Text of the dialog').click();
		await expect.poll(() => watchers.size).toBe(1);
		await pressBack();
		await nextTask();
		expect(isOpen('First')).toBe(true);
		expect(page).not.toHaveBeenCalled();

		await pressBack();
		expect(page).toHaveBeenCalledOnce();
	});

	it('leaves Back to the page for a non-modal drawer that does not close', async () => {
		const screen = await render(CloseRequestTest, { modal: false, shouldCloseOnEscape: false });
		await press(screen, 'Open drawer', 'Drawer');

		expect(watchers.size).toBe(0);
	});

	it('gives the Back of an exit animation to the layer below', async () => {
		const screen = await render(CloseRequestTest, { slow: true });
		const page = await watchThePage();
		await press(screen, 'Open dialog', 'First');

		await pressBack();
		await expectClosed('First');

		// The panel fades out, and it must hold no watcher.
		expect(panel('First')).toBeTruthy();
		expect(watchers.size).toBe(0);
		await pressBack();
		expect(page).toHaveBeenCalledOnce();
	});

	it('closes the dialog below on a second Back during the exit of the upper one', async () => {
		const screen = await render(CloseRequestTest, { slow: true });
		await press(screen, 'Open dialog', 'First');
		await press(screen, 'Open nested', 'Nested');

		await pressBack();
		await expectClosed('Nested');
		expect(panel('Nested')).toBeTruthy();
		await pressBack();

		await expectClosed('First');
	});

	it('holds no watcher for a layer that goes away while open', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await press(screen, 'Open popover', 'Popover');
		expect(watchers.size).toBe(1);

		screen.unmount();

		expect(watchers.size).toBe(0);
	});

	// Chrome on Android loses Back on the next page when a page is left with a watcher.
	it('holds no watcher while the page is away, and takes it back on the return', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');

		window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
		expect(watchers.size).toBe(0);
		window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));

		expect(watchers.size).toBe(1);
	});

	it('closes the suggestions of a mention before the dialog around them', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		const field = screen.getByRole('textbox', { name: 'Comment' });
		await field.click();
		await userEvent.keyboard('Hi @');
		const suggestions = () => document.querySelector('[data-testid="suggestions"]');
		await expect.poll(suggestions).toBeTruthy();

		await pressBack();

		await expect.poll(suggestions).toBeNull();
		expect(isOpen('First')).toBe(true);
		await expect.element(field).toHaveValue('Hi @');
		await expect.element(field).toHaveFocus();
		await pressBack();
		await expectClosed('First');
		await expect.poll(() => watchers.size).toBe(0);
	});

	it('closes a native popover in the dialog first', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await screen.getByRole('button', { name: 'Open native popover' }).click();
		const native = document.querySelector('[data-testid="native"]')!;
		expect(native.matches(':popover-open')).toBe(true);

		await pressBack();

		await expect.poll(() => native.matches(':popover-open')).toBe(false);
		expect(isOpen('First')).toBe(true);
		await pressBack();
		await expectClosed('First');
	});
});

describe('Escape with a watcher on the page', () => {
	it('closes one layer for each press', async () => {
		const screen = await render(CloseRequestTest);
		await press(screen, 'Open dialog', 'First');
		await press(screen, 'Open nested', 'Nested');

		await pressEscape();

		await expectClosed('Nested');
		await nextTask();
		expect(isOpen('First')).toBe(true);
		await pressEscape();
		await expectClosed('First');
	});

	it.runIf(isSupported)('does not use up the watcher of a dialog that stays open', async () => {
		const screen = await render(CloseRequestTest, { shouldCloseOnEscape: false });
		await press(screen, 'Open dialog', 'First');

		await pressEscape();
		await pressEscape();

		await expect.poll(() => watchers.size).toBe(1);
		expect(isOpen('First')).toBe(true);
	});

	it('still reaches a native popover in a dialog that stays open', async () => {
		const screen = await render(CloseRequestTest, { shouldCloseOnEscape: false });
		await press(screen, 'Open dialog', 'First');
		await screen.getByRole('button', { name: 'Open native popover' }).click();
		const native = document.querySelector('[data-testid="native"]')!;

		await pressEscape();

		await expect.poll(() => native.matches(':popover-open')).toBe(false);
		expect(isOpen('First')).toBe(true);
	});
});

describe('A browser without CloseWatcher', () => {
	it('opens and closes the layers', async () => {
		const spied = host.CloseWatcher;
		host.CloseWatcher = undefined;
		try {
			const screen = await render(CloseRequestTest);
			await press(screen, 'Open dialog', 'First');
			await press(screen, 'Open popover', 'Popover');

			await pressEscape();
			await expect.poll(() => panel('Popover')).toBeNull();
			await pressEscape();
			await expectClosed('First');
		} finally {
			host.CloseWatcher = spied;
		}
	});
});
