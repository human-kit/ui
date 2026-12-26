/**
 * The positions of the slides on the scroll axis. No DOM and no state of Svelte: the numbers come
 * from the caller, thus each rule can be tested alone.
 *
 * A slide has an index, `0` to `count - 1`. In a loop the slides repeat without an end, and each
 * repetition is a different slot: slot `count + 2` is slide 2, one turn later. Without a loop,
 * the slot of a slide is its index.
 */

export type CarouselAlign = 'start' | 'center' | 'end';
export type CarouselMoveBy = 'slide' | 'page' | number;

export type TrackOptions = {
	/** The size of each slide on the scroll axis. */
	sizes: Float64Array;
	gap: number;
	/** The size of the viewport on the scroll axis, with its padding. */
	view: number;
	paddingStart: number;
	paddingEnd: number;
	scrollPaddingStart: number;
	scrollPaddingEnd: number;
	align: CarouselAlign;
	loop: boolean;
	moveBy: CarouselMoveBy;
};

/** Two positions closer than this are the same one: the browser rounds a scroll offset. */
export const EPSILON = 1;

const ALIGN_FACTOR = { start: 0, center: 0.5, end: 1 };

export const alignFactor = (align: CarouselAlign) => ALIGN_FACTOR[align];

/** The remainder that is never negative. */
export const modulo = (value: number, count: number) => ((value % count) + count) % count;

export class Track {
	readonly count: number;
	/** The start of each slide, from the start of the first one. */
	readonly starts: Float64Array;
	/** The length of one turn: every slide, each with the gap after it. */
	readonly total: number;
	/** The slides do repeat: the loop is on, and there are enough slides to fill the viewport. */
	readonly loops: boolean;
	/** The last scroll position, without a loop. */
	readonly max: number;
	/**
	 * The indexes that the carousel stops at, in ascending order. Slides that share a position
	 * (the last ones, when the content ends) are one stop, and so are the slides of a page.
	 */
	readonly stops: number[];

	constructor(readonly options: TrackOptions) {
		const { sizes, gap, view, loop } = options;
		const count = (this.count = sizes.length);
		const starts = (this.starts = new Float64Array(count + 1));
		let largest = 0;
		for (let index = 0; index < count; index++) {
			starts[index + 1] = starts[index] + sizes[index] + gap;
			if (sizes[index] > largest) largest = sizes[index];
		}
		this.total = starts[count];
		// A slide is only at one place at a time. The slide that goes out on one side can come in on
		// the other side only when the other slides fill the viewport by themselves.
		this.loops = loop && count > 1 && this.total - largest >= view - EPSILON;
		const content = this.total - (count ? gap : 0);
		this.max = Math.max(0, options.paddingStart + content + options.paddingEnd - view);
		this.stops = this.#findStops();
	}

	/** The start of a slot, from the start of slot 0. */
	start(slot: number): number {
		const { count, total, starts } = this;
		if (slot >= 0 && slot <= count) return starts[slot];
		const index = modulo(slot, count);
		return ((slot - index) / count) * total + starts[index];
	}

	size(slot: number): number {
		return this.options.sizes[modulo(slot, this.count)] ?? 0;
	}

	/** The scroll position that aligns the slot, also outside the range of the content. */
	aligned(slot: number): number {
		const { view, align, paddingStart, scrollPaddingStart, scrollPaddingEnd } = this.options;
		const free = view - scrollPaddingStart - scrollPaddingEnd - this.size(slot);
		return paddingStart + this.start(slot) - scrollPaddingStart - free * alignFactor(align);
	}

	/** The scroll position where the slot comes to rest. */
	position(slot: number): number {
		return this.clamp(this.aligned(this.stopOf(slot)));
	}

	clamp(position: number): number {
		return this.loops ? position : Math.min(this.max, Math.max(0, position));
	}

