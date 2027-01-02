/* eslint-disable svelte/prefer-svelte-reactivity --
   Bookkeeping that nothing renders: the parts read the signals of the state and of the slides. */
import { tick, untrack } from 'svelte';
import { browser } from '../../internal/environment.js';
import { CAROUSEL_SLIDES, localize } from '../../internal/localized-strings.js';
import { isRtl } from '../../internal/rtl.js';
import { projectRelease } from '../../primitives/swipe-gesture.js';
import type {
	CarouselChangeDetails,
	CarouselContext,
	CarouselRootProps,
	CarouselScrollToOptions
} from '../types.js';
import { alignFactor, EPSILON, modulo, Track, unitTrack } from './geometry.js';
import { CURRENT, HELD, IN_VIEW, type CarouselSlide } from './slide.svelte.js';
import { FREE_RATE, movement, SNAP_RATE } from './spring.js';
import { LiveStyles } from './styles.js';
import type { SlideWindow } from '../virtual-items/slide-window.svelte.js';

/**
 * The length of the scroll range, in pixels, for a loop and for a very long set. A browser cuts an
 * element at 17.9 million pixels (Firefox) or 33.5 million (Chromium and WebKit), and it holds a
 * scroll offset with less precision long before that. The range is a window on the slides, and it
 * moves only while the slides are at rest.
 */
const RANGE = 1_000_000;

/** The number of snap targets on each side of the current stop: at least, and at most. */
const TARGETS = [12, 40] as const;

/** With no scroll event for this time, a native scroll is at its end. */
const IDLE_MS = 150;
/** A snap can end a pixel away from its stop: the slide next to it does not set the height then. */
const SLIVER = 2;
/** A frame of a screen with 60 of them in a second. */
const FRAME_MS = 1000 / 60;

/** The highest speed that a release counts, in px/ms. */
const MAX_VELOCITY = 8;

const PROGRESS = '--carousel-progress';
const SLIDE_PROGRESS = '--carousel-slide-progress';

/**
 * The slides read the public variables under these private names, which the viewport sets. Each
 * slide then puts the public ones back to their defaults for a carousel in it, and no inline style
 * of a root wins over a class.
 */
const PER_VIEW = 'var(--carousel-view)';
const GAP = 'var(--carousel-space)';
const SLIDE_SIZE = 'var(--carousel-slide-size,var(--carousel-fit))';
const VIEWPORT_VARIABLES =
	'--carousel-view:var(--carousel-slides-per-view,1);--carousel-space:var(--carousel-gap,0px);' +
	`--carousel-fit:calc((100% - (${PER_VIEW} - 1)*${GAP})/${PER_VIEW});`;

/** The styles that a slide has only until the first layout. */
const FIRST_PAINT = ['max-height', 'order', 'margin-inline-start'];

// What the position tells to the controls and to the CSS, as bits of one signal.
const CAN_PREVIOUS = 1;
const CAN_NEXT = 2;
const OVERFLOWS = 4;
const HIDDEN_START = 8;
const HIDDEN_END = 16;

type RootOptions = {
	readonly id: string;
	readonly locale: string | undefined;
	/** The props of the root, read each time: they can change. */
	readonly props: CarouselRootProps;
	/** Tells the parent about a change of the index. */
	publish(index: number, details: CarouselChangeDetails): void;
};

type Motion = {
	target: number;
	velocity: number;
	frame: number;
	/** The movement ends where it is, not on a stop. */
	free: boolean;
};

type GoOptions = { instant?: boolean; velocity?: number };

/**
 * The state and the engine of a carousel.
 *
 * The browser scrolls: a touch, a trackpad and a wheel move the viewport on its compositor, and
 * CSS scroll snap stops it. The carousel moves the scroll offset only for a mouse drag, for the
 * controls, and to finish a movement that something interrupted.
 *
 * Four rules keep that smooth:
 *
 * 1. A native scroll in progress is not written over: a write stops the momentum on iOS. When the
 *    measure of a slide moves the content, `#base` takes the difference.
 * 2. Snap is off while the carousel moves the slides, and while they are between two stops. A
 *    browser jumps to a stop when snap comes back there.
 * 3. The snap positions do not change during a native scroll. WebKit holds the current one by its
 *    number in the list, thus one that comes or goes before it makes the viewport jump. When the
 *    slides come and go (a loop, a virtual list), empty elements with a fixed place are the
 *    snap targets. They follow the slides only at rest.
 * 4. A slide that goes to the other side of a loop changes its `order`, not its transform, thus
 *    `transform` stays free for effects.
 *
 * A "position" is in the space of the slides. The scroll offset is the position plus `#base`.
 */
export class CarouselState implements CarouselContext {
	readonly options: RootOptions;

	/**
	 * The slide that the user or the parent asked for. The current index is the stop that holds it:
	 * see `index`. It stays, thus a new layout, or a late measure, finds the right stop again.
	 */
	#wanted = $state(0);
	#count = $state(0);
	#track = $state.raw<Track | null>(null);
	#edges = $state(0);
	dragging = $state(false);
	autoplaying = $state(false);
	/** The autoplay is on, but something holds the slides. */
	autoplayWaiting = $state(false);
	/** The time that each slide stays, while there is a `Carousel.Autoplay`. */
	autoplayInterval = $state<number>();
	/** The slide triggers are a `tablist`, and the slides are its panels. */
	tabs = $state(false);

	// The track of equal slides, for the time before the first measure.
	#equal: Track | null = null;
	#equalKey = '';

	/** The slides of `Carousel.VirtualItems`, when there is one. */
	virtual = $state.raw<SlideWindow | null>(null);
	/** The carousel jumped to slides that are not in the page yet. */
	#late = false;

	// --- Elements ---
	viewport: HTMLElement | null = null;
	readonly rootStyles = new LiveStyles();
	readonly #viewportStyles = new LiveStyles();
	readonly #mounted = new Set<CarouselSlide>();
	#slides = new Map<number, CarouselSlide>();
	readonly #slideOf = new WeakMap<Element, CarouselSlide>();
	#observer: ResizeObserver | null = null;
	#delivering = false;
	#collecting = false;
	/** A slide came, and the layout waits for its size. */
	#unmeasured = false;
	#spacer: HTMLElement | null = null;
	#targets: { element: HTMLElement; slot: number; style: string }[] = [];
	#targetStop = NaN;
	#targetTrack = 0;
	#shown = new Set<CarouselSlide>();
	/** The slides that a drag took past an end, with the `translate` that each one had. */
	#pulled = new Map<HTMLElement, string>();
	/** Their way back, after the release. The snap waits for its end. */
	#back: Animation[] = [];
	#visible: [number, number] = [0, -1];
	#progressed: [number, number] = [0, -1];
	#currentSlide: CarouselSlide | null = null;
	#heldSlide: CarouselSlide | null = null;

	// --- Position ---
	#position = 0;
	#base = 0;
	/** The scroll offset that the carousel wrote or read last. NaN: the browser lost it. */
	#offset = 0;
	/** The first slot of a loop that is not virtual. */
	#head = 0;
	rtl = false;
	/** The slot that the carousel is at, or goes to. */
	#slot = 0;
	/** The distance to the slot, kept when the slot changes its number. */
	#carry: number | null = null;
	#motion: Motion | null = null;
	/** The user scrolls, or a movement stopped between two stops. */
	#moving = false;
	/** `onInteract` heard about this scroll of the user. */
	#taken = false;
	#touching = $state(false);
	#pressed = $state(false);
	#dragOrigin = 0;
	#lastScroll = 0;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#corrections = 0;
	/** The index that the parent heard last. */
	#reported: number;
	/** The index that the parent has: the one that it gave, or the one that it got. */
	#known: number;
	/** The slides changed, and the parent hears about the new index after the layout. */
	#renewed = false;
	#settledIndex: number;
	#lastDetails: CarouselChangeDetails = { reason: 'scroll' };

