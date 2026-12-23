import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type { CarouselAlign, CarouselMoveBy } from './root/geometry.js';

export type { CarouselAlign, CarouselMoveBy } from './root/geometry.js';

export type CarouselOrientation = 'horizontal' | 'vertical';

export type CarouselChangeReason =
	| 'next'
	| 'previous'
	| 'slide-trigger'
	| 'keyboard'
	| 'drag'
	| 'scroll'
	| 'autoplay'
	| 'imperative-action'
	| 'items-change'
	| 'layout-change';

export type CarouselChangeDetails = {
	/** What made the change. `scroll` is a touch, a wheel, a trackpad or the browser. */
	reason: CarouselChangeReason;
	/** The event that made the change, when there is one. */
	event?: Event;
};

export type CarouselScrollToOptions = {
	/** Goes to the slide without a movement. */
	instant?: boolean;
};

/** What `bind:context` gives, and what `useCarouselContext` returns. */
export interface CarouselContext {
	/** The index of the current slide. It is always one of the `stops`. */
	readonly index: number;
	/** The number of slides. */
	readonly count: number;
	/** The indexes that the carousel stops at: one per slide trigger. */
	readonly stops: readonly number[];
	/** A slide is there before the current position. Always on in a loop. */
	readonly canPrevious: boolean;
	/** A slide is there after the current position. Always on in a loop. */
	readonly canNext: boolean;
	/** The pointer moves the slides. */
	readonly dragging: boolean;
	/** The autoplay runs. */
	readonly autoplaying: boolean;
	/** Goes to the stop that holds the slide with this index. */
	scrollTo(index: number, options?: CarouselScrollToOptions): void;
	/** Goes to the next slide, or to the next page. */
	next(): void;
	/** Goes to the previous slide, or to the previous page. */
	previous(): void;
}

export type CarouselRootProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'class'> & {
	/**
	 * The index of the current slide: the first slide of the current stop. Use `bind:index` to read
	 * it and to set it. A slide that is not a stop gives the index of the stop that holds it.
	 */
	index?: number;
	/**
	 * The index of the first slide to show, when the carousel holds its own state.
	 * @default 0
	 */
	defaultIndex?: number;
	/**
	 * Your state controls the index. The carousel reports each change with `onChange`, and it goes
	 * back to `index` when you do not accept the change.
	 * @default false
	 */
	controlledIndex?: boolean;
	/** Runs when the current slide changes, also while the slides move. */
	onChange?: (index: number, details: CarouselChangeDetails) => void;
	/** Runs when the slides come to rest on a different slide. */
	onChangeEnd?: (index: number, details: CarouselChangeDetails) => void;
	/**
	 * The number of slides. The carousel counts the slides itself, thus only the server needs it.
	 * Give it when a part before the viewport shows the number, or when the first index is one of the
	 * last slides. Give it also for a loop that shows a part of the last slide before the first one.
	 */
	count?: number;
	/**
	 * The scroll axis.
	 * @default 'horizontal'
	 */
	orientation?: CarouselOrientation;
	/**
	 * The number of slides in the viewport. A fraction shows a part of the next slide. It sets the
	 * `--carousel-slides-per-view` CSS variable. For a responsive number, do not give the prop, and
	 * set the variable on the root or on the viewport.
	 * @default 1
	 */
	slidesPerView?: number;
	/**
	 * The space between two slides. A number is in pixels. It sets the `--carousel-gap` CSS
	 * variable.
	 * @default 0
	 */
	gap?: number | string;
	/**
	 * The edge of the viewport that the current slide aligns to.
	 * @default 'start'
	 */
	align?: CarouselAlign;
	/**
	 * The slides come to rest on a stop. Without it, they stay where the movement ends.
	 * @default true
	 */
	snap?: boolean;
	/**
	 * The distance between two stops: one slide, all of the slides that fit in the viewport, or a
	 * number of slides.
	 * @default 'slide'
	 */
	moveBy?: CarouselMoveBy;
	/**
	 * The first slide comes after the last one, in the two directions. It has an effect only when
	 * the other slides fill the viewport while one slide is out of it.
	 * @default false
	 */
	loop?: boolean;
	/**
	 * Keeps the slides at one place, one above the other, thus your CSS can fade between them with
	 * `--carousel-slide-progress`.
	 * @default false
	 */
	stacked?: boolean;
	/**
	 * Sets `--carousel-progress` on the root during each movement: the position in stops, such as
	 * `1.5` between the second stop and the third one. Each `Carousel.SlideTrigger` then has
	 * `--carousel-current`, from `0` to `1`.
	 * @default false
	 */
	progress?: boolean;
	/**
	 * Sets `--carousel-slide-progress` on each slide near the viewport: `0` at its stop, `1` one
	 * slide after it, `-1` one slide before it. It is always on with `stacked`.
	 * @default false
	 */
	slideProgress?: boolean;
	/**
	 * Gives the viewport the height of the highest slide in it. Horizontal carousels only.
	 * @default false
	 */
	autoHeight?: boolean;
	/**
	 * A mouse can drag the slides. A finger and a pen always can.
	 * @default true
	 */
	mouseDrag?: boolean;
	/**
	 * Stops each movement that the user can make. A change of `index` still moves the slides.
	 * @default false
	 */
	disabled?: boolean;
	/** The parts of the carousel. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The root element. Use `bind:element` to read it. */
	element?: HTMLElement | null;
	/** The state and the methods of the carousel: `scrollTo`, `next` and `previous`. */
	context?: CarouselContext;
};

