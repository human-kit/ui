import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, firePointer, startDrag } from '../../test-utils/sortable.js';
import SortableTest from './sortable-test.svelte';

const FRAME_60_HZ = 1000 / 60;
// A scaled page rounds a scroll to the pixels of the screen: the total can be that far off.
const PIXEL = 2;

afterEach(() => vi.restoreAllMocks());

/** Takes the frames of the browser over. It gives a function that runs one, `ms` after the last. */
function takeFrames() {
	const queue = new Map<number, FrameRequestCallback>();
	let id = 0;
	let now = 1000;
	vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
		queue.set(++id, callback);
		return id;
	});
	vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
		queue.delete(handle);
	});
	return (ms: number) => {
		now += ms;
		const due = [...queue.values()];
		queue.clear();
		for (const callback of due) callback(now);
	};
}

/**
 * Holds a drag `from` pixels from the end of a long list in a scroller, and runs the first frame
 * of the scroll.
 */
async function hold(from = 6) {
	const frame = takeFrames();
	await render(SortableTest, {
		scrollHeight: 300,
		withSecond: false,
		first: Array.from({ length: 80 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }))
	});
	const scroller = byTestId('scroller');
	const rect = scroller.getBoundingClientRect();
	const source = byTestId('item-i1');
	const point = { x: rect.left + rect.width / 2, y: rect.bottom - from };
	await startDrag(source, point);
	await tick();
	frame(FRAME_60_HZ);

	/** How far the scroller goes in `count` frames of `ms`. */
	const run = (count: number, ms: number) => {
		const before = scroller.scrollTop;
		for (let i = 0; i < count; i++) frame(ms);
		return scroller.scrollTop - before;
	};
	const release = () => firePointer(source, 'pointerup', point);
	return { run, release };
}

describe('Sortable autoscroll speed', () => {
	// A frame of 60 Hz moves 14px, 6px from an edge.
	it.each([60, 90, 120, 144])('goes 840px in a second on a screen of %d Hz', async (hz) => {
		const { run, release } = await hold();
		const moved = run(hz, 1000 / hz);
		expect(Math.abs(moved - 840)).toBeLessThanOrEqual(PIXEL);
		release();
	});

	// 45px from the end is 1px for each frame of 60 Hz: less than a pixel for a frame of 120 Hz.
	it('keeps the slowest speed on a screen of 120 Hz', async () => {
		const { run, release } = await hold(45);
		const moved = run(120, 1000 / 120);
		expect(Math.abs(moved - 60)).toBeLessThanOrEqual(PIXEL);
		release();
	});

	it('goes no farther than three frames after a long frame', async () => {
		const { run, release } = await hold();
		expect(Math.abs(run(1, 1000) - 42)).toBeLessThanOrEqual(PIXEL);
		expect(run(1, FRAME_60_HZ)).toBeLessThanOrEqual(14 + PIXEL);
		release();
	});
});