	/** Called when the user moves the slides. The autoplay listens. */
	onInteract: (() => void) | null = null;

	constructor(options: RootOptions, index: number) {
		this.options = options;
		const start = Math.max(0, Math.floor(index) || 0);
		this.#wanted = start;
		this.#slot = this.#reported = this.#known = this.#settledIndex = start;
	}

	// --- Options ------------------------------------------------------------------------------

	get slidesLabel() {
		return localize(this.locale, CAROUSEL_SLIDES);
	}
	get viewportId() {
		return `${this.options.id}-viewport`;
	}
	slideId(index: number) {
		return `${this.options.id}-slide-${index}`;
	}
	get locale() {
		return this.options.locale;
	}
	get vertical() {
		return this.options.props.orientation === 'vertical';
	}
	get disabled() {
		return this.options.props.disabled ?? false;
	}
	get #snap() {
		return this.options.props.snap ?? true;
	}
	get #align() {
		return this.options.props.align ?? 'start';
	}
	get #stacked() {
		return this.options.props.stacked ?? false;
	}
	get #fitsHeight() {
		return !!this.options.props.autoHeight && !this.vertical;
	}

	// --- State --------------------------------------------------------------------------------

	/**
	 * The current index is always a stop: the first slide of the place where the carousel comes to
	 * rest. Each control, the keys, a scroll and the parent give the same index for the same place.
	 */
	get index() {
		const wanted = this.#wanted;
		const count = this.#track ? this.count : (this.knownCount ?? 0);
		const track = this.#current;
		// The slides changed, or the server does not know them yet: the layout gives the stop.
		if (!count || track.count !== count) return wanted;
		return track.stopOf(Math.min(wanted, count - 1));
	}
	get wanted() {
		return this.#wanted;
	}
	get count() {
		return this.virtual?.count ?? (this.#serverCount || this.#count);
	}
	/** The count, when it is known: on the server, the slides after a part are not there yet. */
	get knownCount(): number | undefined {
		const given = this.virtual?.count ?? this.options.props.count;
		return given ?? (browser ? this.#count : this.#serverCount || undefined);
	}
	/** The measured track, or the one of equal slides before the first measure. */
	get #current(): Track {
		return this.#track ?? this.#equalSlides(this.options.props.count ?? this.count);
	}
	get loops() {
		return this.#current.loops;
	}
	get stops(): readonly number[] {
		if (!browser && !this.#current.count) this.#stopsMissing = true;
		return this.#current.stops;
	}
	get canPrevious() {
		return (this.#knownEdges & CAN_PREVIOUS) !== 0;
	}
	get canNext() {
		return (this.#knownEdges & CAN_NEXT) !== 0;
	}

	/** The edges, before the first measure also: the ones of equal slides. */
	get #knownEdges() {
		if (this.#track) return this.#edges;
		const track = this.#current;
		if (track.count) return this.#edgesAt(track, track.position(this.#wanted));
		// The slides come after this part, on the server: a carousel has more of them, as a rule.
		return OVERFLOWS | HIDDEN_END | (this.#wanted > 0 ? HIDDEN_START : 0);
	}

	/** `reference` is the position that the controls start from: the end of a movement. */
	#edgesAt(track: Track, position: number, reference = position): number {
		const { loops, max } = track;
		return (
			(track.stopFrom(reference, -1) === null ? 0 : CAN_PREVIOUS) |
			(track.stopFrom(reference, 1) === null ? 0 : CAN_NEXT) |
			// A loop has slides on the two sides at each moment.
			(loops || max > EPSILON ? OVERFLOWS : 0) |
			(loops || position > EPSILON ? HIDDEN_START : 0) |
			(loops || position < max - EPSILON ? HIDDEN_END : 0)
		);
	}

	/** The attributes for the content out of view, with the names of `ScrollArea`. */
	get overflow(): Record<string, true | undefined> {
		const edges = this.#knownEdges;
		const x = this.vertical ? 0 : edges;
		const y = this.vertical ? edges : 0;
		const has = (bits: number, bit: number) => (bits & bit ? true : undefined);
		return {
			'data-has-overflow-x': has(x, OVERFLOWS),
			'data-has-overflow-y': has(y, OVERFLOWS),
			'data-overflow-x-start': has(x, HIDDEN_START),
			'data-overflow-x-end': has(x, HIDDEN_END),
			'data-overflow-y-start': has(y, HIDDEN_START),
			'data-overflow-y-end': has(y, HIDDEN_END)
		};
	}

	/** The position in stops: `1.5` is between the second stop and the third one. */
	get #progress(): number {
		const track = this.#current;
		if (!track.count) return this.#wanted;
		return track.progress(this.#track ? this.#position : track.position(this.#wanted));
	}

	/** The position of a slide in the list of stops. */
	stopIndex(index: number): number {
		return this.#current.stopIndex(index);
	}

	#equalSlides(count: number): Track {
		const { slidesPerView = 1, loop = false, moveBy = 'slide' } = this.options.props;
		const align = this.#align;
		const key = `${count}/${slidesPerView}/${loop}/${moveBy}/${align}`;
		if (!this.#equal || this.#equalKey !== key) {
			this.#equalKey = key;
			this.#equal = unitTrack(count, slidesPerView, { align, loop, moveBy });
		}
		return this.#equal;
	}

	// --- On the server ------------------------------------------------------------------------

	/** The number of slides that the first render found, for the parts before the slides. */
	#serverCount = 0;
	#stopsMissing = false;

	/**
	 * Whether the parts in the root change what the server wrote before them: a slide trigger for
	 * each slide that comes after it, or an autoplay, which the root shows.
	 */
	rendersAgain(): boolean {
		const again = (this.#stopsMissing && this.#count > 0) || this.autoplayInterval !== undefined;
		if (again) {
			this.#serverCount = this.#count;
			this.#count = 0;
			// One slide does not move.
			if (this.count < 2) this.autoplayWaiting = false;
		}
		return again;
	}

	// --- Before the first measure -------------------------------------------------------------

	/** The styles that the first paint needs on the viewport. */
	get viewportVariables() {
		// The slides do not use the progress of the root: a change of it stops here.
		return VIEWPORT_VARIABLES + (this.options.props.progress ? `${PROGRESS}:initial;` : '');
	}

	get initialRootStyle() {
		if (!this.options.props.progress) return '';
		return `${PROGRESS}:${untrack(() => this.#progress)}`;
	}

	/** The styles of every slide: its size on the axis, and its snap position. */
	get slideStyle() {
		return (
			'--carousel-slides-per-view:initial;--carousel-gap:initial;' +
			`flex:0 0 ${SLIDE_SIZE};box-sizing:border-box;` +
			`${this.vertical ? 'min-height' : 'min-width'}:0;scroll-snap-align:${this.#align}`
		);
	}

	/** Gives an index to a slide that comes. A slide of a virtual carousel has one already. */
	enter(index: number | undefined): number {
		return index ?? this.#count++;
	}

	/** The slides that the first paint shows, in slides: `at` is the scroll position. */
	firstPaint() {
		const { count: given, slidesPerView: perView = 1 } = this.options.props;
		const known = this.virtual?.count ?? given;
		const track = this.#equalSlides(known ?? this.#wanted + Math.ceil(perView) + 1);
		const at = track.count ? track.position(this.#wanted) / 1000 : 0;
		const loops = track.loops && known !== undefined;
		// In a loop, half of the slides that are out of the viewport go before the first one.
		const head = loops ? Math.floor(at) - Math.floor((track.count - perView) / 2) : 0;
		const current = track.count ? track.stopOf(Math.min(this.#wanted, track.count - 1)) : 0;
		return { count: track.count, at, loops, head, perView, current };
	}

	/**
	 * The styles that put a slide at its place without a script. The scroll offset is 0, thus the
	 * slides before the first visible one go out on the start side with a negative margin. The
	 * first measure replaces these styles before the next paint.
	 */
	initialSlideStyle(index: number): string {
		if (this.#track) return '';
		const { count, at, loops, head, perView } = this.firstPaint();
		const { slideProgress } = this.options.props;
		const first = this.virtual?.slots.from ?? head;
		const slot = loops ? first + modulo(index - first, count) : index;
		// The slides of a virtual carousel are in the page in their order already.
		let style = loops && !this.virtual ? `;order:${slot}` : '';
		// A margin in percent is a part of the width, also on the vertical axis.
		if (first !== at && !this.vertical && slot === first) {
			style += `;margin-inline-start:calc(${first - at}*(${SLIDE_SIZE} + ${GAP}))`;
		}
		if (slideProgress && !this.#stacked) {
			style += `;${SLIDE_PROGRESS}:${slot - at - alignFactor(this.#align) * (perView - 1)}`;
		}
		if (this.#fitsHeight) {
			// Only the slides in view give a height to the viewport. The number of them can come from
			// CSS, thus CSS decides: past the last one, the limit is negative, which is 0.
			const away = slot - at;
			if (away <= -1) style += ';max-height:0';
			else if (away >= perView) style += `;max-height:calc((${PER_VIEW} - ${away})*1e6px)`;
		}
		return style;
	}

	initialFlags(index: number): number {
		// A slide that comes later: the carousel marks it when it is at its place.
		if (this.#track) return 0;
		const { count, at, loops, perView, current } = this.firstPaint();
		const first = Math.floor(at);
		const away = loops ? modulo(index - first, count) : index - first;
		const inView = away >= 0 && away < Math.ceil(at + perView) - first;
		return (inView ? IN_VIEW : 0) | (index === current ? CURRENT : 0);
	}

	// --- Elements -----------------------------------------------------------------------------

	attach(viewport: HTMLElement): () => void {
		this.viewport = viewport;
		this.#viewportStyles.connect(viewport);
		this.#observer = new ResizeObserver((entries) => this.#measure(entries));
		this.#observer.observe(viewport);
		for (const slide of this.#mounted) this.#observe(slide.element!);
		if (!this.virtual) this.#collect();
		const listeners: [string, (event: Event) => void][] = [
			['scroll', this.#handleScroll],
			['scrollend', this.#handleScrollEnd],
			['touchstart', this.#handleTouch],
			['touchend', this.#handleTouch],
			['touchcancel', this.#handleTouch],
			['wheel', this.#handleWheel]
		];
		for (const [type, handler] of listeners) {
			viewport.addEventListener(type, handler, { passive: true });
		}
		return () => {
			for (const [type, handler] of listeners) viewport.removeEventListener(type, handler);
			this.#halt();
			clearTimeout(this.#timer);
			this.#timer = undefined;
			this.#observer?.disconnect();
			this.#observer = null;
			this.#spacer?.remove();
			this.#spacer = null;
			this.#removeTargets();
			this.#viewportStyles.connect(null);
			this.viewport = null;
			this.#track = null;
			this.#moving = this.#touching = this.#pressed = this.#late = this.dragging = false;
			this.#unpull();
			this.#back = [];
		};
	}

	/** Puts the live styles back, after a change of the `style` attribute of the viewport. */
	restyle() {
		// The style of the viewport is a new one when this changes.
		if (!this.#fitsHeight) this.#viewportStyles.forget('height');
		this.#viewportStyles.restore();
	}

	add(slide: CarouselSlide, element: HTMLElement) {
		this.#slideOf.set(element, slide);
		this.#mounted.add(slide);
		this.#observe(element);
		if (this.virtual)
			this.#slides.set(
				untrack(() => slide.index),
				slide
			);
		else this.#collect();
	}

	remove(slide: CarouselSlide, element: Element) {
		this.#observer?.unobserve(element);
		this.#mounted.delete(slide);
		this.#shown.delete(slide);
		if (this.#heldSlide === slide) this.#heldSlide = null;
		if (this.#currentSlide === slide) this.#currentSlide = null;
		if (this.virtual) this.#slides = this.virtual.map(this.#mounted);
		else this.#collect();
	}

	#observe(element: Element) {
		// The browser reports an error for a new element that it cannot measure in the same
		// delivery, thus a slide that comes from a delivery waits for the next frame.
		if (!this.#delivering) this.#observer?.observe(element);
		else requestAnimationFrame(() => element.isConnected && this.#observer?.observe(element));
	}

	/** Reads the slides from the page in their order, once for all of the slides that change. */
	#collect() {
		if (this.#collecting) return;
		this.#collecting = true;
		queueMicrotask(() => {
			this.#collecting = false;
			if (!this.viewport || this.virtual) return;
			const current = this.#slides.get(this.#wanted);
			const slides: CarouselSlide[] = [];
			for (const child of this.viewport.children) {
				const slide = this.#slideOf.get(child);
				if (slide && this.#mounted.has(slide)) slides.push(slide);
			}
			this.#slides = new Map(slides.entries());
			this.#slides.forEach((slide, index) => (slide.index = index));
			this.#count = slides.length;
			this.#keep(this.#track && current ? slides.indexOf(current) : this.#wanted);
			if (!this.#track) return;
			// A slide without a size gets it before the next paint, and the layout follows. Its size
			// alone does not tell that: it can be the one of the slide that was at its index.
			if (slides.every((slide) => slide.size >= 0)) this.#layout();
			else this.#unmeasured = true;
		});
	}

	/** Keeps the current slide the current one, at its new index. `-1`: the slide went away. */
	#keep(kept: number) {
		const { count } = this;
		const old = this.#track;
		if (count > 0) {
			const index = Math.min(kept < 0 ? this.#wanted : kept, count - 1);
			if (index !== this.#wanted) {
				if (old?.count) this.#carry = this.#position - old.aligned(old.stopOf(this.#slot));
				// A different number for the place where the carousel is already.
				this.#slot = this.#wanted = index;
				this.#renewed = true;
			}
		}
		this.#markCurrent();
	}

	// --- Virtual items ------------------------------------------------------------------------

	slideOf(index: number): CarouselSlide | undefined {
		return this.#slides.get(index);
	}

	/**
	 * The items changed, and the current slide has a new index now (`-1`: it went away). Returns
	 * whether there was a layout already.
	 */
	renew(kept: number): boolean {
		if (!this.#track) return false;
		this.#slides = this.virtual!.map(this.#mounted);
		this.#keep(kept);
		this.#layout();
		return true;
	}

	/** Called after the slides of a new window are in the page. */
	placeWindow() {
		if (!this.#track?.count) return;
		// A slide that stays can have a different index, after a change of the items.
		this.#slides = this.virtual!.map(this.#mounted);
		this.#place();
		this.#show(true);
		this.#markCurrent();
		if (this.#late) {
			this.#late = false;
			// The old slides did not reach the new place, thus the browser can have cut the offset.
			this.#offset = this.#read();
			this.#write();
			if (!this.#moving && !this.#motion && !this.dragging) this.#snapping(true);
		} else {
			this.#write();
		}
	}

	/** The slide with the focus. It stays usable, and a virtual carousel does not remove it. */
	hold(target: EventTarget | null) {
		let element = target instanceof Element ? target : null;
		while (element && element.parentElement !== this.viewport) element = element.parentElement;
		const slide = (element && this.#slideOf.get(element)) ?? null;
		if (slide === this.#heldSlide) return;
		this.#heldSlide?.mark(HELD, false);
		slide?.mark(HELD, true);
		this.#heldSlide = slide;
		this.virtual?.pin(slide?.index);
	}

	// --- Measure and layout -------------------------------------------------------------------

	#measure(entries: ResizeObserverEntry[]) {
		const viewport = this.viewport;
		if (!viewport) return;
		// Not on the page (a closed tab or dialog): each size is 0. The last sizes stay, and the
		// browser forgets the scroll offset.
		if (!viewport.getClientRects().length) {
			this.#offset = NaN;
			return;
		}
		this.#delivering = true;
		requestAnimationFrame(() => (this.#delivering = false));
		const first = !this.#track;
		let changed = first || this.#unmeasured || Number.isNaN(this.#offset);
		this.#unmeasured = false;
		for (const { target, borderBoxSize } of entries) {
			const slide = this.#slideOf.get(target);
			if (!slide) {
				changed = true;
				continue;
			}
			const { inlineSize, blockSize } = borderBoxSize[0];
			const size = this.vertical ? blockSize : inlineSize;
			slide.size = size;
			slide.cross = this.vertical ? inlineSize : blockSize;
			const { index } = slide;
			this.virtual?.measured(index, size);
			// An estimate that was right needs no new layout.
			if (Math.abs((this.#track?.options.sizes[index] ?? -1) - size) > 0.01) changed = true;
		}
		if (changed) this.#layout();
		if (!this.#fitsHeight) return;
		// The viewport is not measured again in this delivery: a new height waits for a frame.
		if (first) this.#fitHeight();
		else requestAnimationFrame(() => this.#fitHeight());
	}

	/** Makes the track again: the sizes, the options or the slides changed. */
	#layout() {
		const viewport = this.viewport;
		if (!viewport) return;
		const { vertical } = this;
		const css = getComputedStyle(viewport);
		const rtl = !vertical && isRtl(viewport);
		// The scroll offset counts from the other side now: the one of the page is lost.
		if (rtl !== this.rtl) this.#offset = NaN;
		this.rtl = rtl;
		const start = vertical ? 'top' : this.rtl ? 'right' : 'left';
		const end = vertical ? 'bottom' : this.rtl ? 'left' : 'right';
		const view = viewSize(viewport, css, vertical);
		if (!view) return;
		const { loop = false, moveBy = 'slide' } = this.options.props;
		const old = this.#track;
		const next = new Track({
			sizes: this.#sizes(),
			gap: pixels(css, vertical ? 'row-gap' : 'column-gap'),
			view,
			paddingStart: pixels(css, `padding-${start}`),
			paddingEnd: pixels(css, `padding-${end}`),
			scrollPaddingStart: pixels(css, `scroll-padding-${start}`),
			scrollPaddingEnd: pixels(css, `scroll-padding-${end}`),
			align: this.#align,
			loop,
			moveBy
		});
		const carry = this.#carry;
		this.#carry = null;
		this.#track = next;
		if (!next.count) {
			this.#edges = 0;
			this.#spacer?.remove();
			this.#spacer = null;
			return;
		}
		if (!old?.count || Number.isNaN(this.#offset)) {
			this.#start(!old);
			return;
		}

		// The current slide stays where it is on the screen. At rest it is at its stop; in a
		// movement it keeps its distance to it.
		const atRest = !this.#moving && !this.#motion && !this.dragging;
		const before = this.#position;
		const same = old.count === next.count && old.loops === next.loops;
		const slot = same ? this.#slot : modulo(this.#slot, next.count);
		const size = old.size(this.#slot);
		const distance =
			atRest && this.#snap ? 0 : (carry ?? before - old.aligned(old.stopOf(this.#slot)));
		this.#slot = slot;
		this.#position = distance
			? next.clamp(next.aligned(next.stopOf(slot)) + distance * (size ? next.size(slot) / size : 1))
			: next.position(slot);
		const moved = this.#position - before;
		this.#dragOrigin += moved;
		// The margin of the first slide takes the difference, and the scroll offset stays: a native
		// scroll in progress goes on. Without margins, or at the start, the offset must move.
		const kept = this.#base - moved;
		const spaced = this.#spaced && old.loops === next.loops;
		if (spaced && !atRest && kept + next.start(this.#firstSlot()) >= 0) this.#base = kept;
		else if (atRest || !spaced) this.#rebase();
		this.#apply();

		const motion = this.#motion;
		if (motion) {
			this.#animate(motion.free ? next.clamp(motion.target + moved) : next.position(slot), {
				free: motion.free
			});
		}
		this.#agree(atRest);
	}

	/** The first layout, or the first one after the carousel came back to the page. */
	#start(mount: boolean) {
		const track = this.#track!;
		this.#halt();
		this.#moving = false;
		this.#slot = Math.min(this.#wanted, track.count - 1);
		// The user can scroll before the script runs: the slides stay where they are then.
		const scrolled = mount ? this.#read() : 0;
		this.#position = track.clamp(track.position(this.#slot) + scrolled);
		if (mount) this.#offset = NaN;
		// The styles of the first paint go. `#place` writes the ones that a slide needs.
		for (const slide of this.#mounted) {
			slide.styles.clear(FIRST_PAINT);
			// The first paint can have a different current slide: it did not know the stops.
			if (slide !== this.#currentSlide) slide.mark(CURRENT, false);
		}
		this.#rebase();
		this.#apply();
		this.#agree(true);
		if (scrolled > EPSILON) {
			this.#moving = true;
			this.#pass();
			this.#wait();
		} else {
			this.#snapping(true);
		}
	}

	#sizes(): Float64Array {
		if (this.virtual) return this.virtual.sizes();
		return Float64Array.from({ length: this.count }, (_, index) =>
			Math.max(0, this.#slides.get(index)?.size ?? 0)
		);
	}

	/** The slides have an order and margins, and the content can start after the offset 0. */
	get #spaced() {
		return this.virtual !== null || !!this.#track?.loops;
	}

	/** Puts the scroll range around the position again. It moves the scroll offset. */
	#rebase() {
		const track = this.#track!;
		const middle = RANGE / 2 - this.#position;
		// The offset is a whole number here: a browser that rounds it does not move the slides.
		if (track.loops) this.#base = middle;
		else if (!this.virtual || track.total <= RANGE) this.#base = 0;
		else this.#base = Math.min(0, Math.max(RANGE - track.total, Math.round(middle)));
	}

	/** Places the slides for the position, then moves the scroll offset to it. */
	#apply() {
		if (this.virtual) {
			const jumps = !(Math.abs(this.#position + this.#base - this.#offset) <= EPSILON);
			if (this.#moveWindow() && jumps) {
				// The browser would snap to one of the old slides. Snap waits for the new ones.
				this.#snapping(false);
				this.#late = true;
			}
		} else if (this.#track!.loops) {
			this.#head = this.#headFor();
		}
		this.#place();
		this.#show(true);
		this.#write();
	}

	#moveWindow() {
		return this.virtual!.move(this.#track!, this.#position, this.#heldSlide?.index);
	}

	/** Moves the scroll offset to the position, if it is not there. */
	#write() {
		const offset = this.#position + this.#base;
		if (!this.viewport || Math.abs(offset - this.#offset) < 0.01) return;
		// With snap on, the browser moves the offset to the closest stop that it knows. That is
		// this one, because the slides are placed first.
		if (this.vertical) this.viewport.scrollTop = offset;
		else this.viewport.scrollLeft = this.rtl ? -offset : offset;
		this.#offset = offset;
	}

	#read(): number {
		const viewport = this.viewport!;
		return this.vertical ? viewport.scrollTop : Math.abs(viewport.scrollLeft);
	}

	/** The first slot of the turn that has the viewport in its middle. */
	#headFor(): number {
		const track = this.#track!;
		const { view, paddingStart } = track.options;
		const start = this.#position - paddingStart + (view - track.total) / 2;
		const slot = track.slotAt(start);
		return track.start(slot) + track.size(slot) / 2 < start ? slot + 1 : slot;
	}

	/**
	 * Whether a loop has few slides left on one side of the viewport. A new order is a new layout of
	 * all of the slides, thus a long loop does not change it for each slide that passes.
	 */
	#nearEnd(): boolean {
		const track = this.#track!;
		const { view, paddingStart } = track.options;
		const start = this.#position - paddingStart;
		const room = Math.min(4 * view, (track.total - view) / 2);
		return (
			start - track.start(this.#head) < room ||
			track.start(this.#head + track.count) - start - view < room
		);
	}

	#firstSlot() {
		return this.virtual?.slots.from ?? this.#head;
	}

	#slideAt(slot: number): CarouselSlide | undefined {
		return this.#slides.get(modulo(slot, this.#track!.count));
	}

	/** Writes the order and the margins of the slides, and the snap targets. */
	#place() {
		const track = this.#track!;
		const { vertical } = this;
		const spaced = this.#spaced;
		const stacked = this.#stacked;
		const marginName = vertical ? 'margin-block-start' : 'margin-inline-start';
		const insetName = vertical ? 'inset-block' : 'inset-inline';
		const sizeName = vertical ? 'height' : 'width';
		const last = this.virtual?.slots.to ?? this.#firstSlot() + track.count - 1;
		let end = -this.#base;
		for (let slot = this.#firstSlot(); slot <= last; slot++) {
			const slide = this.#slideAt(slot);
			if (!slide) continue;
			const { styles } = slide;
			const margin = track.start(slot) - end;
			styles.set('order', spaced ? `${slot}` : '');
			styles.set(marginName, spaced && margin ? `${margin}px` : '');
			// Stacked slides stick to the viewport. The browsers do not agree on the snap position of
			// a sticky box, thus the targets are used for them too.
			styles.set('position', stacked ? 'sticky' : '');
			styles.set(insetName, stacked ? '0' : '');
			if (this.virtual) styles.set(sizeName, '');
			const stop = !stacked && !spaced && track.stopOf(slot) === slot;
			styles.set('scroll-snap-align', stop ? this.#align : 'none');
			styles.set('scroll-snap-stop', stop && track.holds(slot) ? 'always' : '');
			end = track.start(slot + 1);
		}
		this.virtual?.placePinned(track, this.#position, this.#base, RANGE, vertical);

		const length = track.loops ? RANGE : Math.min(RANGE, this.#base + track.total);
		const rest = length - this.#base - end;
		const needed = spaced && rest > 0 && (track.loops || last < track.count - 1);
		if (needed) {
			this.#spacer ??= this.#addElement(`flex:none;order:${2 ** 31 - 1}`);
			this.#spacer.style[sizeName] = `${rest}px`;
		}
		if (this.#spacer) this.#spacer.style.display = needed ? '' : 'none';
		this.#placeTargets();
	}

	#addElement(style: string): HTMLElement {
		const viewport = this.viewport!;
		const element = viewport.ownerDocument.createElement('div');
		element.setAttribute('aria-hidden', 'true');
		element.setAttribute('data-carousel-spacer', 'true');
		element.setAttribute('style', `pointer-events:none;${style}`);
		viewport.append(element);
		return element;
	}

	/** Puts the snap targets at their places. */
	#placeTargets() {
		const track = this.#track!;
		if (!this.#stacked && !this.#spaced) {
			this.#removeTargets();
			return;
		}
		if (this.#targets.length && this.#targetTrack !== track.count) {
			this.#moveTargets();
			return;
		}
		const { vertical } = this;
		for (const target of this.#targets) {
			const start = this.#base + track.options.paddingStart + track.start(target.slot);
			const style =
				`pointer-events:none;position:absolute;scroll-snap-align:${this.#align};` +
				(track.holds(target.slot) ? 'scroll-snap-stop:always;' : '') +
				`${vertical ? 'inset-block-start' : 'inset-inline-start'}:${start}px;` +
				`${vertical ? 'height' : 'width'}:${track.size(target.slot)}px;` +
				`${vertical ? 'width' : 'height'}:1px`;
			if (target.style === style) continue;
			target.style = style;
			target.element.setAttribute('style', style);
		}
	}

	/** Makes the snap targets around the current stop. Only at rest, with snap off. */
	#moveTargets() {
		const track = this.#track!;
		// A slot is a different slide after a change of the items.
		if (this.#targetTrack !== track.count) this.#removeTargets();
		const middle = track.nearestStop(this.#position);
		this.#targetStop = middle;
		this.#targetTrack = track.count;
		const slots = [middle];
		const [least, most] = TARGETS;
		for (const direction of [-1, 1] as const) {
			let slot = track.step(middle, direction);
			for (let count = 0; count < most && slot !== null; count++) {
				const away = Math.abs(track.aligned(slot) - this.#position);
				if (count >= least && away > 4 * track.options.view) break;
				slots.push(slot);
				slot = track.step(slot, direction);
			}
		}
		// A target never gets a different slot: Firefox and Chromium follow the element that they
		// snapped to.
		const old = new Map(this.#targets.map((target) => [target.slot, target]));
		this.#targets = slots.map((slot) => {
			const target = old.get(slot);
			old.delete(slot);
			return target ?? { slot, element: this.#addElement(''), style: '' };
		});
		for (const { element } of old.values()) element.remove();
		this.#placeTargets();
	}

	/** Whether the targets are too far from the current stop, or for a different track. */
	#lostTargets() {
		const track = this.#track!;
		if (!this.#stacked && !this.#spaced) return false;
		if (!this.#targets.length || this.#targetTrack !== track.count) return true;
		const away = Math.abs(this.#position - track.aligned(this.#targetStop));
		return away > Math.min(2 * track.options.view, (TARGETS[0] / 2) * track.size(this.#targetStop));
	}

	#removeTargets() {
		for (const { element } of this.#targets) element.remove();
		this.#targets = [];
		this.#targetStop = NaN;
	}

	/**
	 * Gives the viewport the height of the highest slide that it shows: at the end of a movement to a
	 * stop, and else where the slides are. Thus a slide that the user pulls in is not cut.
	 */
	#fitHeight(target?: number) {
		const track = this.#track;
		if (!track?.count || !this.viewport || !this.#fitsHeight) return;
		const motion = this.#motion;
		const [first, last] = track.visible(
			target ?? (motion && !motion.free ? motion.target : this.#position),
			SLIVER
		);
		let height = 0;
		for (let slot = first; slot <= last; slot++) {
			height = Math.max(height, this.#slideAt(slot)?.cross ?? 0);
		}
		if (!height) return;
		const css = getComputedStyle(this.viewport);
		if (css.boxSizing === 'border-box') {
			for (const name of ['padding-top', 'padding-bottom']) height += pixels(css, name);
			for (const name of ['border-top-width', 'border-bottom-width']) height += pixels(css, name);
		}
		this.#viewportStyles.set('height', `${height}px`);
	}

	// --- Position -----------------------------------------------------------------------------

	/** The work of each frame. It touches only the slides whose state changes. */
	#move(position: number) {
		const track = this.#track!;
		this.#position = position;
		let ordered = false;
		if (this.virtual) {
			this.#moveWindow();
		} else if (track.loops) {
			if (this.#nearEnd()) {
				const head = this.#headFor();
				if (head !== this.#head) {
					this.#head = head;
					this.#place();
					// A slide that goes to the other side is on top of the others in a stack: its progress
					// must change with its order.
					ordered = true;
				}
			}
		}
		this.#show(ordered);
	}

	/** Marks the slides that the viewport shows, writes their progress, and finds the edges. */
	#show(all = false) {
		const track = this.#track!;
		const [first, last] = track.visible(this.#position);
		if (all || first !== this.#visible[0] || last !== this.#visible[1]) {
			this.#visible = [first, last];
			const shown = new Set<CarouselSlide>();
			for (let slot = first; slot <= last; slot++) {
				const slide = this.#slideAt(slot);
				if (slide) shown.add(slide);
			}
			for (const slide of all ? this.#mounted : this.#shown) {
				if (!shown.has(slide)) slide.mark(IN_VIEW, false);
			}
			for (const slide of shown) slide.mark(IN_VIEW, true);
			this.#shown = shown;
			// A movement to a stop has the height of its end already. In a delivery of the observer, a
			// new height waits for a frame: see `#measure`.
			if (!this.#delivering && (!this.#motion || this.#motion.free)) this.#fitHeight();
		}
		if (this.options.props.slideProgress || this.#stacked) this.#writeProgress(first, last, all);
		if (this.options.props.progress) this.rootStyles.set(PROGRESS, `${this.#progress}`);
		// The controls show the end of the movement at its start.
		const reference = this.#motion && !this.#motion.free ? this.#motion.target : this.#position;
		const edges = this.#edgesAt(track, this.#position, reference);
		if (edges !== untrack(() => this.#edges)) this.#edges = edges;
	}

	#writeProgress(first: number, last: number, all: boolean) {
		const track = this.#track!;
		const write = (from: number, to: number) => {
			for (let slot = from; slot <= to; slot++) {
				if (!track.loops && (slot < 0 || slot >= track.count)) continue;
				const pitch = track.size(slot) + track.options.gap;
				if (!pitch) continue;
				const progress = (track.aligned(slot) - this.#position) / pitch;
				this.#slideAt(slot)?.styles.set(SLIDE_PROGRESS, `${Math.round(progress * 1e3) / 1e3 || 0}`);
			}
		};
		// The slides that went away since the last frame get a last value.
		const [from, to] = this.#progressed;
		write(from, Math.min(to, from + track.count - 1));
		// One more slide on each side: a slide that comes in has the right value already.
		this.#progressed = [first - 1, last + 1];
		if (all) {
			const start = this.#firstSlot();
			write(start, this.virtual?.slots.to ?? start + track.count - 1);
		}
		write(first - 1, last + 1);
	}

	/** Makes the closest stop the current one, while the user moves the slides. */
	#pass(event?: Event) {
		const track = this.#track!;
		const stop = track.nearestStop(this.#position);
		this.#slot = this.#within(stop);
		if (this.index !== modulo(stop, track.count)) {
			this.#change(modulo(stop, track.count), {
				reason: this.dragging || this.#motion ? 'drag' : 'scroll',
				event
			});
		} else {
			// Back at the start of the drag: the next slide is a new change for the parent.
			this.#reported = this.index;
		}
	}

	/** The slot to keep at a stop: the one of the slide that was asked for, when the stop holds it. */
	#within(stop: number): number {
		const track = this.#track!;
		const index = modulo(stop, track.count);
		return this.index === index ? stop - index + Math.min(this.#wanted, track.count - 1) : stop;
	}

	/** `wanted` is the slide that was asked for, and `index` is its stop. */
	#change(index: number, details: CarouselChangeDetails, wanted = index) {
		const controlled = this.options.props.controlledIndex;
		if (!controlled) {
			this.#wanted = wanted;
			this.#markCurrent();
		}
		if (index === this.#reported) return;
		this.#reported = index;
		this.#lastDetails = details;
		if (!controlled) this.#known = index;
		this.options.publish(index, details);
	}

	/** After a layout: the stops can be different, and the parent hears about a new index. */
	#agree(atRest: boolean) {
		const { index } = this;
		const reason = this.#renewed ? 'items-change' : 'layout-change';
		if (atRest || this.#renewed) this.#settledIndex = index;
		this.#renewed = false;
		this.#markCurrent();
		this.#correct({ reason });
	}

	/** Gives the current index to a parent that has a different one. */
	#correct(details: CarouselChangeDetails) {
		const { index } = this;
		if (index === this.#known) return;
		this.#known = this.#reported = index;
		this.options.publish(index, details);
	}

	#markCurrent() {
		const slide = this.#slides.get(this.index) ?? null;
		if (slide === this.#currentSlide) return;
		this.#currentSlide?.mark(CURRENT, false);
		slide?.mark(CURRENT, true);
		this.#currentSlide = slide;
	}

	/** The parent changed the index. */
	setIndex(value: number) {
		let wanted = Math.max(0, Math.floor(value) || 0);
		if (this.count) wanted = Math.min(wanted, this.count - 1);
		this.#known = value;
		const track = this.#track;
		const before = this.index;
		// The parent gives back the index that it got.
		if (value === before) return;
		const index = track?.count === this.count ? track.stopOf(wanted) : wanted;
		const accepted = index === this.#reported;
		if (!accepted) this.#lastDetails = { reason: 'imperative-action' };
		this.#wanted = wanted;
		this.#reported = index;
		this.#markCurrent();
		if (!track?.count) {
			this.#slot = this.#settledIndex = wanted;
			return;
		}
		// The user moves the slides, and the parent agrees: they are on their way already.
		const moving = this.dragging || this.#touching || (this.#moving && accepted);
		if (index !== before && !moving) {
			const pending = modulo(track.stopOf(this.#slot), track.count) === index;
			if (pending) this.#wanted = modulo(this.#slot, track.count);
			this.#go(pending ? this.#slot : track.nearestSlot(wanted, this.#position));
		}
		// A slide that is not a stop: the parent gets the stop that holds it.
		if (track.count === this.count) this.#correct({ reason: 'imperative-action' });
	}

	// --- Movement -----------------------------------------------------------------------------

	scrollTo = (index: number, options?: CarouselScrollToOptions) => {
		this.select(index, { reason: 'imperative-action' }, options);
	};
	next = () => this.step(1, { reason: 'imperative-action' });
	previous = () => this.step(-1, { reason: 'imperative-action' });

	/** Goes to a slide by its index, on the shortest way. */
	select(index: number, details: CarouselChangeDetails, options?: GoOptions) {
		const { count } = this;
		if (!count) return;
		const target = Math.min(Math.max(0, Math.floor(index) || 0), count - 1);
		this.#request(this.#track?.nearestSlot(target, this.#position) ?? target, details, options);
	}

	/** Goes one stop forward or back. A step in a movement starts from the end of it. */
	step(direction: 1 | -1, details: CarouselChangeDetails) {
		const track = this.#current;
		if (!track.count) return;
		const motion = this.#motion;
		let from = this.#position;
		if (!this.#track) from = track.position(this.#wanted);
		else if (motion && !motion.free) from = motion.target;
		const stop = track.stopFrom(from, direction);
		if (stop !== null) this.#request(stop, details);
	}

	#request(slot: number, details: CarouselChangeDetails, options?: GoOptions) {
		const { reason } = details;
		if (reason !== 'autoplay' && reason !== 'imperative-action') this.onInteract?.();
		const wanted = modulo(slot, this.count);
		const index = this.#current.stopOf(wanted);
		this.#corrections = 0;
		// A controlled carousel goes to this slot when the parent gives the index.
		this.#slot = slot;
		if (reason !== 'drag') this.#reported = this.index;
		this.#change(index, details, wanted);
		if (index !== this.index) {
			// The parent can refuse the change. The slides then go back to the current one.
			void tick().then(() => {
				const accepted = index === this.index;
				if (!accepted && this.#slot === slot) {
					// The same change can come again, from a different source.
					this.#reported = this.index;
					this.#slot = this.#track?.nearestSlot(this.#wanted, this.#position) ?? this.#wanted;
				}
				if (!this.#moving || this.dragging || this.#pressed) return;
				if (accepted) this.#go(slot, options);
				else this.#settle();
			});
		} else if (this.#track) {
			this.#go(slot, options);
		} else {
			this.#settledIndex = index;
		}
	}

	#go(slot: number, { instant = false, velocity = 0 }: GoOptions = {}) {
		const track = this.#track!;
		const speed = this.#motion?.velocity ?? velocity;
		const target = track.position(slot);
		this.#slot = slot;
		this.#fitHeight(target);
		if (instant || reducedMotion()) {
			this.#halt();
			this.#snapping(false);
			this.#jump(target);
			this.#rest();
			return;
		}
		const away = target - this.#position;
		const { view } = track.options;
		if (this.virtual && Math.abs(away) > 3 * view) {
			// The slides on the way are not in the page. Go near the target, and move from there.
			this.#halt();
			this.#snapping(false);
			this.#jump(target - Math.sign(away) * 1.5 * view);
		}
		this.#animate(target, { velocity: speed });
	}

	#jump(position: number) {
		this.#position = position;
		// Only when it must: the browser follows the snap target that it was at, also with snap off
		// for a moment, and a new range moves that target.
		if (this.#nearRangeEnd()) this.#rebase();
		this.#apply();
	}

	/** Whether the scroll offset is far from the middle of its range. */
	#nearRangeEnd(): boolean {
		const track = this.#track!;
		const inMiddle = track.loops || (this.virtual !== null && track.total > RANGE);
		const offset = this.#position + this.#base;
		return inMiddle ? Math.abs(offset - RANGE / 2) > RANGE / 4 : this.#base !== 0;
	}

	#animate(target: number, { velocity = 0, free = false }: { velocity?: number; free?: boolean }) {
		const speed = this.#motion?.velocity ?? velocity;
		this.#halt();
		this.#snapping(false);
		const calledAt = performance.now();
		let startedAt: number | undefined;
		const move = movement(this.#position, target, speed, free ? FREE_RATE : SNAP_RATE);
		const motion: Motion = { target, velocity: speed, free, frame: 0 };
		const frame = (time: number) => {
			// The first frame already moves the slides, and a late one does not make them jump.
			startedAt ??= time - Math.min(FRAME_MS, Math.max(FRAME_MS / 2, time - calledAt));
			const next = move(time - startedAt);
			motion.velocity = next.velocity;
			const done = Math.abs(next.position - target) < 0.5 && Math.abs(next.velocity) < 0.05;
			if (done) this.#motion = null;
			else motion.frame = requestAnimationFrame(frame);
			this.#move(done ? target : next.position);
			this.#write();
			if (free) this.#pass();
			if (done) this.#rest();
		};
		motion.frame = requestAnimationFrame(frame);
		this.#motion = motion;
		this.#moving = false;
		this.#show();
	}

	/** Stops a movement where it is. */
	#halt() {
		if (!this.#motion) return;
		cancelAnimationFrame(this.#motion.frame);
		this.#motion = null;
		this.#moving = true;
		this.#taken = false;
	}

	/** The user stops a movement. */
	#interrupt() {
		this.#halt();
		this.#fitHeight();
	}

	/** The slides are at rest: snap comes back, and the parent hears about the new slide. */
	#rest() {
		this.#moving = this.#taken = false;
		// The scroll range follows the slides now, while a write does not stop a movement.
		if (this.#nearRangeEnd()) {
			this.#rebase();
			this.#apply();
		}
		this.#fitHeight();
		this.#snapping(true);
		const { index } = this;
		this.#reported = index;
		if (index !== this.#settledIndex) {
			this.#settledIndex = index;
			this.options.props.onChangeEnd?.(index, this.#lastDetails);
		}
	}

	/** Finishes a movement of the user, or one that something interrupted. */
	#settle() {
		const track = this.#track;
		if (!this.viewport || !track?.count) return;
		if (this.#motion || this.dragging || this.#touching || this.#pressed) return;
		clearTimeout(this.#timer);
		this.#timer = undefined;
		let slot = this.#within(track.nearestStop(this.#position));
		// The slides are not at the current index: the parent did not accept the slide that the user
		// moved to, or a press that moved nothing stopped the slides on the way to it. The index is
		// what the parts show, thus the slides go there.
		const astray = modulo(track.stopOf(slot), track.count) !== this.index;
		if (astray) slot = track.nearestSlot(this.#wanted, this.#position);
		const away = Math.abs(track.position(slot) - this.#position);
		// Your CSS can give the slides a different snap position (a scroll margin). The browser wins
		// then: two that correct each other do not stop.
		if ((this.#snap || astray) && away > EPSILON && this.#corrections++ < 2) this.#go(slot);
		else this.#rest();
	}

	get snapType() {
		return this.#snap ? `${this.vertical ? 'y' : 'x'} mandatory` : 'none';
	}

	#snapping(on: boolean) {
		// The snap reads where a slide is with its `translate`.
		if (on && (this.#late || this.#pulled.size || this.#back.length)) return;
		const moves = on && this.#snap && !!this.#track?.count && this.#lostTargets();
		if (moves) {
			this.#viewportStyles.set('scroll-snap-type', 'none');
			this.#moveTargets();
		}
		this.#viewportStyles.set('scroll-snap-type', on ? this.snapType : 'none');
		if (!moves) return;
		// WebKit snaps to the target that has the number of the old one, and it does that in this
		// layout. The second write finds the right target, before the browser paints.
		if (Math.abs(this.#read() - this.#offset) > EPSILON) {
			this.#offset = NaN;
			this.#write();
		}
	}

	/** Reads the options again after a change of a prop. */
	refresh() {
		if (!this.#track?.count) return;
		if (!this.options.props.progress) this.rootStyles.set(PROGRESS, '');
		this.#layout();
		this.#fitHeight();
		if (!this.#motion && !this.#moving && !this.dragging) this.#snapping(true);
	}

	// --- Native scroll ------------------------------------------------------------------------

	#handleScroll = (event: Event) => {
		if (!this.#track?.count || this.#motion) return;
		// A new size of the viewport, such as a turn of the phone: the browser moved the offset to
		// keep the slide that it snapped to, and its scroll event comes before the observer of the
		// size. The old track cannot read that offset. The layout of the new size starts again at
		// the current slide.
		if (this.#resized()) {
			this.#offset = NaN;
			// A change that the observer does not report (a padding) still gets its layout.
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					if (this.#track && this.#resized()) this.#layout();
				})
			);
			return;
		}
		const offset = this.#read();
		if (this.dragging) {
			// Firefox scrolls by itself, as for a selection, when the mouse is past the edge.
			if (Math.abs(offset - this.#offset) > 1) {
				this.#offset = NaN;
				this.#write();
			}
			return;
		}
		// The event of an offset that the carousel wrote is not a move of the user, also when it comes
		// after a press stopped the slides. A lost offset (NaN) counts only during a scroll.
		const away = Math.abs(offset - this.#offset);
		if (away <= EPSILON || (!this.#moving && Number.isNaN(away))) return;
		this.#moving = true;
		// Also when a finger took the slides from a movement, which leaves them "moving".
		if (!this.#taken) {
			this.#taken = true;
			this.onInteract?.();
		}
		this.#offset = offset;
		this.#move(offset - this.#base);
		this.#pass(event);
		this.#wait();
	};

	/** Whether the viewport has a size that the last layout did not measure. */
	#resized() {
		const { viewport } = this;
		const track = this.#track;
		if (!viewport || !track) return false;
		const size = this.vertical ? viewport.clientHeight : viewport.clientWidth;
		return Math.abs(size - track.options.view) >= 1;
	}

	#handleScrollEnd = () => {
		if (this.#moving) this.#settle();
	};

	#handleTouch = (event: Event) => {
		this.#touching = (event as TouchEvent).touches.length > 0;
		if (event.type === 'touchstart') {
			this.#corrections = 0;
			this.#interrupt();
		} else if (this.#moving) {
			this.#wait();
		}
	};

	#handleWheel = (event: Event) => {
		const { deltaX, deltaY, shiftKey } = event as WheelEvent;
		// The wheel of a mouse moves a horizontal carousel only with Shift.
		if (!(this.vertical || shiftKey ? deltaX || deltaY : deltaX) || this.disabled) return;
		this.#corrections = 0;
		if (!this.#motion) return;
		this.#interrupt();
		this.#wait();
	};

	/** Settles when no scroll event comes: a browser can miss `scrollend`, or not have it. */
	#wait() {
		this.#lastScroll = performance.now();
		if (this.#timer !== undefined) return;
		const active = () => !this.#touching && this.#moving && this.viewport !== null;
		// The slides are at a different place, and the scroll event is late: a busy page.
		const late = () => Math.abs(this.#read() - this.#offset) > EPSILON;
		const check = () => {
			this.#timer = undefined;
			if (!active()) return;
			const left = IDLE_MS - (performance.now() - this.#lastScroll);
			if (left > 0 || late()) {
				this.#timer = setTimeout(check, left > 0 ? left : IDLE_MS);
				return;
			}
			// A page that is busy makes no frames, and a scroll in progress stands still there. It is
			// at its end only when two frames do not move it.
			const seen = this.#lastScroll;
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					if (this.#timer !== undefined || !active()) return;
					if (seen !== this.#lastScroll || late()) this.#wait();
					else this.#settle();
				})
			);
		};
		this.#timer = setTimeout(check, IDLE_MS);
	}

	/** A finger or the button of the mouse is down on the slides. */
	get held() {
		return this.#touching || this.#pressed || this.dragging;
	}

	/** The user has the slides, or they are in movement. */
	get busy() {
		return this.held || this.#moving || this.#motion !== null;
	}

	// --- Drag of a mouse ----------------------------------------------------------------------

	/** Takes the slides where they are. Returns whether they were far from their target. */
	grab(): boolean {
		const far = !!this.#motion && Math.abs(this.#motion.target - this.#position) > 10;
		this.#corrections = 0;
		this.#pressed = true;
		this.#interrupt();
		return far;
	}

	/** Whether the slides can move in this direction. */
	canMove(direction: number): boolean {
		const track = this.#track;
		if (!track?.count) return false;
		if (track.loops) return true;
		return direction > 0 ? this.#position < track.max - EPSILON : this.#position > EPSILON;
	}

	startDrag() {
		this.dragging = true;
		this.#moving = true;
		this.#dragOrigin = this.#position;
		this.#snapping(false);
		this.onInteract?.();
	}

	/** Moves the slides to a distance from the start of the drag. */
	drag(distance: number, event: Event) {
		if (!this.dragging || !this.#track?.count) return;
		const wanted = this.#dragOrigin + distance;
		const position = this.#track.clamp(wanted);
		this.#move(position);
		this.#write();
		this.pull(wanted - position);
		this.#pass(event);
	}

	/**
	 * Moves the slides in view past an end, by less and less of the distance of the pointer, up to
	 * an eighth of the viewport. It uses `translate`, thus `transform` stays free for effects.
	 */
	pull(distance: number) {
		const track = this.#track;
		if (!track || (!distance && !this.#pulled.size)) return;
		const limit = track.options.view / 8;
		const way = limit * (1 - Math.exp(-Math.abs(distance) / (2 * limit)));
		// The slides go the other way than the scroll offset.
		const shift = `${Math.sign(distance) * (this.rtl ? way : -way)}px`;
		for (const animation of this.#back) animation.cancel();
		this.#back = [];
		this.#snapping(false);
		for (const { element } of this.#shown) {
			if (!this.#pulled.has(element!)) this.#pulled.set(element!, element!.style.translate);
		}
		// At no distance, each slide has its own `translate`.
		for (const [element, before] of this.#pulled) {
			element.style.translate = !distance ? before : this.vertical ? `0px ${shift}` : shift;
		}
	}

	/** Takes the slides back from past an end. */
	#unpull() {
		if (!this.#pulled.size) return;
		const still = reducedMotion();
		for (const [element, before] of this.#pulled) {
			const from = element.style.translate;
			element.style.translate = before;
			if (still || from === before) continue;
			const to = before || 'none';
			this.#back.push(
				element.animate({ translate: [from, to] }, { duration: 250, easing: 'ease-out' })
			);
		}
		this.#pulled.clear();
		const done = () => {
			this.#back = [];
			if (this.viewport && !this.#motion && !this.#moving && !this.dragging) this.#snapping(true);
		};
		const [first] = this.#back;
		if (first) first.onfinish = done;
		else done();
	}

	/** The pointer is up. The velocity is in px/ms, in the direction of the slides. */
	release(velocity = 0, event?: Event) {
		this.#pressed = false;
		this.#unpull();
		const track = this.#track;
		if (!this.dragging || !track?.count) {
			this.dragging = false;
			if (this.#moving) this.#settle();
			return;
		}
		this.dragging = false;
		const speed = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, velocity));
		if (!this.#snap) {
			if (reducedMotion() || Math.abs(speed) < 0.05) this.#settle();
			else {
				this.#animate(track.clamp(this.#position + speed / FREE_RATE), {
					velocity: speed,
					free: true
				});
			}
			return;
		}
		let stop = track.nearestStop(track.clamp(projectRelease(this.#position, speed)));
		if (Math.abs(speed) > 0.3) {
			// A flick is short: it goes to the next slide, also before the half of the way.
			const next = track.stopFrom(this.#position, speed > 0 ? 1 : -1);
			if (next !== null && (stop - next) * speed < 0) stop = next;
		}
		// The same end as the one of a finger, for which the browser reads `scroll-snap-stop`.
		stop = this.#within(track.reach(this.#position, stop));
		this.#request(stop, { reason: 'drag', event }, { velocity: speed });
	}
}

function reducedMotion() {
	return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function pixels(css: CSSStyleDeclaration, name: string): number {
	return Number.parseFloat(css.getPropertyValue(name)) || 0;
}

/** The size of the scroll port, with its fraction: `clientWidth` rounds it. */
function viewSize(viewport: HTMLElement, css: CSSStyleDeclaration, vertical: boolean): number {
	const rounded = vertical ? viewport.clientHeight : viewport.clientWidth;
	const inBorder = css.boxSizing === 'border-box';
	let size = pixels(css, vertical ? 'height' : 'width');
	for (const side of vertical ? ['top', 'bottom'] : ['left', 'right']) {
		size += inBorder ? -pixels(css, `border-${side}-width`) : pixels(css, `padding-${side}`);
	}
	// A scrollbar takes a part of the box, and the computed size does not know it.
	return Math.abs(size - rounded) < 1 ? size : rounded;
}