	/** The slot under an offset of the content. In a gap, the slot before it. */
	slotAt(offset: number): number {
		const { count, total, starts } = this;
		if (!count || total <= 0) return 0;
		const turn = this.loops ? Math.floor(offset / total) : 0;
		const target = offset - turn * total;
		let low = 0;
		let high = count - 1;
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (starts[middle] <= target) low = middle;
			else high = middle - 1;
		}
		return turn * count + low;
	}

	/**
	 * The first and the last slot that the viewport shows at a scroll position. A slide that shows no
	 * more than `margin` pixels does not count.
	 */
	visible(position: number, margin = EPSILON): [first: number, last: number] {
		const offset = position - this.options.paddingStart;
		let first = this.slotAt(offset + margin);
		// Only the gap after it is in the viewport.
		if (this.start(first) + this.size(first) <= offset + margin) first += 1;
		const last = this.slotAt(offset + this.options.view - margin);
		return [this.loops ? first : Math.min(first, this.count - 1), Math.max(first, last)];
	}

	/** The stop that holds the slot: a page stops at its first slide. */
	stopOf(slot: number): number {
		const index = modulo(slot, this.count);
		return slot - index + (this.stops[this.stopIndex(index)] ?? 0);
	}

	/** The position of a slide in the list of stops. */
	stopIndex(index: number): number {
		const { stops } = this;
		let low = 0;
		let high = stops.length - 1;
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (stops[middle] <= index) low = middle;
			else high = middle - 1;
		}
		return low;
	}

	/**
	 * A scroll position in stops, with a fraction between two of them. In a loop, it goes from the
	 * last stop to the number of stops, and starts again at `0` there.
	 */
	progress(position: number): number {
		const stop = this.nearestStop(position);
		const away = position - this.position(stop);
		const direction = away < 0 ? -1 : 1;
		const next = this.step(stop, direction);
		const length = next === null ? 0 : Math.abs(this.position(next) - this.position(stop));
		const at = this.stopIndex(modulo(stop, this.count)) + (length ? away / length : 0);
		return modulo(Math.round(at * 1e3), this.stops.length * 1e3) / 1e3;
	}

	/** The stop closest to a scroll position. */
	nearestStop(position: number): number {
		const { view, align, paddingStart, scrollPaddingStart, scrollPaddingEnd } = this.options;
		// The slot under the line of the alignment, then the stops around it.
		const line =
			scrollPaddingStart + (view - scrollPaddingStart - scrollPaddingEnd) * alignFactor(align);
		const around = this.stopOf(this.slotAt(position - paddingStart + line));
		let best = around;
		let distance = Infinity;
		for (const slot of [this.step(around, -1), around, this.step(around, 1)]) {
			if (slot === null) continue;
			const away = Math.abs(this.position(slot) - position);
			if (away < distance - 0.01) {
				best = slot;
				distance = away;
			}
		}
		return best;
	}

	/** The stop after or before a stop, or `null` where the slides end. */
	step(stop: number, direction: 1 | -1): number | null {
		const { stops, count } = this;
		const index = modulo(stop, count);
		const next = this.stopIndex(index) + direction;
		if (next >= 0 && next < stops.length) return stop - index + stops[next];
		if (!this.loops) return null;
		return stop - index + direction * count + stops[modulo(next, stops.length)];
	}

	/** The first stop after a scroll position, or the last one before it, or `null` at an edge. */
	stopFrom(position: number, direction: 1 | -1): number | null {
		let stop: number | null = this.nearestStop(position);
		while (stop !== null && (this.position(stop) - position) * direction <= EPSILON) {
			stop = this.step(stop, direction);
		}
		return stop;
	}

	/**
	 * Whether a swipe must not go past a stop: its slides fill more than half of the viewport. With
	 * one slide in view, or a page, a swipe moves by one. A row of small slides moves freely.
	 */
	holds(stop: number): boolean {
		const { gap, view, scrollPaddingStart, scrollPaddingEnd } = this.options;
		const next = this.step(stop, 1);
		// The slides end there, thus nothing goes past it.
		if (next === null) return false;
		const length = this.start(next) - gap - this.start(stop);
		return length * 2 > view - scrollPaddingStart - scrollPaddingEnd + 2 * EPSILON;
	}

	/** The end of a swipe that starts at a position: a stop, or the first one that holds before it. */
	reach(position: number, stop: number): number {
		const direction = this.position(stop) < position ? -1 : 1;
		let next = this.stopFrom(position, direction);
		while (next !== null && (stop - next) * direction > 0) {
			if (this.holds(next)) return next;
			next = this.step(next, direction);
		}
		return stop;
	}

	/** The slot of a slide that is closest to a scroll position. */
	nearestSlot(index: number, position: number): number {
		if (!this.loops) return index;
		return index + Math.round((position - this.aligned(index)) / this.total) * this.count;
	}

	#findStops(): number[] {
		const { count, options } = this;
		const { moveBy, view, sizes, scrollPaddingStart, scrollPaddingEnd } = options;
		const stops: number[] = [];
		const room = view - scrollPaddingStart - scrollPaddingEnd + EPSILON;
		let last = -1;
		for (let index = 0; index < count;) {
			const position = this.clamp(this.aligned(index));
			// Slides past the end of the content rest where the stop before them does.
			if (this.loops || last < 0 || position > last + EPSILON) {
				stops.push(index);
				last = position;
			}
			if (moveBy === 'page') {
				const from = index;
				index += 1;
				// Every slide that fits whole in the viewport is on the page.
				while (index < count && this.starts[index] + sizes[index] - this.starts[from] <= room) {
					index += 1;
				}
			} else {
				index += moveBy === 'slide' ? 1 : Math.max(1, Math.floor(moveBy) || 1);
			}
		}
		return stops;
	}
}

/**
 * The track before the first measure, and on the server: every slide has the size 1, and the
 * viewport shows `slidesPerView` of them. The stops and the slides in view are then already right
 * for slides of one size.
 */
export function unitTrack(
	count: number,
	slidesPerView: number,
	options: Pick<TrackOptions, 'align' | 'loop' | 'moveBy'>
): Track {
	return new Track({
		sizes: new Float64Array(count).fill(1000),
		view: slidesPerView * 1000,
		gap: 0,
		paddingStart: 0,
		paddingEnd: 0,
		scrollPaddingStart: 0,
		scrollPaddingEnd: 0,
		...options
	});
}
