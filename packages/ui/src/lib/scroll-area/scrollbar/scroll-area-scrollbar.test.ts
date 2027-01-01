import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { byTestId, frames, measured, thumbOffset } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from '../root/scroll-area-test.svelte';

type Point = { x: number; y: number };

/** A pointer event on the scrollbar, at a distance from its top left corner. */
function pointer(type: string, at: Point, init: PointerEventInit = {}, axis = 'y') {
	const bar = byTestId(`bar-${axis}`);
	const rect = bar.getBoundingClientRect();
	const event = new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		pointerType: 'mouse',
		clientX: rect.left + at.x,
		clientY: rect.top + at.y,
		...init
	});
	bar.dispatchEvent(event);
	return event;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(async () => {
	await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
});

afterEach(() => vi.restoreAllMocks());

describe('ScrollArea.Scrollbar', () => {
	it('is hidden from assistive technology, and takes no focus', async () => {
		await render(ScrollAreaTest, { visibility: 'auto' });
		await measured();
		const viewport = byTestId('viewport');
		expect(byTestId('bar-y').getAttribute('aria-hidden')).toBe('true');
		viewport.focus();
		await userEvent.click(byTestId('bar-y'), { position: { x: 5, y: 95 } });
		expect(document.activeElement).toBe(viewport);
	});

	// Safari knows only the name with the prefix.
	it('selects no text under a long press on it', async () => {
		await render(ScrollAreaTest);
		await measured();
		expect(getComputedStyle(byTestId('bar-y')).webkitUserSelect).toBe('none');
	});

	it('moves by a page on a press of the track, and stops at the edge', async () => {
		await render(ScrollAreaTest, { visibility: 'auto' });
		await measured();
		const viewport = byTestId('viewport');
		await userEvent.click(byTestId('bar-y'), { position: { x: 5, y: 95 } });
		// A page is 87.5px, which each browser rounds in its own way.
		await expect.poll(() => Math.abs(viewport.scrollTop - 87.5)).toBeLessThan(1);

		viewport.scrollTop = 400;
		await frames();
		await userEvent.click(byTestId('bar-y'), { position: { x: 5, y: 2 } });
		await expect.poll(() => Math.abs(viewport.scrollTop - 312.5)).toBeLessThan(1);
	});

	it('repeats while the user holds the press, until the thumb is under the pointer', async () => {
		await render(ScrollAreaTest, { height: 1000 });
		await measured();
		const viewport = byTestId('viewport');
		pointer('pointerdown', { x: 5, y: 60 });
		await wait(1300);
		const top = viewport.scrollTop;
		// The thumb (24px of 100px) is under the pointer, thus the content stopped before the end.
		expect(thumbOffset()).toBeLessThanOrEqual(60);
		expect(thumbOffset() + byTestId('thumb-y').offsetHeight).toBeGreaterThanOrEqual(60);
		await wait(200);
		expect(viewport.scrollTop).toBe(top);

		// The press follows the pointer to a new place.
		pointer('pointermove', { x: 5, y: 95 });
		await wait(700);
		expect(viewport.scrollTop).toBeGreaterThan(top);
		pointer('pointerup', { x: 5, y: 95 });
		// The last smooth scroll can still be on its way.
		await wait(500);
		const end = viewport.scrollTop;
		await wait(200);
		expect(viewport.scrollTop).toBe(end);
	});

	it('stops at the release of a long press, like a native scrollbar', async () => {
		// Long enough that the repeats run ahead of a smooth scroll during the whole press.
		await render(ScrollAreaTest, { height: 100_000 });
		await measured();
		const viewport = byTestId('viewport');
		pointer('pointerdown', { x: 5, y: 95 });
		await wait(1500);
		const top = viewport.scrollTop;
		pointer('pointerup', { x: 5, y: 95 });
		await wait(1000);
		// No more than the page that was on its way, which is 87.5px.
		expect(viewport.scrollTop - top).toBeLessThanOrEqual(89);
		expect(viewport.scrollTop).toBeGreaterThanOrEqual(top);
		const end = viewport.scrollTop;
		await wait(200);
		expect(viewport.scrollTop).toBe(end);
	});

	it('ignores the moves and the release of another pointer', async () => {
		await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		const pen = { pointerId: 2, pointerType: 'pen' };
		pointer('pointerdown', { x: 5, y: 10 });
		pointer('pointermove', { x: 5, y: 48 }, pen);
		expect(viewport.scrollTop).toBe(0);
		for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
			pointer(type, { x: 5, y: 48 }, pen);
		}
		pointer('pointermove', { x: 5, y: 48 });
		expect(viewport.scrollTop).toBeCloseTo(200, 0);
		pointer('pointerup', { x: 5, y: 48 });
	});

	it('keeps the press of the first pointer at a press of a second one', async () => {
		await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		const finger = { pointerId: 2, pointerType: 'touch' };
		pointer('pointerdown', { x: 5, y: 10 });
		// On the track: a press there would move the content by a page.
		expect(pointer('pointerdown', { x: 5, y: 90 }, finger).defaultPrevented).toBe(true);
		pointer('pointermove', { x: 5, y: 90 }, finger);
		pointer('pointerup', { x: 5, y: 90 }, finger);
		await wait(300);
		expect(viewport.scrollTop).toBe(0);
		pointer('pointermove', { x: 5, y: 48 });
		expect(viewport.scrollTop).toBeCloseTo(200, 0);
		pointer('pointerup', { x: 5, y: 48 });
	});

	it('keeps the thumb under the pointer after a change of `dir` in a held press', async () => {
		await render(ScrollAreaTest, { orientation: 'horizontal', width: 400 });
		await measured();
		pointer('pointerdown', { x: 10, y: 5 }, {}, 'x');
		byTestId('root').parentElement!.dir = 'rtl';
		await expect.poll(() => thumbOffset('x')).toBe(100);
		// The same distance from the start edge, which is the right one now, plus 30px.
		pointer('pointermove', { x: 160, y: 5 }, {}, 'x');
		expect(byTestId('viewport').scrollLeft).toBeCloseTo(-60, 0);
		pointer('pointerup', { x: 160, y: 5 }, {}, 'x');
	});

	// Such a bar gets no release, and each finger is a new pointer.
	it('takes a new press after the bar of a held one left the page', async () => {
		const screen = await render(ScrollAreaTest);
		await measured();
		pointer('pointerdown', { x: 5, y: 10 }, { pointerId: 2, pointerType: 'touch' });
		await screen.rerender({ bars: false });
		await screen.rerender({ bars: true });
		await frames();
		pointer('pointerdown', { x: 5, y: 10 }, { pointerId: 3, pointerType: 'touch' });
		pointer('pointermove', { x: 5, y: 48 }, { pointerId: 3, pointerType: 'touch' });
		expect(byTestId('viewport').scrollTop).toBeCloseTo(200, 0);
		pointer('pointerup', { x: 5, y: 48 }, { pointerId: 3, pointerType: 'touch' });
	});

	// Such a bar gets no release.
	it('stops the repeats of a held press when its bar leaves the page', async () => {
		const screen = await render(ScrollAreaTest, { height: 100_000 });
		await measured();
		const scrollTo = vi.spyOn(byTestId('viewport'), 'scrollTo');
		pointer('pointerdown', { x: 5, y: 90 });
		await wait(500);
		await screen.rerender({ bars: false });
		const calls = scrollTo.mock.calls.length;
		await wait(300);
		expect(scrollTo.mock.calls.length).toBe(calls);
	});

	it('ends a drag when its bar leaves the page', async () => {
		const screen = await render(ScrollAreaTest, { visibility: 'always' });
		await measured();
		pointer('pointerdown', { x: 5, y: 10 });
		await expect.poll(() => byTestId('bar-y').getAttribute('data-dragging')).toBe('true');
		await screen.rerender({ bars: false });
		await screen.rerender({ bars: true });
		await frames();
		expect(byTestId('bar-y').hasAttribute('data-dragging')).toBe(false);
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
	});

	it('keeps a held press when its bar renders other content', async () => {
		const screen = await render(ScrollAreaTest, { height: 100_000 });
		await measured();
		const scrollTo = vi.spyOn(byTestId('viewport'), 'scrollTo');
		pointer('pointerdown', { x: 5, y: 90 });
		await screen.rerender({
			barContent: createRawSnippet(() => ({ render: () => '<span></span>' }))
		});
		expect(byTestId('bar-y').querySelector('span')).not.toBeNull();
		const calls = scrollTo.mock.calls.length;
		// Longer than the delay before the first repeat.
		await wait(600);
		expect(scrollTo.mock.calls.length).toBeGreaterThan(calls);
		pointer('pointerup', { x: 5, y: 90 });
	});

	// A release fires `pointerup`, and then `lostpointercapture`.
	it.each([
		['pointerup', 'lostpointercapture'],
		['lostpointercapture', 'pointerup']
	])('ends the paging once, at %s and then %s', async (first, second) => {
		await render(ScrollAreaTest, { height: 100_000 });
		await measured();
		// The content does not move, thus the repeats are ahead of it at the release.
		const scrollTo = vi.spyOn(byTestId('viewport'), 'scrollTo').mockImplementation(() => undefined);
		pointer('pointerdown', { x: 5, y: 95 });
		await wait(600);
		const calls = scrollTo.mock.calls.length;
		expect(calls).toBeGreaterThan(1);
		pointer(first, { x: 5, y: 95 });
		pointer(second, { x: 5, y: 95 });
		expect(scrollTo.mock.calls.length).toBe(calls + 1);
	});

	it('goes to the pointer with Shift, and the thumb then follows it', async () => {
		await render(ScrollAreaTest);
		await measured();
		const viewport = byTestId('viewport');
		pointer('pointerdown', { x: 5, y: 62 }, { shiftKey: true });
		// The thumb is 24px long: its middle is at 62px, 50px into the 76px that it can move.
		expect(viewport.scrollTop).toBeCloseTo((50 / 76) * 400, 0);
		expect(byTestId('bar-y').hasAttribute('data-dragging')).toBe(false);
		await frames();
		expect(byTestId('bar-y').getAttribute('data-dragging')).toBe('true');
		pointer('pointermove', { x: 5, y: 12 });
		expect(viewport.scrollTop).toBe(0);
		pointer('pointerup', { x: 5, y: 12 });
	});

	it('drags the thumb, and keeps the point that the user pressed', async () => {
		await render(ScrollAreaTest, { hideDelay: 30 });
		await measured();
		const viewport = byTestId('viewport');
		const down = pointer('pointerdown', { x: 5, y: 10 });
		expect(down.defaultPrevented).toBe(true);
		expect(viewport.scrollTop).toBe(0);
		pointer('pointermove', { x: 5, y: 48 });
		expect(viewport.scrollTop).toBeCloseTo(200, 0);
		await expect.poll(() => thumbOffset()).toBe(38);
		for (const part of ['root', 'bar-y', 'thumb-y']) {
			expect(byTestId(part).getAttribute('data-dragging')).toBe('true');
		}
		// The scrollbar stays while the user drags, also with the pointer out of the area.
		await wait(120);
		expect(byTestId('bar-y').getAttribute('data-visible')).toBe('true');
		pointer('pointermove', { x: 300, y: 900 });
		expect(viewport.scrollTop).toBe(400);
		pointer('pointerup', { x: 300, y: 900 });
		await expect.poll(() => byTestId('root').hasAttribute('data-dragging')).toBe(false);
		await expect.poll(() => byTestId('bar-y').hasAttribute('data-visible')).toBe(false);
		// The press ended: a move does nothing.
		pointer('pointermove', { x: 5, y: 10 });
		expect(viewport.scrollTop).toBe(400);
	});

	it('drags with a real pointer', async () => {
		await render(ScrollAreaTest, { visibility: 'auto' });
		await measured();
		const thumb = byTestId('thumb-y');
		await userEvent.dragAndDrop(thumb, byTestId('bar-y'), {
			sourcePosition: { x: 5, y: 5 },
			targetPosition: { x: 5, y: 98 }
		});
		expect(byTestId('viewport').scrollTop).toBe(400);
	});

	it('lets a finger scroll through the track, and keeps the thumb for the finger', async () => {
		await render(ScrollAreaTest, { visibility: 'always' });
		await measured();
		const bar = byTestId('bar-y');
		const rect = bar.getBoundingClientRect();
		// A point on the track, below the 24px thumb.
		const at = { x: rect.left + 5, y: rect.top + 80 };
		expect(document.elementFromPoint(at.x, at.y)).toBe(bar);

		byTestId('viewport').dispatchEvent(
			new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 2 })
		);
		await expect.poll(() => getComputedStyle(bar).pointerEvents).toBe('none');
		expect(document.elementFromPoint(at.x, at.y)).not.toBe(bar);
		expect(getComputedStyle(byTestId('thumb-y')).pointerEvents).toBe('auto');
		const thumb = byTestId('thumb-y').getBoundingClientRect();
		expect(document.elementFromPoint(thumb.left + 2, thumb.top + 10)).toBe(byTestId('thumb-y'));

		// The mouse takes the track back.
		byTestId('viewport').dispatchEvent(
			new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1 })
		);
		await expect.poll(() => getComputedStyle(bar).pointerEvents).toBe('auto');
		expect(document.elementFromPoint(at.x, at.y)).toBe(bar);
	});

	it('ignores another button, and a content that fits', async () => {
		const screen = await render(ScrollAreaTest, { visibility: 'always' });
		await measured();
		expect(pointer('pointerdown', { x: 5, y: 90 }, { button: 2 }).defaultPrevented).toBe(false);
		await screen.rerender({ height: 20 });
		await frames();
		expect(pointer('pointerdown', { x: 5, y: 90 }).defaultPrevented).toBe(false);
	});

	it('drags the horizontal thumb from the right in a right-to-left area', async () => {
		await render(ScrollAreaTest, { orientation: 'horizontal', width: 400, dir: 'rtl' });
		await measured();
		const viewport = byTestId('viewport');
		await expect.poll(() => thumbOffset('x')).toBe(100);
		pointer('pointerdown', { x: 150, y: 5 }, {}, 'x');
		pointer('pointermove', { x: 100, y: 5 }, {}, 'x');
		expect(viewport.scrollLeft).toBeCloseTo(-100, 0);
		pointer('pointerup', { x: 100, y: 5 }, {}, 'x');
		// A press at the left of the thumb goes to the end of the content.
		pointer('pointerdown', { x: 5, y: 5 }, {}, 'x');
		await expect.poll(() => Math.round(viewport.scrollLeft)).toBe(-200);
		pointer('pointerup', { x: 5, y: 5 }, {}, 'x');
	});

	it('scrolls the content with a wheel over the scrollbar, and lets the page scroll at an edge', async () => {
		await render(ScrollAreaTest, { visibility: 'auto' });
		await measured();
		const wheel = (init: WheelEventInit) => {
			const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
			byTestId('bar-y').dispatchEvent(event);
			return event.defaultPrevented;
		};
		expect(wheel({ deltaY: 50 })).toBe(true);
		expect(Math.abs(byTestId('viewport').scrollTop - 50)).toBeLessThan(1);
		expect(wheel({ deltaY: 3, deltaMode: 1 })).toBe(true);
		expect(Math.abs(byTestId('viewport').scrollTop - 98)).toBeLessThan(1);
		expect(wheel({ deltaY: 50, ctrlKey: true })).toBe(false);
		expect(wheel({ deltaY: -500 })).toBe(true);
		expect(wheel({ deltaY: -50 })).toBe(false);
	});

	it('shows data-hovered while the pointer is on it', async () => {
		await render(ScrollAreaTest, { visibility: 'auto' });
		await measured();
		await userEvent.hover(byTestId('bar-y'));
		expect(byTestId('bar-y').getAttribute('data-hovered')).toBe('true');
		expect(byTestId('thumb-y').getAttribute('data-hovered')).toBe('true');
		await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
		expect(byTestId('bar-y').hasAttribute('data-hovered')).toBe(false);
	});

	it('calls the handler of the consumer', async () => {
		const onpointerdown = vi.fn();
		await render(ScrollAreaTest, { barProps: { onpointerdown }, visibility: 'auto' });
		await measured();
		await userEvent.click(byTestId('bar-y'), { position: { x: 5, y: 5 } });
		expect(onpointerdown).toHaveBeenCalledTimes(1);
	});

	it('ends a press when the area goes', async () => {
		const screen = await render(ScrollAreaTest, { height: 5000 });
		await measured();
		const viewport = byTestId('viewport');
		const scrollTo = vi.spyOn(viewport, 'scrollTo');
		pointer('pointerdown', { x: 5, y: 90 });
		await screen.rerender({ mounted: false });
		const calls = scrollTo.mock.calls.length;
		await wait(600);
		expect(scrollTo.mock.calls.length).toBe(calls);
	});
});
