import { flushSync, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import type { GanttTask } from '../types.js';
import GanttTest from './gantt-test.svelte';

/**
 * A drag that ended with the pointer still down leaves a release to come. That release must not
 * press a task, or click a control of one.
 */

const tasks: GanttTask[] = [{ id: 1, title: 'Task 1', start: '2026-03-02', end: '2026-03-06' }];

type Point = { x: number; y: number };

const bar = () => document.querySelector<HTMLElement>('[data-task-id="1"]:not([data-preview])')!;
const inner = () => document.querySelector<HTMLElement>('[data-testid="inner-1"]')!;
const preview = () => document.querySelector('[data-gantt-bar][data-preview]');

function center(element: Element): Point {
	const rect = element.getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

const aside = ({ x, y }: Point, by: number): Point => ({ x: x + by, y });

function fire(target: EventTarget, type: string, point: Point, init: PointerEventInit = {}) {
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			clientX: point.x,
			clientY: point.y,
			pointerId: 1,
			pointerType: 'mouse',
			isPrimary: true,
			button: 0,
			buttons: type === 'pointerup' ? 0 : 1,
			...init
		})
	);
	flushSync();
}

/** A release at `point`, and the click that a browser sends after it, with a `detail` of 1. */
function release(target: Element, point: Point) {
	fire(window, 'pointerup', point);
	fire(target, 'click', point, { detail: 1 });
}

/** A whole press and release, in a later task as a real one. */
async function press(target: Element) {
	await wait(10);
	const point = center(target);
	fire(target, 'pointerdown', point);
	release(target, point);
	await tick();
}

/** Presses `target` and drags from it. */
function drag(target: Element) {
	const from = center(target);
	fire(target, 'pointerdown', from);
	fire(window, 'pointermove', aside(from, 10));
	fire(window, 'pointermove', aside(from, 80));
	return from;
}

async function show(props: Record<string, unknown> = {}) {
	const calls = { press: vi.fn(), change: vi.fn() };
	const view = await render(GanttTest, {
		props: { tasks, onTaskPress: calls.press, onTaskChange: calls.change, ...props }
	} as never);
	await expect.poll(() => bar()).toBeTruthy();
	// The chart scrolls to its tasks after it mounts.
	await wait(100);
	const component = view.component as unknown as { setTasks: (tasks: GanttTask[]) => void };
	return { view, component, calls };
}

const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
const blur = () => window.dispatchEvent(new FocusEvent('blur'));

afterEach(async () => {
	// The click of a release is swallowed until it comes, or until a new press.
	fire(window, 'pointerdown', { x: 0, y: 0 });
	await wait(10);
});

describe('Gantt, after a cancel with the pointer down', () => {
	const cancels = [
		['Escape', escape],
		['the loss of the window', blur]
	] as const;

	it.each(cancels)('does not press the task at the release, after %s', async (_, cancel) => {
		const { calls } = await show();
		const from = drag(bar());
		expect(preview()).not.toBeNull();
		cancel();
		flushSync();
		// The release can come much later, and its click in a later task.
		await wait(20);
		fire(window, 'pointerup', from);
		await wait(20);
		fire(bar(), 'click', from, { detail: 1 });
		expect(calls.press).not.toHaveBeenCalled();
		expect(calls.change).not.toHaveBeenCalled();

		await press(bar());
		expect(calls.press).toHaveBeenCalledOnce();
	});

	it.each(cancels)('does not click a control of the bar, after %s', async (_, cancel) => {
		await show({ custom: true });
		const clicked = vi.fn();
		inner().addEventListener('click', clicked);
		drag(bar());
		cancel();
		flushSync();
		release(inner(), center(inner()));
		expect(clicked).not.toHaveBeenCalled();

		await press(inner());
		expect(clicked).toHaveBeenCalledOnce();
	});

	const takeAway: [string, (s: Awaited<ReturnType<typeof show>>) => unknown][] = [
		['the root got readonly', (s) => s.view.rerender({ readonly: true } as never)],
		['the task got disabled', (s) => s.component.setTasks([{ ...tasks[0], disabled: true }])]
	];

	it.each(takeAway)('drops nothing, and presses nothing, after %s', async (_, change) => {
		const shown = await show();
		const from = drag(bar());
		expect(preview()).not.toBeNull();
		await change(shown);
		await expect.poll(preview).toBeNull();
		release(bar(), aside(from, 80));
		await tick();
		expect(shown.calls.change).not.toHaveBeenCalled();
		expect(shown.calls.press).not.toHaveBeenCalled();
	});
});

/** The browser makes the clicks here, thus this is Chromium only. */
describe.skipIf(server.browser !== 'chromium')('Gantt, with a real finger', () => {
	/** Longer than the delay of the drag, shorter than the long press of the browser. */
	const HOLD = 320;

	it.each([0, 8])(
		'does not press the task after Escape (the finger moved %dpx)',
		async (distance) => {
			const { calls } = await show();
			const finger = createFinger();
			await finger.down(bar());
			await wait(HOLD);
			if (distance) await finger.move(distance, 0, 2);
			await expect.poll(() => bar().dataset.dragging).toBe('true');
			escape();
			await finger.up();
			await wait(150);
			expect(calls.press).not.toHaveBeenCalled();

			// The next tap presses it.
			await finger.down(bar());
			await finger.up();
			await expect.poll(() => calls.press.mock.calls.length).toBe(1);
		}
	);

	it('presses the task after a hold without a move', async () => {
		const { calls } = await show();
		const finger = createFinger();
		await finger.down(bar());
		await wait(HOLD);
		await finger.up();
		await expect.poll(() => calls.press.mock.calls.length).toBe(1);
	});
});
