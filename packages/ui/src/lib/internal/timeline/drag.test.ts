import { afterEach, describe, expect, it, vi } from 'vitest';
import { startKeyboardDrag } from './keyboard-drag.js';
import { PendingChanges } from './pending-changes.svelte.js';
import { createTouchMove } from '../../test-utils/touch.js';
import { edgeSpeed, holdTouch, startPointerDrag, type PointerDragOptions } from './pointer-drag.js';
import { suspendSnap } from './scroll-snap.js';

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
	return new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		clientX: x,
		clientY: y,
		pointerId: 1,
		pointerType: 'mouse',
		buttons: 1,
		...init
	});
}

function start(init: PointerEventInit = {}) {
	const source = document.body.appendChild(document.createElement('div'));
	const calls = { onStart: vi.fn(), onMove: vi.fn(), onDrop: vi.fn(), onCancel: vi.fn() };
	const stop = startPointerDrag({ event: pointer('pointerdown', 0, 0, init), source, ...calls });
	return { source, stop, ...calls };
}

/** A click as a release makes it: its `detail` is 1. A click of a script has 0, and passes. */
const releaseClick = (on: Element) =>
	on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

afterEach(() => {
	// A new press ends the wait for the click of a release.
	window.dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true }));
	document.body.replaceChildren();
});

