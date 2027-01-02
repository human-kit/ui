import { untrack } from 'svelte';
import type { CarouselState } from '../root/carousel-state.svelte.js';
import { modulo, type Track } from '../root/geometry.js';
import type { CarouselSlide } from '../root/slide.svelte.js';

/** The slots that are in the page, without a hole between them. */
export type Slots = { from: number; to: number };

/** The items, as the carousel needs them. */
export type VirtualSource = {
	readonly count: number;
	readonly overscan: number | undefined;
	keyAt(index: number): string | number;
	estimate(index: number): number | undefined;
};

const NONE: Slots = { from: 0, to: -1 };

/**
 * The part of a long list that is in the page. `Carousel.VirtualItems` makes it and gives it to
 * the carousel, which knows only its type: a carousel without virtual slides does not load this
 * code.
 */
export class SlideWindow {
	readonly #carousel: CarouselState;
	#source = $state.raw<VirtualSource | null>(null);
	slots = $state.raw<Slots>(NONE);
	/** The index of the slide with the focus, while it is out of the window. */
	pinned = $state<number | null>(null);
	#keys: (string | number)[] = [];
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing renders from it.
	readonly #sizeOfKey = new Map<string | number, number>();

	constructor(carousel: CarouselState) {
		this.#carousel = carousel;
	}

	get count() {
		return this.#source?.count ?? 0;
	}

	/** Called at the setup of `Carousel.VirtualItems`, and after its items change. */
	update(source: VirtualSource) {
		const carousel = this.#carousel;
		const index = carousel.wanted;
		const current = this.#keys[index];
		this.#keys = Array.from({ length: source.count }, (_, item) => source.keyAt(item));
		this.#source = source;
		carousel.virtual = this;
		// The usual case first: the current slide did not move.
		const kept = this.#keys[index] === current ? index : this.#keys.indexOf(current);
		if (!carousel.renew(kept)) this.slots = this.#slotsAt(null, 0);
	}

	/** The slots to make at a position. Before a measure, the ones that equal slides need. */
	#slotsAt(track: Track | null, position: number): Slots {
		const { count } = this;
		if (!count) return NONE;
		let first: number;
		let last: number;
		let loops: boolean;
		if (track) {
			[first, last] = track.visible(position);
			loops = track.loops;
		} else {
			const paint = this.#carousel.firstPaint();
			first = Math.floor(paint.at);
			last = Math.ceil(paint.at + paint.perView) - 1;
			loops = paint.loops;
		}
		const overscan = Math.max(0, this.#source!.overscan ?? last - first + 2);
		first -= overscan;
		last += overscan;
		if (loops) return { from: first, to: Math.min(last, first + count - 1) };
		return { from: Math.max(0, first), to: Math.min(count - 1, last) };
	}

	/** Moves the window to a position. Returns whether different slides come. */
	move(track: Track, position: number, held: number | undefined): boolean {
		const next = this.#slotsAt(track, position);
		const changed = next.from !== this.slots.from || next.to !== this.slots.to;
		if (changed) this.slots = next;
		this.pin(held);
		return changed;
	}

	/** Keeps the slide with the focus in the page. */
	pin(held: number | undefined) {
		const { from, to } = this.slots;
		const inside = held !== undefined && modulo(held - from, this.count) <= to - from;
		const next = held === undefined || inside ? null : held;
		if (next !== this.pinned) this.pinned = next;
	}

	/** Puts the pinned slide at its place, but out of the flow. */
	placePinned(track: Track, position: number, base: number, range: number, vertical: boolean) {
		const index = this.pinned;
		const slide = index === null ? undefined : this.#carousel.slideOf(index);
		if (!slide) return;
		const slot = track.nearestSlot(index!, position);
		const start = Math.min(range, Math.max(0, base + track.start(slot)));
		const { styles } = slide;
		styles.set('position', 'absolute');
		styles.set(vertical ? 'margin-block-start' : 'margin-inline-start', '');
		styles.set(vertical ? 'inset-block' : 'inset-inline', `${start}px auto`);
		styles.set(vertical ? 'height' : 'width', `${track.size(slot)}px`);
		styles.set('scroll-snap-align', 'none');
	}

	measured(index: number, size: number) {
		this.#sizeOfKey.set(this.#keys[index], size);
	}

	/** The size of each slide: its measure, its estimate, or the mean of the measures. */
	sizes(): Float64Array {
		const { count } = this;
		const sizes = new Float64Array(count);
		const missing: number[] = [];
		let sum = 0;
		for (let index = 0; index < count; index++) {
			const size = this.#sizeOfKey.get(this.#keys[index]);
			if (size === undefined) missing.push(index);
			else sum += sizes[index] = size;
		}
		const mean = missing.length < count ? sum / (count - missing.length) : 0;
		for (const index of missing) sizes[index] = this.#source!.estimate(index) ?? mean;
		return sizes;
	}

	/** The slides that are in the page, by their index. */
	map(mounted: Iterable<CarouselSlide>): Map<number, CarouselSlide> {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing renders from it.
		return new Map([...mounted].map((slide) => [untrack(() => slide.index), slide]));
	}
}
