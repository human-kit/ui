import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import PopoverPairTest from './popover-pair-test.svelte';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const panels = () =>
	Array.from(document.querySelectorAll('[role=dialog]'), (it) => it.getAttribute('aria-label'));

/** A finger: the mouse events and the click come in one task, after the finger lifts. */
function tap(name: string) {
	const element = button(name).element();
	const { x, y } = element.getBoundingClientRect();
	const at = { bubbles: true, cancelable: true, clientX: x + 4, clientY: y + 4, detail: 1 };
	for (const type of ['pointerdown', 'pointerup']) {
		element.dispatchEvent(new PointerEvent(type, { ...at, pointerType: 'touch', pointerId: 5 }));
	}
	for (const type of ['mousedown', 'mouseup']) element.dispatchEvent(new MouseEvent(type, at));
	element.dispatchEvent(new PointerEvent('click', at));
}

// Safari focuses no pressed button: the return of the focus to the first trigger closed what the
// press had just opened.
describe('a press on another trigger, with a non-modal popover open', () => {
	describe.each(['Second', 'Edit'])('%s', (name) => {
		it.each(['tap', 'click'])('opens its panel, which stays open (%s)', async (how) => {
			await render(PopoverPairTest);
			await userEvent.click(button('First'));
			await expect.poll(panels).toEqual(['First panel']);
			if (how === 'tap') tap(name);
			else await userEvent.click(button(name));
			await expect.poll(panels).toEqual([`${name} panel`]);
			await new Promise((resolve) => setTimeout(resolve, 150));
			expect(panels()).toEqual([`${name} panel`]);
			if (how === 'tap') return;

			await userEvent.keyboard('{Escape}');
			await expect.poll(panels).toEqual([]);
			const focused = () => document.activeElement?.textContent;
			await expect.poll(focused).toMatch(name === 'Second' ? /First|Second/ : /Edit/);
		});
	});
});