describe('startPointerDrag', () => {
	it('starts after a few pixels, and drops', () => {
		const { onStart, onMove, onDrop } = start();
		window.dispatchEvent(pointer('pointermove', 3, 0));
		expect(onStart).not.toHaveBeenCalled();
		window.dispatchEvent(pointer('pointermove', 20, 0));
		expect(onStart).toHaveBeenCalledWith({ x: 0, y: 0 });
		expect(onMove).toHaveBeenLastCalledWith({ x: 20, y: 0 });
		window.dispatchEvent(pointer('pointerup', 25, 0, { buttons: 0 }));
		expect(onDrop.mock.calls[0][0]).toEqual({ x: 25, y: 0 });
		window.dispatchEvent(pointer('pointermove', 40, 0));
		expect(onMove).toHaveBeenCalledTimes(1);
	});

	it('is a press without a move', () => {
		const { onDrop, onCancel } = start();
		window.dispatchEvent(pointer('pointerup', 1, 0, { buttons: 0 }));
		expect(onDrop).not.toHaveBeenCalled();
		expect(onCancel).toHaveBeenCalledWith(false);
	});

	it('takes the click after a drag, and only that one', () => {
		const { source } = start();
		const onClick = vi.fn();
		source.addEventListener('click', onClick);
		window.dispatchEvent(pointer('pointermove', 20, 0));
		window.dispatchEvent(pointer('pointerup', 20, 0, { buttons: 0 }));
		releaseClick(source);
		expect(onClick).not.toHaveBeenCalled();
		releaseClick(source);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('is a press for a finger that waits, lifts without a move, and keeps its click', async () => {
		const { source, onStart, onDrop, onCancel } = start({ pointerType: 'touch' });
		const onClick = vi.fn();
		source.addEventListener('click', onClick);
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(onStart).toHaveBeenCalledOnce();
		window.dispatchEvent(pointer('pointerup', 2, 1, { pointerType: 'touch', buttons: 0 }));
		expect(onDrop).not.toHaveBeenCalled();
		expect(onCancel).toHaveBeenCalledWith(true);
		releaseClick(source);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('drops a finger that waits and then moves', async () => {
		const { onDrop, onCancel } = start({ pointerType: 'touch' });
		await new Promise((resolve) => setTimeout(resolve, 300));
		window.dispatchEvent(pointer('pointermove', 30, 0, { pointerType: 'touch' }));
		window.dispatchEvent(pointer('pointerup', 30, 0, { pointerType: 'touch', buttons: 0 }));
		expect(onDrop).toHaveBeenCalledOnce();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('does not follow a different finger', () => {
		const { onStart } = start();
		window.dispatchEvent(pointer('pointermove', 50, 0, { pointerId: 2 }));
		expect(onStart).not.toHaveBeenCalled();
	});

	it('does nothing with the rest of the press after Escape, click included', () => {
		const { source, onMove, onDrop, onCancel } = start();
		const onClick = vi.fn();
		source.addEventListener('click', onClick);
		window.dispatchEvent(pointer('pointermove', 20, 0));
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		expect(onCancel).toHaveBeenCalledExactlyOnceWith(true);
		window.dispatchEvent(pointer('pointermove', 40, 0));
		window.dispatchEvent(pointer('pointerup', 40, 0, { buttons: 0 }));
		releaseClick(source);
		expect(onClick).not.toHaveBeenCalled();
		expect(onMove).toHaveBeenCalledTimes(1);
		expect(onDrop).not.toHaveBeenCalled();
		releaseClick(source);
		expect(onClick).toHaveBeenCalledOnce();
		expect(onCancel).toHaveBeenCalledOnce();
	});

	it('does not take the click of a new press when the release after Escape is lost', () => {
		const { source } = start();
		const onClick = vi.fn();
		source.addEventListener('click', onClick);
		window.dispatchEvent(pointer('pointermove', 20, 0));
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		window.dispatchEvent(pointer('pointerdown', 0, 0));
		window.dispatchEvent(pointer('pointerup', 0, 0, { buttons: 0 }));
		releaseClick(source);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('takes the click of the release after a stop from the caller, however late', async () => {
		const { source, stop } = start();
		const onClick = vi.fn();
		source.addEventListener('click', onClick);
		window.dispatchEvent(pointer('pointermove', 20, 0));
		stop();
		await new Promise((resolve) => setTimeout(resolve, 20));
		window.dispatchEvent(pointer('pointerup', 20, 0, { buttons: 0 }));
		await new Promise((resolve) => setTimeout(resolve, 20));
		releaseClick(source);
		expect(onClick).not.toHaveBeenCalled();
	});

	it('cancels when the button went up out of sight', () => {
		const { onCancel } = start();
		window.dispatchEvent(pointer('pointermove', 20, 0));
		window.dispatchEvent(pointer('pointermove', 30, 0, { buttons: 0 }));
		expect(onCancel).toHaveBeenCalledWith(true);
	});
});

describe('startPointerDrag at an edge', () => {
	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	// The zone of the left edge is the first 40 pixels of the box.
	function near(from: number, scrollLimits?: () => { min: number; max: number }) {
		const box = document.body.appendChild(document.createElement('div'));
		box.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:100px;overflow:auto';
		box.appendChild(document.createElement('div')).style.cssText = 'width:3000px;height:10px';
		box.scrollLeft = 1000;
		const source = box.appendChild(document.createElement('div'));
		startPointerDrag({
			event: pointer('pointerdown', from, 50),
			source,
			scroller: () => box,
			scrollLimits,
			onMove: vi.fn(),
			onDrop: vi.fn()
		});
		return box;
	}

	const go = (x: number) => window.dispatchEvent(pointer('pointermove', x, 50));

	it('scrolls when the pointer goes to the edge, and keeps on while it stays', async () => {
		const box = near(200);
		go(30);
		go(20);
		await expect.poll(() => box.scrollLeft).toBeLessThan(1000);
		const first = box.scrollLeft;
		await expect.poll(() => box.scrollLeft).toBeLessThan(first);
	});

	it('does not scroll for a press in the zone, until the pointer goes toward the edge', async () => {
		const box = near(20);
		go(18);
		await wait(100);
		expect(box.scrollLeft).toBe(1000);
		go(10);
		await wait(100);
		expect(box.scrollLeft).toBeLessThan(1000);
	});

	it('does not scroll for a pointer that goes away from the edge', async () => {
		const box = near(20);
		go(25);
		go(30);
		await wait(100);
		expect(box.scrollLeft).toBe(1000);
	});

	it('stops at the limit, also when the pointer stays', async () => {
		const box = near(200, () => ({ min: 900, max: 2000 }));
		go(30);
		go(5);
		await expect.poll(() => box.scrollLeft).toBeLessThan(901);
		await wait(300);
		expect(box.scrollLeft).toBeGreaterThan(899);
		expect(box.scrollLeft).toBeLessThan(901);
	});

	it('starts again when the pointer leaves the zone and comes back', async () => {
		const box = near(200);
		go(30);
		go(20);
		await wait(50);
		// Back to the last pixel before the zone, and slowly in again.
		go(41);
		const at = box.scrollLeft;
		go(39);
		await wait(100);
		expect(box.scrollLeft).toBe(at);
		go(30);
		await wait(100);
		expect(box.scrollLeft).toBeLessThan(at);
	});
});

describe('startPointerDrag: the speed of the scroll at an edge', () => {
	afterEach(() => vi.restoreAllMocks());

	/** The frames of the page, run by hand: each one at the time that the test gives. */
	function frameClock() {
		let queue: FrameRequestCallback[] = [];
		vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => queue.push(frame));
		vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => (queue = []));
		return (time: number) => {
			const due = queue;
			queue = [];
			for (const frame of due) frame(time);
		};
	}

	/**
	 * A drag whose pointer went to the zone of the left edge. It stays `rest` pixels from that edge:
	 * 0 is the full speed, 13 pixels for each frame of 60 Hz, and 38 is the slowest, 1 pixel.
	 */
	function held(rest: number) {
		const run = frameClock();
		const box = document.body.appendChild(document.createElement('div'));
		box.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:100px;overflow:auto';
		box.appendChild(document.createElement('div')).style.cssText = 'width:4000px;height:10px';
		box.scrollLeft = 2000;
		const stop = startPointerDrag({
			event: pointer('pointerdown', 200, 50),
			source: box.appendChild(document.createElement('div')),
			scroller: () => box,
			onMove: vi.fn(),
			onDrop: vi.fn()
		});
		for (const x of [35, 30, rest]) window.dispatchEvent(pointer('pointermove', x, 50));
		return { box, run, stop };
	}

	/** The pixels of one second of frames. */
	function second(rest: number, hz: number) {
		const { box, run, stop } = held(rest);
		for (let frame = 0; frame < hz; frame++) run(1000 + (frame * 1000) / hz);
		stop();
		return 2000 - box.scrollLeft;
	}

	it.each([60, 90, 120])('goes as far in a second at %i Hz as at 60 Hz', (hz) => {
		expect(second(0, hz)).toBeGreaterThan(60 * 13 - 16);
		expect(second(0, hz)).toBeLessThan(60 * 13 + 16);
	});

	it.each([60, 90, 120])('keeps a slow speed at %i Hz', (hz) => {
		// Less than a pixel is due in some frames: they do not stop the scroll, and they do not add one.
		const pixels = second(38, hz);
		expect(pixels).toBeGreaterThan(57);
		expect(pixels).toBeLessThan(63);
	});

	it('does not jump after a page that stalled', () => {
		const { box, run, stop } = held(0);
		run(1000);
		const before = box.scrollLeft;
		run(6000);
		// Three frames of 60 Hz at the most. A browser can round the scroll to the pixels of the screen.
		expect(before - box.scrollLeft).toBeGreaterThan(0);
		expect(before - box.scrollLeft).toBeLessThan(3 * 13 + 2);
		stop();
	});
});

describe('startPointerDrag: the scroll along the axes of a drag', () => {
	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	/** A press in the middle of a box that can scroll in all directions. */
	function inBox(options: Partial<PointerDragOptions> = {}, init: PointerEventInit = {}) {
		const box = document.body.appendChild(document.createElement('div'));
		box.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:200px;overflow:auto';
		const source = box.appendChild(document.createElement('div'));
		source.style.cssText = 'width:2000px;height:2000px';
		box.scrollLeft = box.scrollTop = 500;
		startPointerDrag({
			event: pointer('pointerdown', 100, 100, init),
			source,
			scroller: () => box,
			onMove: vi.fn(),
			onDrop: vi.fn(),
			...options
		});
		const go = (x: number, y: number) => window.dispatchEvent(pointer('pointermove', x, y, init));
		return { box, source, go };
	}

	it.each([
		['x', { x: true, y: false }],
		['y', { x: false, y: true }]
	])('goes only along the axis of the drag (%s)', async (_, axes) => {
		const { box, go } = inBox({ axes: () => axes });
		go(170, 170);
		go(198, 198);
		await wait(100);
		// Firefox rounds a scroll to device pixels.
		expect(box.scrollLeft > 501).toBe(axes.x);
		expect(box.scrollTop > 501).toBe(axes.y);
		expect(Math.min(box.scrollLeft, box.scrollTop)).toBeCloseTo(500, 0);
	});

	// One step over the edge: the pointer then rests, and nothing else says where it goes.
	it.each([
		['below', 100, 230, 0, 1],
		['above', 100, -30, 0, -1],
		['to the right of', 230, 100, 1, 0],
		['to the left of', -30, 100, -1, 0]
	])('scrolls when the pointer jumps %s the box and rests there', async (_, x, y, toX, toY) => {
		const { box, go } = inBox();
		go(x, y);
		await wait(100);
		expect(Math.sign(Math.round(box.scrollLeft) - 500)).toBe(toX);
		expect(Math.sign(Math.round(box.scrollTop) - 500)).toBe(toY);
	});

	it.each([
		['x', () => [window.innerWidth - 1, 100]],
		['y', () => [100, window.innerHeight - 1]]
	])('scrolls when the pointer jumps to the last pixel of the window (%s)', async (axis, end) => {
		const { box, source, go } = inBox();
		box.style.width = '100vw';
		box.style.height = '100vh';
		source.style.cssText = 'width:4000px;height:4000px';
		const [x, y] = end();
		go(x, y);
		await wait(100);
		expect((axis === 'x' ? box.scrollLeft : box.scrollTop) > 501).toBe(true);
	});

	it('does not scroll an axis that is off for a pointer that jumps over its edge', async () => {
		const { box, go } = inBox({ axes: () => ({ x: false, y: true }) });
		go(230, 230);
		await wait(100);
		expect(box.scrollTop).toBeGreaterThan(501);
		expect(box.scrollLeft).toBeCloseTo(500, 0);
	});

	it('scrolls for a pointer that comes from a header and then goes back toward it', async () => {
		const { box, go } = inBox({ insets: () => ({ top: 50, left: 0, right: 0 }) });
		go(100, 20);
		go(100, 60);
		await wait(100);
		expect(box.scrollTop).toBeCloseTo(500, 0);
		go(100, 54);
		await wait(100);
		expect(box.scrollTop).toBeLessThan(499);
	});

	it('cancels the move of the pressed element from the start of the drag, and not before', async () => {
		const { source } = inBox({}, { pointerType: 'touch' });
		const cancels = () => {
			const move = createTouchMove();
			source.dispatchEvent(move);
			return move.defaultPrevented;
		};
		expect(cancels()).toBe(false);
		await wait(300);
		expect(cancels()).toBe(true);
	});
});

// The browser looks for the listener where the finger is at its first move, and that can be far
// from the element that the finger pressed.
describe('holdTouch', () => {
	const touch = { pointerType: 'touch' };
	/** Whether the page cancels a move of a finger that reaches this element. */
	const cancels = (node: Element) => {
		const move = createTouchMove();
		node.dispatchEvent(move);
		return move.defaultPrevented;
	};

	it('cancels a move anywhere in the box during a drag, and at no other time', async () => {
		const box = document.body.appendChild(document.createElement('div'));
		const source = box.appendChild(document.createElement('div'));
		const other = box.appendChild(document.createElement('div'));
		const release = holdTouch(box);
		const stop = startPointerDrag({
			event: pointer('pointerdown', 0, 0, touch),
			source,
			scroller: () => box,
			onMove: vi.fn(),
			onDrop: vi.fn()
		});
		// The press can still be a swipe.
		expect(cancels(other)).toBe(false);
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(cancels(other)).toBe(true);
		stop();
		expect(cancels(other)).toBe(false);
		release();
	});

	it('listens with a listener that can cancel, and takes it away', () => {
		const box = document.body.appendChild(document.createElement('div'));
		const add = vi.spyOn(box, 'addEventListener');
		const remove = vi.spyOn(box, 'removeEventListener');
		holdTouch(box)();
		expect(add).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: false });
		expect(remove).toHaveBeenCalledWith('touchmove', add.mock.calls[0][1]);
	});
});

/** A box of 200px with ten rows of 100px, that rests at the start of a row. */
function snapBox(style = 'scroll-snap-type: y mandatory') {
	const box = document.body.appendChild(document.createElement('div'));
	box.style.cssText = `position:fixed;top:0;left:0;width:200px;height:200px;overflow:auto;${style}`;
	for (let row = 0; row < 10; row++) {
		const child = box.appendChild(document.createElement('div'));
		child.style.cssText = 'height:100px;scroll-snap-align:start';
	}
	return box;
}

describe('a drag in a box with scroll snap', () => {
	it('scrolls up and down, and rests on a row after the drop', async () => {
		const box = snapBox();
		const source = box.firstElementChild as HTMLElement;
		const calls = { onMove: vi.fn(), onDrop: vi.fn() };
		startPointerDrag({
			event: pointer('pointerdown', 100, 50),
			source,
			scroller: () => box,
			...calls
		});
		// Two moves toward the edge, as a real pointer makes many.
		window.dispatchEvent(pointer('pointermove', 100, 180));
		window.dispatchEvent(pointer('pointermove', 100, 198));
		await expect.poll(() => box.scrollTop, { timeout: 8000 }).toBe(800);
		window.dispatchEvent(pointer('pointermove', 100, 20));
		window.dispatchEvent(pointer('pointermove', 100, 2));
		await expect.poll(() => box.scrollTop, { timeout: 8000 }).toBeLessThan(750);
		window.dispatchEvent(pointer('pointerup', 100, 100, { buttons: 0 }));
		await expect.poll(() => box.style.scrollSnapType).toBe('y mandatory');
		// The end of a glide, and Firefox rounds a scroll to device pixels.
		await expect
			.poll(() => Math.abs(box.scrollTop - Math.round(box.scrollTop / 100) * 100))
			.toBeLessThan(1);
	});

	it('does not touch a box without a snap', () => {
		const box = snapBox('');
		expect(suspendSnap(box)).toBeUndefined();
		expect(box.style.scrollSnapType).toBe('');
	});

	it('keeps your own value for a drag that starts during the glide of the one before', async () => {
		const box = snapBox();
		const first = suspendSnap(box)!;
		box.scrollTop = 130;
		first();
		const second = suspendSnap(box)!;
		expect(box.style.scrollSnapType).toBe('none');
		second();
		await expect.poll(() => box.style.scrollSnapType).toBe('y mandatory');
		// Nothing of the first drag turns it off again.
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(box.style.scrollSnapType).toBe('y mandatory');
		// The end of a glide, and Firefox rounds a scroll to device pixels.
		await expect
			.poll(() => Math.abs(box.scrollTop - Math.round(box.scrollTop / 100) * 100))
			.toBeLessThan(1);
	});

	it('stays off when your code writes a new style during the drag, and keeps that style', async () => {
		const box = snapBox();
		const release = suspendSnap(box)!;
		box.setAttribute(
			'style',
			'width:200px;height:200px;overflow:auto;scroll-snap-type:x mandatory'
		);
		await expect.poll(() => box.style.scrollSnapType).toBe('none');
		release();
		expect(box.style.scrollSnapType).toBe('x mandatory');
	});

	it('leaves a value that your code writes during the drag', () => {
		const box = snapBox();
		const release = suspendSnap(box)!;
		box.style.scrollSnapType = 'x mandatory';
		release();
		expect(box.style.scrollSnapType).toBe('x mandatory');
	});
});

describe('edgeSpeed', () => {
	it('is faster nearer to the edge, and zero in the middle', () => {
		expect(edgeSpeed(200, 0, 400)).toBe(0);
		expect(edgeSpeed(1, 0, 400)).toBeLessThan(edgeSpeed(30, 0, 400));
		expect(edgeSpeed(399, 0, 400)).toBeGreaterThan(edgeSpeed(370, 0, 400));
	});

	it('has narrow zones and a slow scroll in a small box, as the dates of a phone', () => {
		// The names take the rest of a phone: the two zones leave most of the box to aim in.
		expect(edgeSpeed(30, 0, 172)).toBe(0);
		expect(edgeSpeed(142, 0, 172)).toBe(0);
		expect(edgeSpeed(-50, 0, 172)).toBeGreaterThanOrEqual(-6);
		expect(edgeSpeed(500, 0, 172)).toBeLessThanOrEqual(6);
		expect(edgeSpeed(500, 0, 448)).toBe(14);
		expect(edgeSpeed(421, 0, 448)).toBeGreaterThan(0);
	});

	it('does not scroll from a header that stays in place', () => {
		expect(edgeSpeed(-10, 0, 400, true)).toBe(0);
		expect(edgeSpeed(-10, 0, 400)).toBeLessThan(0);
	});
});

describe('startKeyboardDrag', () => {
	it('gives the keys, and stops', () => {
		const calls = { onKey: vi.fn(), onDrop: vi.fn(), onCancel: vi.fn() };
		const stop = startKeyboardDrag({ view: window, ...calls });
		const key = (name: string, init: KeyboardEventInit = {}) => {
			const event = new KeyboardEvent('keydown', { key: name, cancelable: true, ...init });
			window.dispatchEvent(event);
			return event.defaultPrevented;
		};
		expect(key('ArrowUp', { shiftKey: true })).toBe(true);
		expect(calls.onKey).toHaveBeenCalledWith('ArrowUp', true);
		expect(key('r', { ctrlKey: true })).toBe(false);
		key('Enter');
		expect(calls.onDrop).toHaveBeenCalledOnce();
		key('Escape');
		expect(calls.onCancel).toHaveBeenLastCalledWith(true);
		expect(key('Tab')).toBe(false);
		expect(calls.onCancel).toHaveBeenLastCalledWith(false);
		stop();
		expect(key('ArrowUp')).toBe(false);
	});
});

describe('PendingChanges', () => {
	it('answers at once without a promise', () => {
		const pending = new PendingChanges<string>();
		expect(pending.settle(1, 'a', undefined)).toBe(true);
		expect(pending.settle(1, 'a', true)).toBe(true);
		expect(pending.settle(1, 'a', false)).toBe(false);
		expect(pending.entries.size).toBe(0);
	});

	it('holds the change while the promise waits', async () => {
		const pending = new PendingChanges<string>();
		const result = pending.settle(1, 'a', Promise.reject(new Error('no')));
		expect(pending.entries.get(1)).toBe('a');
		expect(await result).toBe(false);
		expect(pending.has(1)).toBe(false);
	});

	it('waits for an object with only a then method', async () => {
		const pending = new PendingChanges<string>();
		const query = { then: (done: (value: boolean) => void) => done(false) };
		expect(await pending.settle(1, 'a', query as PromiseLike<boolean>)).toBe(false);
	});

	it('keeps a newer change of the same bar', async () => {
		const pending = new PendingChanges<string>();
		const older = pending.settle(1, 'a', Promise.resolve());
		void pending.settle(1, 'b', new Promise(() => {}));
		expect(await older).toBe(true);
		expect(pending.entries.get(1)).toBe('b');
	});
});
