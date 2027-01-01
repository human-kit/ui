import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { consumerPrevents } from './compose-event-handlers.js';
import ConsumerHandlersTest from './consumer-handlers-test.svelte';

const row = () => document.querySelector<HTMLElement>('[role^="menuitem"]')!;
const fire = (element: Element, event: Event) => element.dispatchEvent(event);
const down = () =>
	new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1 });
const key = () => new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

describe('the handlers of the consumer', () => {
	describe.each(['Item', 'CheckboxItem', 'RadioItem'] as const)('Menu.%s', (part) => {
		it('run together with the press and the highlight of the item', async () => {
			const names = ['onpointerdown', 'onkeydown', 'onpointerenter', 'onpointerleave'] as const;
			const handlers = Object.fromEntries(names.map((name) => [name, vi.fn()]));
			await render(ConsumerHandlersTest, { part, handlers });
			await expect.poll(row).toBeTruthy();

			await userEvent.hover(row());
			await expect.poll(() => row().hasAttribute('data-highlighted')).toBe(true);
			expect(handlers.onpointerenter).toHaveBeenCalled();

			fire(row(), down());
			await expect.poll(() => row().hasAttribute('data-pressed')).toBe(true);
			expect(handlers.onpointerdown).toHaveBeenCalledOnce();

			await userEvent.unhover(row());
			await expect.poll(() => row().hasAttribute('data-pressed')).toBe(false);
			expect(handlers.onpointerleave).toHaveBeenCalled();

			window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
			fire(row(), key());
			expect(handlers.onkeydown).toHaveBeenCalledOnce();
		});

		it('run on a disabled item, which shows no press', async () => {
			const onpointerdown = vi.fn();
			await render(ConsumerHandlersTest, { part, handlers: { onpointerdown }, disabled: true });
			await expect.poll(row).toBeTruthy();
			fire(row(), down());
			await new Promise((resolve) => setTimeout(resolve, 30));
			expect(onpointerdown).toHaveBeenCalledOnce();
			expect(row().hasAttribute('data-pressed')).toBe(false);
		});
	});

	const cell = () => document.querySelector<HTMLElement>('tbody td, tbody th')!;
	const selected = () => document.querySelectorAll('tbody [aria-selected="true"]').length;

	it('a click on a Table.Cell runs the handler and selects the row', async () => {
		const onclick = vi.fn();
		await render(ConsumerHandlersTest, { part: 'Cell', handlers: { onclick } });
		await userEvent.click(cell());
		expect(onclick).toHaveBeenCalledOnce();
		await expect.poll(selected).toBeGreaterThan(0);
	});

	it('`preventDefault` in the handler of the consumer stops the one of the part', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		await render(ConsumerHandlersTest, { part: 'Cell', handlers: { onclick } });
		await userEvent.click(cell());
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onclick).toHaveBeenCalledOnce();
		expect(selected()).toBe(0);
	});

	it('a child that prevented the event does not stop the part', () => {
		const event = new MouseEvent('mousedown', { cancelable: true });
		event.preventDefault();
		expect(consumerPrevents(undefined, event)).toBe(false);
		expect(consumerPrevents(() => event.preventDefault(), event)).toBe(false);
		const fresh = new MouseEvent('mousedown', { cancelable: true });
		expect(consumerPrevents(() => {}, fresh)).toBe(false);
		expect(consumerPrevents(() => fresh.preventDefault(), fresh)).toBe(true);
	});
});
