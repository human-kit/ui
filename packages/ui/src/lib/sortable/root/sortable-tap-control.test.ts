import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import { byTestId, center, firePointer, order } from '../../test-utils/sortable.js';
import { createTouchMove } from '../../test-utils/touch.js';
import SortableTest from './sortable-test.svelte';

/**
 * A slow tap is longer than `touchDelay`. On a control of an item it is still a tap: the control
 * gets its click, and the item lifts only when the finger moves.
 */

let clicks: string[] = [];
let vibrate: ReturnType<typeof vi.fn>;

function record(event: Event) {
	clicks.push(
		(event.target as Element).closest('[data-testid]')?.getAttribute('data-testid') ?? ''
	);
	// A link of the fixture must not move the test page.
	event.preventDefault();
}

beforeEach(() => {
	clicks = [];
	vibrate = vi.fn(() => true);
	Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
	document.addEventListener('click', record, true);
});
afterEach(async () => {
	document.removeEventListener('click', record, true);
	delete (navigator as { vibrate?: unknown }).vibrate;
	// The click of a release is swallowed until it comes, or until a new press.
	window.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true }));
	await wait(20);
});

const dragging = () => byTestId('item-a').hasAttribute('data-dragging');

async function show(props: Record<string, unknown> = {}) {
	const calls = { start: vi.fn(), end: vi.fn() };
	await render(SortableTest, {
		haptics: true,
		withButton: true,
		withLink: true,
		onDragStart: calls.start,
		onDragEnd: calls.end,
		...props
	});
	return calls;
}

/** The browser makes the taps and the clicks here, thus this is Chromium only. */
describe.skipIf(server.browser !== 'chromium')('Sortable, a real finger on a control', () => {
	// The default `touchDelay` is 250 ms. Chrome on Android sends no click after a long press of
	// 500 ms. The test browser has no such limit.
	const cases = [100, 300, 450].flatMap((hold) => [
		[hold, 0],
		[hold, 6]
	]);

	it.each(cases)('clicks a button held %dms (a tremble of %dpx)', async (hold, tremble) => {
		const calls = await show();
		const finger = createFinger();
		const button = byTestId('button-a');
		await finger.down(button);
		// The tremble is at the end of the hold: after the delay, when the hold is longer.
		await wait(hold - (tremble ? 60 : 20));
		if (tremble) await finger.move(0, tremble, 2);
		expect(dragging()).toBe(false);
		await finger.up();
		await expect.poll(() => clicks).toEqual(['button-a']);
		expect(calls.start).not.toHaveBeenCalled();
		expect(vibrate).not.toHaveBeenCalled();

		// Nothing stays behind: the next tap clicks too.
		await finger.down(button);
		await finger.up();
		await expect.poll(() => clicks).toEqual(['button-a', 'button-a']);
	});

	it('clicks a link held longer than the delay', async () => {
		const calls = await show();
		const finger = createFinger();
		await finger.down(byTestId('link-a'));
		await wait(300);
		await finger.up();
		await expect.poll(() => clicks).toEqual(['link-a']);
		expect(calls.start).not.toHaveBeenCalled();
	});

	it('drags the item from a button, when the finger moves after the delay', async () => {
		const calls = await show();
		const finger = createFinger();
		await finger.down(byTestId('button-a'));
		await wait(300);
		await finger.move(0, 90);
		expect(dragging()).toBe(true);
		await finger.up();
		await expect.poll(() => order().first).not.toEqual(['a', 'b', 'c', 'd']);
		await wait(60);
		expect(clicks).toEqual([]);
		expect(calls.start).toHaveBeenCalledOnce();
		expect(vibrate).toHaveBeenCalledOnce();
	});

	it('does not press an item that the finger holds and lifts without a move', async () => {
		const calls = await show({ withButton: false, withLink: false });
		const finger = createFinger();
		await finger.down(byTestId('item-a'));
		await wait(300);
		expect(dragging()).toBe(true);
		await finger.up();
		await wait(60);
		expect(dragging()).toBe(false);
		expect(clicks).toEqual([]);
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
		expect(calls.end.mock.lastCall![0]).toMatchObject({ outcome: 'drop', to: null });
	});
});

describe('Sortable, a finger on a control of an item', () => {
	const touch = { pointerType: 'touch', pointerId: 7 };
	const settings = { touchDelay: 60 };

	const click = (target: Element) =>
		target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

	const touchMove = (target: Element) => {
		const event = createTouchMove();
		target.dispatchEvent(event);
		return event.defaultPrevented;
	};

	async function release(target: Element) {
		firePointer(target, 'pointerup', center(target), touch);
		click(target);
		await tick();
	}

	async function press(part: string) {
		const target = byTestId(part);
		firePointer(target, 'pointerdown', center(target), touch);
		expect(touchMove(target)).toBe(false);
		await wait(90);
		await tick();
		return target;
	}

	it.each(['button-a', 'link-a'])('does not lift the item for a slow tap on %s', async (part) => {
		const calls = await show(settings);
		const target = await press(part);
		// A tremble of the finger is not a move.
		const at = center(target);
		firePointer(target, 'pointermove', { x: at.x, y: at.y + 8 }, touch);
		await tick();
		expect(dragging()).toBe(false);
		await release(target);
		expect(clicks).toEqual([part]);
		expect(calls.start).not.toHaveBeenCalled();
		expect(vibrate).not.toHaveBeenCalled();
	});

	it('lifts the item at the first move after the delay, and clicks nothing', async () => {
		const calls = await show(settings);
		const target = await press('button-a');
		// The page must not scroll from here on.
		expect(touchMove(target)).toBe(true);
		const at = center(target);
		firePointer(target, 'pointermove', { x: at.x, y: at.y + 20 }, touch);
		await tick();
		expect(dragging()).toBe(true);
		expect(vibrate).toHaveBeenCalledOnce();
		await release(target);
		expect(clicks).toEqual([]);
		expect(calls.start).toHaveBeenCalledOnce();
	});

	it('takes a move before the delay as a swipe', async () => {
		const calls = await show(settings);
		const target = byTestId('button-a');
		const at = center(target);
		firePointer(target, 'pointerdown', at, touch);
		firePointer(target, 'pointermove', { x: at.x, y: at.y + 20 }, touch);
		await wait(90);
		expect(touchMove(target)).toBe(false);
		firePointer(target, 'pointermove', { x: at.x, y: at.y + 60 }, touch);
		await tick();
		expect(dragging()).toBe(false);
		expect(calls.start).not.toHaveBeenCalled();
		firePointer(target, 'pointercancel', at, touch);
	});

	it('still lifts an item from its handle at the delay, with `delayTouch`', async () => {
		// The header of a Kanban column is such a handle.
		const { default: KanbanTest } = await import('../../kanban/root/kanban-test.svelte');
		await render(KanbanTest, { touchDelay: 60 });
		const header = byTestId('header-todo');
		firePointer(header, 'pointerdown', center(header), touch);
		await wait(90);
		await tick();
		expect(byTestId('column-todo').hasAttribute('data-dragging')).toBe(true);
		await release(header);
		expect(byTestId('column-todo').hasAttribute('data-dragging')).toBe(false);
	});
});
