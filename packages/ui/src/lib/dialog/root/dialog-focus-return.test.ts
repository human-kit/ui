import { describe, it, expect, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DialogFocusReturnTest from './dialog-focus-return-test.svelte';

const dialog = () => document.querySelector('[role="dialog"]');

async function openDialog(screen: Awaited<ReturnType<typeof render>>) {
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
		const screen = await render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await userEvent.keyboard('{Escape}');

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after Dialog.Close', async () => {
		const screen = await render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await screen.getByRole('button', { name: 'Dismiss' }).click();

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when a button in the panel sets the bound open to false', async () => {
		const screen = await render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		await screen.getByRole('button', { name: 'Set open false' }).click();

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when the parent sets the bound open to false', async () => {
		const screen = await render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		flushSync(() => screen.component.closeFromOutside());

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
		const screen = await render(DialogFocusReturnTest);
		const trigger = await openDialog(screen);

		// The overlay covers the page: a press there lands on nothing that takes the focus.
		await userEvent.click(document.body, { position: { x: 5, y: 5 } });

		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	// An app can scroll a pane of its layout and not the page. The scroll lock does not hold that one.
	describe.each(['page', 'pane'])(
		'in a %s that the user scrolled away from the element',
		(kind) => {
			const PLACE = 2000;

			async function setup(props: { trigger?: boolean } = {}) {
				const screen = await render(DialogFocusReturnTest, { tall: true, ...props });
				const pane = screen.container;
				if (kind === 'pane') pane.style.cssText = 'height: 300px; overflow: auto';
				const scroller = kind === 'pane' ? pane : document.documentElement;
				return { screen, scroller };
			}

			async function openFromCode({ screen, scroller }: Awaited<ReturnType<typeof setup>>) {
				scroller.scrollTop = PLACE;
				flushSync(() => screen.component.openFromCode());
				await expect.poll(() => dialog()?.contains(document.activeElement)).toBe(true);
			}

			async function expectSamePlace(
				{ scroller }: Awaited<ReturnType<typeof setup>>,
				element: Element
			) {
				await expect.poll(dialog).toBeNull();
				await expect.poll(() => document.activeElement).toBe(element);
				// The page gets its place back with the unlock, and a pane never loses its own.
				expect(scroller.scrollTop).toBeCloseTo(PLACE, 0);
			}

			afterEach(() => window.scrollTo(0, 0));

			it.each([
				['Escape', () => userEvent.keyboard('{Escape}')],
				['Dialog.Close', () => userEvent.click(document.querySelector('[data-dialog-close]')!)]
			])('does not scroll to the trigger at a close with %s', async (_, close) => {
				const view = await setup();
				const trigger = view.screen.getByRole('button', { name: 'Open Dialog' }).element();
				await openFromCode(view);

				await close();

				await expectSamePlace(view, trigger);
			});

			it('does not scroll to the trigger when the parent closes the dialog', async () => {
				const view = await setup();
				const trigger = view.screen.getByRole('button', { name: 'Open Dialog' }).element();
				await openFromCode(view);

				flushSync(() => view.screen.component.closeFromOutside());

				await expectSamePlace(view, trigger);
			});

			it('does not scroll to the element that had the focus, with no trigger', async () => {
				const view = await setup({ trigger: false });
				const before = view.screen.getByRole('button', { name: 'Elsewhere' }).element();
				(before as HTMLElement).focus();
				await openFromCode(view);

				await userEvent.keyboard('{Escape}');

				await expectSamePlace(view, before);
			});
		}
	);
});
