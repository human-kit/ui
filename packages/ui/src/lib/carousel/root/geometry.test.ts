import { describe, expect, it } from 'vitest';
import { Track, unitTrack, type TrackOptions } from './geometry.js';
import { FREE_RATE, movement, SNAP_RATE } from './spring.js';

function track(sizes: number[], options: Partial<TrackOptions> = {}) {
	return new Track({
		sizes: Float64Array.from(sizes),
		gap: 0,
		view: 300,
		paddingStart: 0,
		paddingEnd: 0,
		scrollPaddingStart: 0,
		scrollPaddingEnd: 0,
		align: 'start',
		loop: false,
		moveBy: 'slide',
		...options
	});
}

const equal = (count: number, size: number) => Array.from({ length: count }, () => size);

describe('the stops of a track', () => {
	it('is every slide, when each one fills the viewport', () => {
		expect(track(equal(4, 300)).stops).toEqual([0, 1, 2, 3]);
	});

	it('leaves out the last slides, which share the end of the content', () => {
		const three = track(equal(10, 100));
		expect(three.stops).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
		expect(three.position(9)).toBe(700);
		expect(three.stopOf(9)).toBe(7);
	});

	it('tells how far a position is between two stops', () => {
		const pages = track(equal(5, 100), { moveBy: 2, view: 200 });
		expect([0, 50, 200, 250, 300].map((at) => pages.progress(at))).toEqual([0, 0.25, 1, 1.5, 2]);
		// A loop starts again at 0, and a fraction has no error of a floating point number.
		const loop = track(equal(4, 300), { loop: true });
		expect([-75, 135.3, 1200, 1335.3].map((at) => loop.progress(at))).toEqual([
			3.75, 0.451, 0, 0.451
		]);
		expect(track([100]).progress(0)).toBe(0);
	});

	it('is one stop for fewer slides than the viewport shows', () => {
		expect(track([100, 100]).stops).toEqual([0]);
		expect(track([100, 100]).max).toBe(0);
		expect(track([]).stops).toEqual([]);
	});

	it('is the first slide of each page, for slides of different sizes too', () => {
		expect(track(equal(10, 100), { moveBy: 'page' }).stops).toEqual([0, 3, 6, 9]);
		expect(track([200, 150, 100, 50, 300, 300], { moveBy: 'page' }).stops).toEqual([0, 1, 4, 5]);
	});

	it('is each second slide, for a number', () => {
		expect(track(equal(7, 300), { moveBy: 2 }).stops).toEqual([0, 2, 4, 6]);
		expect(track(equal(3, 300), { moveBy: 0 }).stops).toEqual([0, 1, 2]);
	});

	it('is every slide in a loop: no slide shares a position', () => {
		expect(track(equal(6, 100), { loop: true }).stops).toEqual([0, 1, 2, 3, 4, 5]);
	});
});

describe('the stops that hold a swipe', () => {
	const holds = (sizes: number[], options?: Partial<TrackOptions>) => {
		const made = track(sizes, options);
		return made.stops.map((stop) => made.holds(stop));
	};

	it('is each one when its slides fill more than half of the viewport', () => {
		// The last stop is the end: it needs no mark.
		expect(holds(equal(3, 300))).toEqual([true, true, false]);
		// 1.5 slides in view, and a page of three slides.
		expect(holds(equal(4, 200), { gap: 10 })).toEqual([true, true, true, false]);
		expect(holds(equal(9, 100), { moveBy: 'page' })).toEqual([true, true, false]);
		expect(new Set(holds(equal(6, 200), { loop: true }))).toEqual(new Set([true]));
	});

	it('is none when two of them fit', () => {
		expect(new Set(holds(equal(9, 100)))).toEqual(new Set([false]));
		expect(new Set(holds(equal(6, 150), { loop: true }))).toEqual(new Set([false]));
		expect(new Set(holds(equal(6, 145), { gap: 10, loop: true }))).toEqual(new Set([false]));
		expect(new Set(holds(equal(12, 80), { loop: true }))).toEqual(new Set([false]));
	});

	it('ends a swipe at the first one on its way, in the two directions', () => {
		const large = track(equal(6, 300));
		expect([large.reach(100, 4), large.reach(1100, 0), large.reach(100, 0)]).toEqual([1, 3, 0]);
		expect(track(equal(20, 100)).reach(50, 9)).toBe(9);
		// A large slide between small ones.
		expect(track([80, 80, 80, 250, 80, 80, 80, 80, 80, 80]).reach(20, 5)).toBe(3);
		expect(track(equal(4, 300), { loop: true }).reach(1000, 9)).toBe(4);
	});
});

