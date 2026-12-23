import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { floating } from './floating.js';

/**
 * Safari on iOS with the keyboard open. The keyboard shrinks the visual viewport and scrolls it, with
 * events on `visualViewport` and none on the window. The rects that the page reads are in the
 * coordinates of what the user sees, while `position: fixed` takes the coordinates of the layout
 * viewport, so a panel has to add the offset of the visual viewport. The test makes the engine of the
 * test run see that browser: it moves the rect of the anchor with the offset, as Safari does.
 */
function fakeViewport(values: { offsetTop: number; height: number }) {
	const viewport = new EventTarget() as EventTarget & Record<string, number>;
	Object.assign(viewport, {
		offsetLeft: 0,
		pageLeft: 0,
		width: window.innerWidth,
		scale: 1,
		...values,
		pageTop: values.offsetTop
	});
	return viewport;
}

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 30)));

describe('floating follows the visual viewport, as Safari on iOS', () => {
	beforeAll(() => {
		// The watch of the viewport is for a phone.
		vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(5);
		// The action asks one time, before its first position, whether the engine is WebKit.
		const supports = CSS.supports.bind(CSS);
		vi.spyOn(CSS, 'supports').mockImplementation(((property: string, value?: string) =>
			property === '-webkit-backdrop-filter'
				? true
				: value === undefined
					? supports(property)
					: supports(property, value)) as typeof CSS.supports);
	});

	afterAll(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		document.body.innerHTML = '';
	});

	/** The field is `fieldTop` px down the layout viewport; the panel does not fit on either side. */
	async function open(fieldTop: number, panelHeight: number) {
		const height = window.innerHeight;
		const viewport = fakeViewport({ offsetTop: 0, height });
		vi.stubGlobal('visualViewport', viewport);

		const anchor = document.createElement('input');
		anchor.style.cssText = `position:fixed;left:40px;top:${fieldTop}px;width:240px;height:24px;margin:0;padding:0;border:0;`;
		const read = anchor.getBoundingClientRect.bind(anchor);
		anchor.getBoundingClientRect = () => {
			const rect = read();
			const shift = viewport.offsetTop;
			return new DOMRect(rect.x, rect.y - shift, rect.width, rect.height);
		};
		const panel = document.createElement('div');
		panel.style.cssText = `position:fixed;width:200px;height:${panelHeight}px;`;
		document.body.append(anchor, panel);
		const action = floating(panel, { anchor, placement: 'bottom-start' });
		await frame();

		return {
			panel,
			viewport,
			close() {
				action?.destroy?.();
				anchor.remove();
				panel.remove();
			},
			/** The values change and the events are late: Safari tells the page when it draws the next frame. */
			async silent(offsetTop: number, visibleHeight: number) {
				Object.assign(viewport, { offsetTop, pageTop: offsetTop, height: visibleHeight });
			},
			/** The keyboard comes up and the page moves the visual viewport so that the field is in view. */
			async keyboard(offsetTop: number, visibleHeight: number) {
				Object.assign(viewport, { offsetTop, pageTop: offsetTop, height: visibleHeight });
				viewport.dispatchEvent(new Event('resize'));
				viewport.dispatchEvent(new Event('scroll'));
				await frame();
			}
		};
	}

	it('keeps a panel that is taller than the room inside the visible part when the keyboard comes up', async () => {
		const height = window.innerHeight;
		const fieldTop = height - 120;
		const screen = await open(fieldTop, 300);

		const offsetTop = fieldTop - 160;
		await screen.keyboard(offsetTop, 330);

		// The position is in the coordinates of the layout viewport, as `position: fixed` takes it.
		const top = parseFloat(screen.panel.style.top);
		const room = parseFloat(getComputedStyle(screen.panel).maxHeight) || screen.panel.offsetHeight;
		expect(top).toBeGreaterThanOrEqual(offsetTop - 1);
		expect(top + Math.min(screen.panel.offsetHeight, room)).toBeLessThanOrEqual(
			offsetTop + 330 + 1
		);
		screen.close();
	});

	it('moves a panel that fits to the side with room when the keyboard comes up', async () => {
		const height = window.innerHeight;
		const fieldTop = height - 200;
		const screen = await open(fieldTop, 120);
		const before = parseFloat(screen.panel.style.top);

		// The visible part ends 60 px under the field: the panel must go above it.
		await screen.keyboard(fieldTop - 250, 334);

		const top = parseFloat(screen.panel.style.top);
		expect(top).toBeLessThan(fieldTop);
		expect(top).not.toBe(before);
		expect(top).toBeGreaterThanOrEqual(fieldTop - 250 - 1);
		screen.close();
	});
	it('follows the height and the offset of the visual viewport that change before any event', async () => {
		const height = window.innerHeight;
		const fieldTop = height - 120;
		const screen = await open(fieldTop, 300);
		const stale = parseFloat(screen.panel.style.top);

		// As on the phone: the keyboard changes the numbers, and the events come with a later frame, which
		// the keyboard delays by a quarter of a second or more (the first events came 370 ms late).
		const offsetTop = fieldTop - 160;
		await screen.silent(offsetTop, 330);
		await new Promise((resolve) => setTimeout(resolve, 200));

		const top = parseFloat(screen.panel.style.top);
		const room = parseFloat(getComputedStyle(screen.panel).maxHeight) || screen.panel.offsetHeight;
		expect(top).not.toBe(stale);
		expect(top).toBeGreaterThanOrEqual(offsetTop - 1);
		expect(top + Math.min(screen.panel.offsetHeight, room)).toBeLessThanOrEqual(
			offsetTop + 330 + 1
		);

		// The events that come late find the panel where it is.
		screen.viewport.dispatchEvent(new Event('resize'));
		screen.viewport.dispatchEvent(new Event('scroll'));
		await frame();
		expect(parseFloat(screen.panel.style.top)).toBe(top);
		screen.close();
	});

	it('follows the offset that moves after the event of the height', async () => {
		const height = window.innerHeight;
		const fieldTop = height - 120;
		const screen = await open(fieldTop, 300);

		screen.viewport.height = 330;
		screen.viewport.dispatchEvent(new Event('resize'));
		await frame();
		const stale = parseFloat(screen.panel.style.top);
		const offsetTop = fieldTop - 160;
		await screen.silent(offsetTop, 330);
		await new Promise((resolve) => setTimeout(resolve, 200));

		const top = parseFloat(screen.panel.style.top);
		expect(top).not.toBe(stale);
		expect(top).toBeGreaterThanOrEqual(offsetTop - 1);
		screen.close();
	});

	/** The calls of the timer that reads the viewport: the function that it calls is named `poll`. */
	const polls = (spy: { mock: { calls: unknown[][] } }) =>
		spy.mock.calls.filter(([callback]) => (callback as () => void).name === 'poll').length;
	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	it('reads the viewport with a timer only for a while after the panel opens or the focus moves, and only on a phone', async () => {
		const timers = vi.spyOn(globalThis, 'setTimeout');
		const screen = await open(window.innerHeight - 200, 120);
		expect(polls(timers)).toBeGreaterThan(0);

		// Nothing moves: the timer stops by itself, after about two seconds and a half.
		let settled = -1;
		await vi.waitFor(
			async () => {
				const before = polls(timers);
				await wait(300);
				settled = polls(timers);
				expect(settled).toBe(before);
			},
			{ timeout: 8000, interval: 0 }
		);

		// The focus moves, and the timer runs again for a while.
		document.dispatchEvent(new Event('focusin'));
		await wait(150);
		expect(polls(timers)).toBeGreaterThan(settled);
		screen.close();

		// A closed panel leaves no timer.
		await wait(100);
		const closed = polls(timers);
		await wait(300);
		expect(polls(timers)).toBe(closed);

		// A desktop has no timer.
		vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(0);
		timers.mockClear();
		const desktop = await open(window.innerHeight - 200, 120);
		document.dispatchEvent(new Event('focusin'));
		await wait(200);
		expect(polls(timers)).toBe(0);
		desktop.close();
		timers.mockRestore();
	});
});
