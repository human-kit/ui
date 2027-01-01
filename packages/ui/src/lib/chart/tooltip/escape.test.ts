import { flushSync, tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import EscapeDialogTest from './escape-dialog-test.svelte';
import EscapeTest from './escape-test.svelte';

const plot = () => document.querySelector<SVGSVGElement>('svg[data-plot]')!;
const text = () =>
	document.querySelector('[data-tooltip]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null;

/** Sends a pointer event at a position in the plot, and waits for the box. */
async function send(type: string, x: number, y: number, pointerType = 'mouse') {
	const { left, top } = plot().getBoundingClientRect();
	const init = { bubbles: true, clientX: left + x, clientY: top + y, pointerType };
	plot().dispatchEvent(new PointerEvent(type, init));
	flushSync();
	await tick();
}

/** Presses Escape where the focus is. It gives whether something took the key. */
async function escape() {
	const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
	document.activeElement!.dispatchEvent(event);
	flushSync();
	await tick();
	return event.defaultPrevented;
}
const dialog = () => document.querySelector('[role="dialog"][data-state="open"]');

describe('Chart.Tooltip after Escape', () => {
	it('stays closed at the same point, and opens at another one', async () => {
		await render(EscapeTest);
		await userEvent.keyboard('{Tab}');
		await send('pointermove', 200, 184);
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{Escape}');
		expect(text()).toBeNull();
		await send('pointermove', 202, 183);
		await send('pointermove', 199, 180);
		expect(text()).toBeNull();
		await send('pointermove', 395, 4);
		expect(text()).toBe('30 A 1,000');
	});

	it('opens at the same point after the pointer leaves the point or the plot', async () => {
		await render(EscapeTest);
		await userEvent.keyboard('{Tab}');
		for (const leave of [
			() => send('pointermove', 200, 40),
			async () => {
				await send('pointerleave', 200, 210);
				await send('pointerenter', 200, 199);
			}
		]) {
			await send('pointermove', 200, 184);
			await userEvent.keyboard('{Escape}');
			expect(text()).toBeNull();
			await leave();
			expect(text()).toBeNull();
			await send('pointermove', 200, 184);
			expect(text()).toBe('20 A 80');
		}
	});

	it('opens for a new tap at the same point', async () => {
		await render(EscapeTest);
		await userEvent.keyboard('{Tab}');
		const tap = async () => {
			for (const type of ['enter', 'down', 'up', 'leave']) {
				await send(`pointer${type}`, 200, 184, 'touch');
			}
		};
		await tap();
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{Escape}');
		expect(text()).toBeNull();
		await tap();
		expect(text()).toBe('20 A 80');
	});

	it('shows the next point of the keyboard', async () => {
		await render(EscapeTest);
		await userEvent.keyboard('{Tab}');
		await send('pointermove', 200, 184);
		await userEvent.keyboard('{Escape}');
		await userEvent.keyboard('{ArrowRight}');
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{ArrowRight}');
		expect(text()).toBe('30 A 1,000');
	});

	it('closes when the focus is not in the plot, and takes one Escape', async () => {
		await render(EscapeDialogTest, { inside: false });
		for (const focus of [document.body, document.querySelector('input')!]) {
			focus.focus();
			await send('pointerenter', 200, 184);
			await send('pointermove', 200, 184);
			expect(text()).toBe('20 A 80');
			expect(await escape()).toBe(true);
			expect(text()).toBeNull();
			await send('pointermove', 201, 184);
			expect(text()).toBeNull();
			// The next one is for the page.
			expect(await escape()).toBe(false);
		}
	});

	it('leaves an Escape that something else took', async () => {
		await render(EscapeTest);
		await send('pointermove', 200, 184);
		const take = (event: Event) => event.preventDefault();
		window.addEventListener('keydown', take, { capture: true, once: true });
		await escape();
		expect(text()).toBe('20 A 80');
	});

	it('closes before the dialog that holds the chart', async () => {
		await render(EscapeDialogTest, { inside: true });
		await vi.waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
		await send('pointermove', 200, 184);
		expect(text()).toBe('20 A 80');
		await escape();
		expect(text()).toBeNull();
		expect(dialog()).not.toBeNull();
		await escape();
		expect(dialog()).toBeNull();
	});

	it('leaves Escape to a dialog over the chart', async () => {
		await render(EscapeDialogTest, { inside: false });
		// The box of a tap stays, and the tap opens the dialog.
		for (const type of ['pointerenter', 'pointerdown', 'pointerup', 'pointerleave', 'click']) {
			await send(type, 200, 184, 'touch');
		}
		await vi.waitFor(() => expect(dialog()!.contains(document.activeElement)).toBe(true));
		expect(text()).toBe('20 A 80');
		await escape();
		expect(dialog()).toBeNull();
	});

	it('listens to the document only while it is open', async () => {
		const [add, remove] = (['addEventListener', 'removeEventListener'] as const).map((name) =>
			vi.spyOn(document, name)
		);
		// Svelte has a listener of its own, not in the capture phase.
		const count = () =>
			[add, remove].map(
				(spy) =>
					spy.mock.calls.filter(([type, , capture]) => type === 'keydown' && capture === true)
						.length
			);
		const { unmount } = await render(EscapeTest);
		expect(count()).toEqual([0, 0]);
		await send('pointermove', 200, 184);
		await send('pointermove', 395, 4);
		expect(count()).toEqual([1, 0]);
		await send('pointerleave', 200, 210);
		expect(count()).toEqual([1, 1]);
		await send('pointermove', 200, 184);
		unmount();
		expect(count()).toEqual([2, 2]);
		add.mockRestore();
		remove.mockRestore();
	});
});
