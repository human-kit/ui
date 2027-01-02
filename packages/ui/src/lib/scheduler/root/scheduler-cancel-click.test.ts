import { flushSync, tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import type { SchedulerEvent } from '../types.js';
import SchedulerTest from './scheduler-test.svelte';

/**
 * A drag that ended with the pointer still down leaves a release to come. That release must not
 * open an event, create one, or click a control of one.
 */

const meeting = {
	id: 1,
	title: 'Meeting',
	start: '2026-03-09T09:00:00Z',
	end: '2026-03-09T11:00:00Z'
};

type Point = { x: number; y: number };

const EVENT = '[data-scheduler-event]:not([data-preview])';
const eventOf = () => document.querySelector<HTMLElement>(`${EVENT}[data-event-id="1"]`)!;
const column = () =>
	document.querySelector<HTMLElement>('[data-scheduler-column][data-date="2026-03-10"]')!;
const inner = () => document.querySelector<HTMLElement>('[data-testid="inner-1"]')!;
const preview = () => document.querySelector('[data-scheduler-event][data-preview]');
const selection = () => document.querySelector('[data-scheduler-selection]');

function center(element: Element): Point {
	const rect = element.getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

const below = ({ x, y }: Point, by: number): Point => ({ x, y: y + by });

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

/** A click as a release makes it: its `detail` is 1. */
const click = (target: Element) => fire(target, 'click', center(target), { detail: 1 });

/** A release at `point`, and the click that a browser sends after it. */
function release(target: Element, point: Point, init: PointerEventInit = {}) {
	fire(window, 'pointerup', point, init);
	fire(target, 'click', point, { ...init, detail: 1 });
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
	fire(window, 'pointermove', below(from, 10));
	fire(window, 'pointermove', below(from, 60));
	return from;
}

async function show(props: Record<string, unknown> = {}) {
	const calls = { press: vi.fn(), create: vi.fn(), change: vi.fn() };
	const view = await render(SchedulerTest, {
		props: {
			firstDayOfWeek: 'mon',
			events: [meeting],
			grid: { style: 'height:600px' },
			onEventPress: calls.press,
			onCreate: calls.create,
			onEventChange: calls.change,
			...props
		}
	} as never);
	await expect.poll(() => eventOf()).toBeTruthy();
	// The grid scrolls to its first hour after it mounts.
	await wait(100);
	eventOf().scrollIntoView({ block: 'center' });
	await wait(50);
	const component = view.component as unknown as {
		setEvents: (events: SchedulerEvent[]) => void;
	};
	return { view, component, calls };
}

const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
const blur = () => window.dispatchEvent(new FocusEvent('blur'));

afterEach(async () => {
	// The click of a release is swallowed until it comes, or until a new press.
	fire(window, 'pointerdown', { x: 0, y: 0 });
	await wait(10);
});

describe('Scheduler, after a cancel with the pointer down', () => {
	const cancels = [
		['Escape', escape],
		['the loss of the window', blur]
	] as const;

	it.each(cancels)('does not open the event at the release, after %s', async (_, cancel) => {
		const { calls } = await show();
		const from = drag(eventOf());
		cancel();
		flushSync();
		// The release can come much later, and its click in a later task.
		await wait(20);
		fire(window, 'pointerup', from);
		await wait(20);
		click(eventOf());
		expect(calls.press).not.toHaveBeenCalled();
		expect(calls.change).not.toHaveBeenCalled();

		await press(eventOf());
		expect(calls.press).toHaveBeenCalledOnce();
	});

	it.each(cancels)('creates no event at the release, after %s', async (_, cancel) => {
		const { calls } = await show();
		const from = { x: center(column()).x, y: center(eventOf()).y };
		fire(column(), 'pointerdown', from);
		fire(window, 'pointermove', below(from, 10));
		fire(window, 'pointermove', below(from, 60));
		expect(selection()).not.toBeNull();
		cancel();
		flushSync();
		release(column(), below(from, 60));
		await tick();
		expect(calls.create).not.toHaveBeenCalled();

		await wait(10);
		fire(column(), 'pointerdown', from);
		release(column(), from);
		await tick();
		expect(calls.create).toHaveBeenCalledOnce();
	});

	it.each(cancels)('does not click a control of the event, after %s', async (_, cancel) => {
		await show({ custom: true });
		const clicked = vi.fn();
		inner().addEventListener('click', clicked);
		drag(eventOf());
		cancel();
		flushSync();
		release(inner(), center(inner()));
		expect(clicked).not.toHaveBeenCalled();

		await press(inner());
		expect(clicked).toHaveBeenCalledOnce();
	});

	const takeAway: [string, (s: Awaited<ReturnType<typeof show>>) => unknown][] = [
		['the root got readonly', (s) => s.view.rerender({ readonly: true } as never)],
		[
			'the event got disabled',
			(s) => s.component.setEvents([{ ...meeting, disabled: true }] as SchedulerEvent[])
		]
	];

	it.each(takeAway)('drops nothing, and clicks nothing, after %s', async (_, change) => {
		const shown = await show();
		const from = drag(eventOf());
		expect(preview()).not.toBeNull();
		await change(shown);
		await expect.poll(preview).toBeNull();
		release(eventOf(), below(from, 60));
		await tick();
		expect(shown.calls.change).not.toHaveBeenCalled();
		expect(shown.calls.press).not.toHaveBeenCalled();
	});

	it('creates nothing when the root got readonly during a selection', async () => {
		const shown = await show();
		const from = { x: center(column()).x, y: center(eventOf()).y };
		fire(column(), 'pointerdown', from);
		fire(window, 'pointermove', below(from, 10));
		fire(window, 'pointermove', below(from, 60));
		await shown.view.rerender({ readonly: true } as never);
		await expect.poll(selection).toBeNull();
		release(column(), below(from, 60));
		await tick();
		expect(shown.calls.create).not.toHaveBeenCalled();
	});
});

/** The browser makes the clicks here, thus this is Chromium only. */
describe.skipIf(server.browser !== 'chromium')('Scheduler, with a real finger', () => {
	/** Longer than the delay of the drag, shorter than the long press of the browser. */
	const HOLD = 320;

	it.each([0, 8])(
		'does not open the event after Escape (the finger moved %dpx)',
		async (distance) => {
			const { calls } = await show();
			const finger = createFinger();
			await finger.down(eventOf());
			await wait(HOLD);
			if (distance) await finger.move(0, distance, 2);
			await expect.poll(preview).not.toBeNull();
			escape();
			await finger.up();
			await wait(150);
			expect(calls.press).not.toHaveBeenCalled();

			// The next tap opens it.
			await finger.down(eventOf());
			await finger.up();
			await expect.poll(() => calls.press.mock.calls.length).toBe(1);
		}
	);

	it('opens the event after a hold without a move: that is a press', async () => {
		const { calls } = await show();
		const finger = createFinger();
		await finger.down(eventOf());
		await wait(HOLD);
		await finger.up();
		await expect.poll(() => calls.press.mock.calls.length).toBe(1);
	});
});
