import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import AlertDialogTest from './alert-dialog-test.svelte';

const dialog = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
const button = (name: string) => page.getByRole('button', { name, exact: true });
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
const focused = () => document.activeElement?.textContent?.trim();

async function openDialog() {
	await userEvent.click(button('Delete'));
	await frame();
}

/** The layer that centers the panel covers the overlay. */
const pressOutside = () =>
	userEvent.click(document.querySelector('[data-dialog-positioner]')!, {
		position: { x: 5, y: 5 }
	});

/** An action whose end the test decides. */
function deferred() {
	let resolve!: (value?: unknown) => void;
	let reject!: (reason: unknown) => void;
	const action = vi.fn(
		() =>
			new Promise((yes, no) => {
				resolve = yes;
				reject = no;
			})
	);
	return {
		action,
		resolve: (value?: unknown) => resolve(value),
		reject: (e: unknown) => reject(e)
	};
}

afterEach(() => vi.restoreAllMocks());

describe('AlertDialog', () => {
	it('is an alert dialog with a name and a description', async () => {
		await render(AlertDialogTest);
		await openDialog();
		const panel = dialog()!;
		expect(panel.getAttribute('aria-modal')).toBe('true');
		const textOf = (name: string) =>
			document.getElementById(panel.getAttribute(name)!)?.textContent?.trim();
		expect(textOf('aria-labelledby')).toBe('Delete the project?');
		expect(textOf('aria-describedby')).toBe('You cannot undo this.');
		expect(await axeViolations(document.body)).toBe('');
	});

	it('warns in development when the name or the description is missing', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(AlertDialogTest, { named: false });
		await openDialog();
		expect(warn.mock.calls.map(([text]) => text)).toEqual([
			expect.stringContaining('AlertDialog.Title'),
			expect.stringContaining('AlertDialog.Description')
		]);
	});

	it('moves the focus to Cancel, wherever it is in the panel, and back to the trigger', async () => {
		await render(AlertDialogTest);
		await openDialog();
		expect(focused()).toBe('Cancel');
		await userEvent.keyboard('{Enter}');
		await expect.poll(dialog).toBeNull();
		expect(focused()).toBe('Delete');
	});

	it('moves the focus to `initialFocus`', async () => {
		await render(AlertDialogTest, { focusInput: true });
		await openDialog();
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Name');
	});

	it('gives the focus back to the element before it when it has no trigger', async () => {
		const props = $state({ open: false, trigger: false });
		await render(AlertDialogTest, props);
		await userEvent.click(page.getByTestId('before'));
		(page.getByTestId('before').element() as HTMLElement).focus();
		props.open = true;
		flushSync();
		await frame();
		expect(focused()).toBe('Cancel');
		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
		expect(focused()).toBe('Before');
	});

	it('gives the focus to a different `triggerRef` when the action removes the trigger', async () => {
		const props = $state<{ trigger: boolean; triggerRef?: HTMLElement; onAction: () => void }>({
			trigger: true,
			triggerRef: undefined,
			onAction() {
				props.trigger = false;
				props.triggerRef = page.getByTestId('before').element() as HTMLElement;
			}
		});
		await render(AlertDialogTest, props);
		await openDialog();
		await userEvent.click(button('Confirm'));
		await expect.poll(dialog).toBeNull();
		await expect.poll(focused).toBe('Before');
	});

	it('closes on Escape, and not on a press outside', async () => {
		await render(AlertDialogTest);
		await openDialog();
		await pressOutside();
		await frame();
		expect(dialog()).not.toBeNull();
		expect(focused()).toBe('Cancel');
		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
	});

	it('closes on a press outside when you ask for it', async () => {
		await render(AlertDialogTest, { content: { shouldCloseOnInteractOutside: true } });
		await openDialog();
		await pressOutside();
		await expect.poll(dialog).toBeNull();
	});

	it('runs a synchronous action and closes', async () => {
		const onAction = vi.fn();
		const onOpenChange = vi.fn();
		await render(AlertDialogTest, { onAction, onOpenChange });
		await openDialog();
		await userEvent.click(button('Confirm'));
		expect(onAction).toHaveBeenCalledTimes(1);
		await expect.poll(dialog).toBeNull();
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
		expect(focused()).toBe('Delete');
	});

	it('stays open when the action returns false', async () => {
		await render(AlertDialogTest, { onAction: () => false });
		await openDialog();
		await userEvent.click(button('Confirm'));
		await frame();
		expect(dialog()).not.toBeNull();
		expect(dialog()!.hasAttribute('data-pending')).toBe(false);
	});

	it('stays open while the action runs, and blocks the other ways out', async () => {
		const { action, resolve } = deferred();
		const second = vi.fn();
		await render(AlertDialogTest, {
			onAction: action,
			onSecond: second,
			content: { shouldCloseOnInteractOutside: true }
		});
		await openDialog();
		await userEvent.click(button('Confirm'));
		const pendingButton = button('Deleting').element() as HTMLButtonElement;
		expect(dialog()!.hasAttribute('data-pending')).toBe(true);
		expect(pendingButton.getAttribute('aria-busy')).toBe('true');
		expect(button('Archive').element().getAttribute('aria-disabled')).toBe('true');
		expect(button('Archive').element().hasAttribute('data-pending')).toBe(false);
		expect(await axeViolations(document.body)).toBe('');

		pendingButton.click();
		(button('Archive').element() as HTMLElement).click();
		(button('Cancel').element() as HTMLElement).click();
		await userEvent.keyboard('{Escape}');
		await pressOutside();
		await frame();
		expect(action).toHaveBeenCalledTimes(1);
		expect(second).not.toHaveBeenCalled();
		expect(dialog()).not.toBeNull();
		expect(dialog()!.contains(document.activeElement)).toBe(true);

		resolve();
		await expect.poll(dialog).toBeNull();
		expect(focused()).toBe('Delete');
	});

	it('stays open when the action fails, gives the error, and can run again', async () => {
		const { action, reject, resolve } = deferred();
		await render(AlertDialogTest, { onAction: action });
		await openDialog();
		await userEvent.click(button('Confirm'));
		reject(new Error('No network'));
		await expect.element(page.getByTestId('error')).toMatchTextContent('No network');
		expect(dialog()!.hasAttribute('data-pending')).toBe(false);
		await userEvent.click(button('Confirm'));
		expect(page.getByTestId('error').element().textContent).toBe('');
		resolve();
		await expect.poll(dialog).toBeNull();
		await openDialog();
		expect(page.getByTestId('error').element().textContent).toBe('');
	});

	it('drops the answer of an action when it closed before it', async () => {
		const { action, resolve } = deferred();
		await render(AlertDialogTest, { onAction: action });
		await openDialog();
		await userEvent.click(button('Confirm'));
		await userEvent.click(button('Stop'));
		await expect.poll(dialog).toBeNull();
		await openDialog();
		expect(dialog()!.hasAttribute('data-pending')).toBe(false);
		resolve();
		await frame();
		expect(dialog()).not.toBeNull();
	});

	it('follows the `pending` prop', async () => {
		const screen = await render(AlertDialogTest, { pending: true });
		await openDialog();
		await userEvent.keyboard('{Escape}');
		expect(dialog()).not.toBeNull();
		await screen.rerender({ pending: false });
		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
	});

	describe('with motion', () => {
		const slow = { content: { class: 'slow' } };
		const locked = () => getComputedStyle(document.body).overflow === 'hidden';

		it('gives the focus back at the start of the exit, and the scroll at its end', async () => {
			await render(AlertDialogTest, slow);
			await openDialog();
			expect(locked()).toBe(true);
			// A close in the middle of the enter would turn the transition back, and end too soon.
			await Promise.all(
				dialog()!
					.getAnimations()
					.map((animation) => animation.finished)
			);
			await userEvent.keyboard('{Escape}');
			await tick();
			expect(dialog()?.hasAttribute('data-exiting')).toBe(true);
			// The page comes back after the first frame of the exit, and the focus with it.
			await expect.poll(focused).toBe('Delete');
			expect(dialog()?.inert).toBe(true);
			expect(locked()).toBe(true);
			await expect.poll(dialog).toBeNull();
			expect(focused()).toBe('Delete');
			expect(locked()).toBe(false);
		});

		it('turns back when it opens during the exit, and closes during the entry', async () => {
			await render(AlertDialogTest, { content: { class: 'slow slower' } });
			const trigger = button('Delete').element() as HTMLElement;
			trigger.focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(dialog).not.toBeNull();
			const panel = dialog()!;
			const opacity = () => Number(getComputedStyle(panel).opacity);
			for (let round = 0; round < 3; round++) {
				// An exit is as long as the part of the entry before it: from the first frames of an entry
				// it ends at once, and the next open makes a new panel. Wait for an exit of some length.
				await expect.poll(opacity, { timeout: 4000 }).toBeGreaterThan(0.3);
				expect(opacity()).toBeLessThan(1);
				await userEvent.keyboard('{Escape}');
				await expect.poll(() => document.activeElement).toBe(trigger);
				expect(panel.hasAttribute('data-exiting')).toBe(true);
				await userEvent.keyboard('{Enter}');
				await expect.poll(focused).toBe('Cancel');
				expect(dialog()).toBe(panel);
				expect(panel.inert).toBe(false);
				expect(locked()).toBe(true);
			}
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => panel.hasAttribute('data-exiting')).toBe(true);
			await frame();
			for (const animation of panel.getAnimations()) animation.finish();
			await expect.poll(dialog).toBeNull();
			expect(document.activeElement).toBe(trigger);
			expect(locked()).toBe(false);
		});

		it('opens a new panel, and only one, when the exit ended before the open', async () => {
			await render(AlertDialogTest, slow);
			(button('Delete').element() as HTMLElement).focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(dialog).not.toBeNull();
			await userEvent.keyboard('{Escape}');
			await expect.poll(dialog).toBeNull();
			await userEvent.keyboard('{Enter}');
			await expect.poll(focused).toBe('Cancel');
			expect(document.querySelectorAll('[role="alertdialog"]').length).toBe(1);
			expect(dialog()?.inert).toBe(false);
			expect(locked()).toBe(true);
		});
	});

	it('works by touch', async () => {
		const onAction = vi.fn();
		await render(AlertDialogTest, { onAction });
		const tap = (element: Element) => {
			for (const type of ['pointerdown', 'pointerup'])
				element.dispatchEvent(
					new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch' })
				);
			(element as HTMLElement).click();
		};
		tap(button('Delete').element());
		await frame();
		tap(document.querySelector('[data-dialog-positioner]')!);
		await frame();
		expect(dialog()).not.toBeNull();
		expect(document.activeElement?.hasAttribute('data-focus-visible')).toBe(false);
		tap(button('Confirm').element());
		await expect.poll(dialog).toBeNull();
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	it('hydrates the trigger of the server with no warning', { timeout: 30_000 }, async () => {
		const target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(
			'src/lib/alert-dialog/root/alert-dialog-test.svelte',
			{}
		);
		document.body.append(target);
		expect(target.querySelector('[aria-haspopup="dialog"]')?.textContent).toContain('Delete');
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(AlertDialogTest, { target, props: {} });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		await openDialog();
		expect(focused()).toBe('Cancel');
		await unmount(app);
		target.remove();
	});
});