export type CarouselViewportProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/** The slides, as `Carousel.Item` or `Carousel.VirtualItems`. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The viewport element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

export type CarouselItemState = {
	/** The index of the slide. */
	readonly index: number;
	/** It is the current slide. */
	readonly current: boolean;
	/** The viewport shows the slide, or a part of it. */
	readonly inView: boolean;
};

export type CarouselItemProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/** The index of the slide. Give it only in `Carousel.VirtualItems`. */
	index?: number;
	/** The content of the slide. It gets the index and the state of the slide. */
	children?: Snippet<[CarouselItemState]> | Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The slide element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

export type CarouselVirtualItemsProps<T> = {
	/** All of the items. Only the ones near the viewport are in the page. */
	items: readonly T[];
	/** The slide of an item, as a `Carousel.Item` with this `index`. */
	children: Snippet<[item: T, index: number]>;
	/**
	 * The key of an item. The default is its `id`, or its index. A stable key keeps the current
	 * slide at its place when items come before it.
	 */
	getKey?: (item: T, index: number) => string | number;
	/**
	 * The size of the slide of an item on the scroll axis, in pixels, before its first measure.
	 * The default is the mean size of the slides that are measured.
	 */
	estimateSize?: (item: T, index: number) => number;
	/**
	 * The number of slides to make before and after the visible ones. A flick cannot go past them.
	 * The default is the number of visible slides, plus one.
	 */
	overscan?: number;
};

type ButtonProps = Omit<HTMLButtonAttributes, 'children' | 'class' | 'disabled' | 'type'> & {
	/** The content of the button. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The button element. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type CarouselPreviousProps = ButtonProps;
export type CarouselNextProps = ButtonProps;

export type CarouselSlideTriggerState = {
	/** The index of the slide that the slide trigger goes to. */
	index: number;
	/** The position of the slide trigger. */
	position: number;
	/** The carousel is at this stop. */
	current: boolean;
};

export type CarouselSlideTriggersProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'role'
> & {
	/**
	 * Makes the slide triggers a `tablist`: one tab stop, and the arrow keys change the slide. Without
	 * it, they are a group of buttons. Use it only when each slide has a slide trigger.
	 * @default false
	 */
	tabs?: boolean;
	/** The slide trigger of a stop. Without it, each stop gets a `Carousel.SlideTrigger`. */
	children?: Snippet<[CarouselSlideTriggerState]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The element of the group. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

export type CarouselSlideTriggerProps = ButtonProps & {
	/** The index of the slide. The slide trigger goes to the stop that holds it. */
	index: number;
};

export type CarouselAutoplayProps = Omit<ButtonProps, 'children'> & {
	/**
	 * The time that each slide stays, in milliseconds.
	 * @default 5000
	 */
	interval?: number;
	/** The slides change by themselves. Use `bind:playing` to read it and to set it. */
	playing?: boolean;
	/**
	 * Starts the autoplay at the mount, when the carousel holds its own state. It does not start
	 * when the user asks for less motion.
	 * @default true
	 */
	defaultPlaying?: boolean;
	/** Runs when the autoplay starts or stops. */
	onPlayingChange?: (playing: boolean) => void;
	/**
	 * Holds the slides while the mouse is over the carousel.
	 * @default true
	 */
	pauseOnHover?: boolean;
	/**
	 * Stops the autoplay when the user moves the slides, or when the keyboard focus comes into the
	 * carousel. Without it, the autoplay waits for one interval, and it continues.
	 * @default true
	 */
	stopOnInteraction?: boolean;
	/** The content of the button. It gets the state of the autoplay. */
	children?: Snippet<[{ playing: boolean }]>;
};

export type CarouselStatusProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
	/** The content in place of the text. It gets the position of the current slide, from 1. */
	children?: Snippet<[{ position: number; count: number }]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The status element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};
