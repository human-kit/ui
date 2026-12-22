import { describe, it, expect, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DialogFocusReturnTest from './dialog-focus-return-test.svelte';
import DialogNestedReturnTest from './dialog-nested-return-test.svelte';

const dialog = () => document.querySelector('[role="dialog"]');

async function openDialog(screen: ReturnType<typeof render>) {
	const trigger = screen.getByRole('button', { name: 'Open Dialog' });
	// Read now: while the modal is open the page is inert and the locator finds nothing.
	const element = trigger.element() as HTMLElement;
	await trigger.click();
	await expect.poll(dialog).toBeTruthy();
	// The trap moves the focus into the panel one frame after the open.
	await expect.poll(() => dialog()?.contains(document.activeElement)).toBe(true);
	return element;
}

describe('Dialog focus return', () => {
	afterEach(() => {
		document.querySelectorAll('[role="dialog"]').forEach((d) => d.remove());
		document.querySelectorAll('[data-dialog-overlay]').forEach((o) => o.remove());
	});

	it('returns the focus to the trigger on Escape', async () => {
		const screen = render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await userEvent.keyboard('{Escape}');

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after Dialog.Close', async () => {
		const screen = render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await screen.getByRole('button', { name: 'Dismiss' }).click();

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when a button in the panel sets the bound open to false', async () => {
		const screen = render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await screen.getByRole('button', { name: 'Set open false' }).click();

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when the parent sets the bound open to false', async () => {
		const screen = render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		flushSync(() => screen.component.closeFromOutside());

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
		const screen = render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		// The overlay covers the page: a press there lands on nothing that takes the focus.
		await userEvent.click(document.body, { position: { x: 5, y: 5 } });

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	describe('over a dialog', () => {
		async function openBoth(props: Record<string, unknown>) {
			const screen = render(DialogNestedReturnTest, props);
			const trigger = screen.getByRole('button', { name: 'Edit' });
			const element = trigger.element() as HTMLElement;
			await trigger.click();
			const inner = screen.getByRole('button', { name: 'Delete' });
			await expect.poll(() => document.activeElement).toBe(inner.element());
			await inner.click();
			const confirm = screen.getByRole('button', { name: 'Confirm' });
			await expect.poll(() => document.activeElement).toBe(confirm.element());
			return { element, confirm };
		}

		it.each([
			['inner-first', false],
			['outer-first', false],
			['outer', false],
			['outer-then-inner', false],
			['inner-first', true],
			['outer-first', true],
			['outer', true]
		])('returns the focus to the outer trigger (closes: %s, slow: %s)', async (closes, slow) => {
			document.body.classList.toggle('slow', slow);
			const { element, confirm } = await openBoth({ closes });
			await confirm.click();
			await expect.poll(dialog).toBeNull();
			await expect.poll(() => document.activeElement).toBe(element);
			document.body.classList.remove('slow');
		});

		it('returns the focus one dialog at a time on Escape', async () => {
			const { element } = await openBoth({});
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.activeElement?.textContent).toBe('Delete');
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.activeElement).toBe(element);
		});
	});
});
