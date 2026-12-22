import { untrack } from 'svelte';
import { browser } from '../../internal/environment.js';
import { ElementPart } from '../../primitives/element-part.js';
import {
	CAROUSEL_SLIDE_LABEL,
	CAROUSEL_SLIDE_ROLE,
	localize
} from '../../internal/localized-strings.js';
import type { CarouselItemState } from '../types.js';
import type { CarouselState } from './carousel-state.svelte.js';
import { LiveStyles } from './styles.js';

export const IN_VIEW = 1;
export const CURRENT = 2;
/** The focus is in the slide: it stays usable, and in the page, also out of the viewport. */
export const HELD = 4;

const OWN_PROPS = new Set<string | symbol>([
	'$$slots',
	'$$events',
	'$$legacy',
	'children',
	'class',
	'style',
	'id',
	'index',
	'element',
	'role',
	'inert',
	'aria-label',
	'aria-roledescription',
	'data-carousel-item',
	'data-index',
	'data-current',
	'data-in-view'
]);

/**
 * A slide: its element, and its state in one signal. The carousel writes the signal only for a
 * slide whose state changes, thus a scroll does no work for the others.
 */
export class CarouselSlide extends ElementPart implements CarouselItemState {
	readonly carousel: CarouselState;
	/** The styles that the carousel sets after the mount: the order, the margin, the progress. */
	readonly styles = new LiveStyles();
	/** The sizes from the last measure, or -1. */
	size = -1;
	cross = 0;
	#position: number;
	#flags: number;
	#initialStyle: string;
	#style: string | undefined;

	constructor(
		props: Record<string | symbol, unknown>,
		carousel: CarouselState,
		bind: (element: HTMLElement | null) => void
	) {
		super(props, OWN_PROPS, { 'data-carousel-item': 'true' }, bind);
		this.carousel = carousel;
		const index = untrack(() => carousel.enter(props.index as number | undefined));
		this.#position = $state(index);
		this.#flags = $state(untrack(() => carousel.initialFlags(index)));
		this.#initialStyle = untrack(() => carousel.initialSlideStyle(index));
	}

	get index() {
		return (this.props.index as number | undefined) ?? this.#position;
	}
	set index(index: number) {
		this.#position = index;
	}
	get current() {
		return (this.#flags & CURRENT) !== 0;
	}
	get inView() {
		return (this.#flags & IN_VIEW) !== 0;
	}
	get held() {
		return (this.#flags & HELD) !== 0;
	}

	mark(flag: number, on: boolean) {
		const flags = untrack(() => this.#flags);
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) this.#flags = next;
	}

	override get attributes(): Record<string, unknown> {
		const { props, carousel, index } = this;
		const style = props.style as string | undefined;
		const count = carousel.knownCount;
		return {
			// A slide trigger that is a tab names its slide.
			id: props.id ?? (carousel.tabs ? carousel.slideId(index) : undefined),
			class: props.class,
			style: carousel.slideStyle + this.#initialStyle + (style ? `;${style}` : ''),
			role: carousel.tabs ? 'tabpanel' : 'group',
			// A tab panel has a name of its own in a screen reader: "slide" is for a group.
			'aria-roledescription': carousel.tabs
				? undefined
				: localize(carousel.locale, CAROUSEL_SLIDE_ROLE),
			'aria-label':
				props['aria-label'] ??
				(count && !props['aria-labelledby']
					? localize(carousel.locale, CAROUSEL_SLIDE_LABEL, { position: index + 1, count })
					: undefined),
			// Never on the server: without the script, the user must be able to use each slide.
			inert: !browser || this.inView || this.held ? undefined : '',
			'data-index': index,
			'data-current': this.current || undefined,
			'data-in-view': this.inView || undefined
		};
	}

	override get sync(): undefined {
		void super.sync;
		const style = this.props.style as string | undefined;
		const all = this.carousel.slideStyle + style;
		// The attribute is new: the styles of the carousel went with the old one.
		if (this.#style !== undefined && this.#style !== all) this.styles.restore();
		this.#style = all;
		return undefined;
	}

	override connect(element: Element | null, from?: Element) {
		const before = this.element;
		super.connect(element, from);
		if (this.element === before) return;
		if (before) this.carousel.remove(this, before);
		this.styles.connect(this.element);
		if (this.element) this.carousel.add(this, this.element);
	}
}