describe('the positions of a track', () => {
	it('aligns the start, the center and the end, inside the scroll padding', () => {
		const options = { gap: 10, scrollPaddingStart: 20, scrollPaddingEnd: 40 };
		expect(track(equal(9, 100), options).position(3)).toBe(330 - 20);
		expect(track(equal(9, 100), { ...options, align: 'center' }).position(3)).toBe(330 - 90);
		expect(track(equal(9, 100), { ...options, align: 'end' }).position(3)).toBe(330 - 160);
	});

	it('counts the padding of the viewport', () => {
		const padded = track(equal(4, 200), {
			paddingStart: 50,
			paddingEnd: 50,
			scrollPaddingStart: 50,
			scrollPaddingEnd: 50,
			align: 'center'
		});
		expect(padded.stops).toEqual([0, 1, 2, 3]);
		expect(padded.position(0)).toBe(0);
		expect(padded.position(3)).toBe(600);
		expect(padded.max).toBe(600);
	});

	it('shows only the slides that are in the viewport, not the ones behind a gap', () => {
		const gaps = track(equal(5, 300), { gap: 20 });
		expect(gaps.visible(0)).toEqual([0, 0]);
		expect(gaps.visible(305)).toEqual([1, 1]);
		expect(gaps.visible(160)).toEqual([0, 1]);
	});

	it('leaves out a slide that shows less than a margin', () => {
		const slides = track(equal(4, 300));
		expect(slides.visible(1.5)).toEqual([0, 1]);
		expect(slides.visible(1.5, 2)).toEqual([0, 0]);
		expect(slides.visible(3, 2)).toEqual([0, 1]);
		expect(slides.visible(298.5, 2)).toEqual([1, 1]);
	});

	it('finds the closest stop, and the one after a position between two stops', () => {
		const slides = track(equal(4, 300));
		expect(slides.nearestStop(140)).toBe(0);
		expect(slides.nearestStop(160)).toBe(1);
		expect(slides.stopFrom(140, 1)).toBe(1);
		expect(slides.stopFrom(140, -1)).toBe(0);
		expect(slides.stopFrom(900, 1)).toBeNull();
		expect(slides.stopFrom(0, -1)).toBeNull();
	});
});

describe('a loop', () => {
	const loop = track([300, 200, 300], { loop: true, gap: 10 });

	it('gives each turn its own slots', () => {
		expect(loop.total).toBe(830);
		expect(loop.start(3)).toBe(830);
		expect(loop.start(-1)).toBe(-310);
		expect(loop.slotAt(-1)).toBe(-1);
		expect(loop.slotAt(830 * 5 + 311)).toBe(16);
		expect(loop.visible(-150)).toEqual([-1, 0]);
	});

	it('steps over the two ends, and takes the short way to a slide', () => {
		expect(loop.step(2, 1)).toBe(3);
		expect(loop.step(0, -1)).toBe(-1);
		expect(loop.nearestSlot(2, 0)).toBe(-1);
		expect(loop.nearestSlot(1, 830 * 4)).toBe(13);
	});

	it('needs slides that fill the viewport while one of them is out of it', () => {
		expect(track([300, 300], { loop: true }).loops).toBe(true);
		expect(track([300], { loop: true }).loops).toBe(false);
		expect(track([240, 240], { loop: true }).loops).toBe(false);
		expect(track(equal(4, 100), { loop: true }).loops).toBe(true);
		expect(track(equal(3, 100), { loop: true }).loops).toBe(false);
	});
});

describe('the track before a measure', () => {
	it('has the stops of slides of one size', () => {
		const options = { align: 'start', loop: false, moveBy: 'page' } as const;
		expect(unitTrack(10, 3, options).stops).toEqual([0, 3, 6, 9]);
		expect(unitTrack(4, 2.5, { ...options, moveBy: 'slide' }).position(3) / 1000).toBe(1.5);
	});
});

describe('a movement', () => {
	const end = (from: number, to: number, velocity: number, rate: number) =>
		movement(from, to, velocity, rate)(6000).position;

	it('ends at its target from each side, with each velocity', () => {
		for (const velocity of [0, 3, -3]) {
			expect(end(0, 300, velocity, SNAP_RATE)).toBeCloseTo(300, 3);
			expect(end(300, 0, velocity, SNAP_RATE)).toBeCloseTo(0, 3);
		}
	});

	it('starts from the velocity it gets, and does not go past the target', () => {
		const flick = movement(0, 300, 3, SNAP_RATE);
		expect(flick(0)).toEqual({ position: 0, velocity: 3 });
		const fast = movement(0, 100, 50, SNAP_RATE);
		for (let time = 0; time < 1500; time += 16) {
			expect(fast(time).position).toBeLessThanOrEqual(100.001);
		}
	});

	it('goes on in the old direction first, when the target is on the other side', () => {
		const turn = movement(100, 0, 1, SNAP_RATE);
		expect(turn(16).position).toBeGreaterThan(100);
	});

	it('slows down without a change of speed at the start, when it is free', () => {
		const free = movement(0, 1 / FREE_RATE, 1, FREE_RATE);
		expect(free(0).velocity).toBeCloseTo(1, 6);
		expect(free(325).position).toBeCloseTo((1 - Math.exp(-1)) / FREE_RATE, 3);
	});
});
