import { isRtl } from '../../internal/rtl.js';
import type { ScrollAreaContext, ScrollAreaOrientation, ScrollAreaVisibility } from '../types.js';
import { adoptScrollAreaStyles, UNMEASURED } from './styles.js';

/** An axis is an index: the horizontal one is 0, and the vertical one is 1. */
export type Axis = 0 | 1;

// The state of the area in one signal. The first flags have a bit per axis: `FLAG << axis`.
/** The content is longer than the viewport. */
export const OVERFLOW = 1;
/** There is hidden content before the start edge, and after the end edge. */
export const START = 1 << 2;
export const END = 1 << 4;
/** The content scrolls now. */
export const SCROLLING = 1 << 6;
export const DRAGGING = 1 << 8;
export const BAR_HOVERED = 1 << 10;
/** The scrollbar stays for `hideDelay` after the last scroll, or after the pointer left. */
export const LINGERING = 1 << 12;
/** The pointer is over the area. */
export const HOVERED = 1 << 14;
/** The viewport takes no tab stop: it was measured, and nothing overflows. */
export const NO_TAB_STOP = 1 << 15;
/** The last pointer was a finger: only the thumb takes a touch, and the track lets it through. */
export const TOUCH = 1 << 16;

const BOTH = 3;

/** What can have the focus in a scroller: the keyboard then gets to the content without it. */
const CONTROLS = 'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]';
const AXES = [0, 1] as const;

/**
 * The longest distance that the overflow variables tell. A fade needs only the last pixels before
 * an edge, and a custom property is inherited: a write restyles the full content. With a limit,
 * a scroll in the middle of a long content writes nothing.
 */
const MAX_EDGE = 100;

// A scroll event comes in each frame of a scroll. After this time without one, the scroll ended.
const SCROLL_END_DELAY = 100;
const HOLD_DELAY = 400;
const HOLD_INTERVAL = 80;

// The names of the DOM properties of each axis.
const GEOMETRY = [
	{
		client: 'clientWidth',
		scroll: 'scrollWidth',
		offset: 'scrollLeft',
		edge: 'left',
		border: 'clientLeft',
		pointer: 'clientX',
		padStart: 'paddingLeft',
		padEnd: 'paddingRight'
	},
	{
		client: 'clientHeight',
		scroll: 'scrollHeight',
		offset: 'scrollTop',
		edge: 'top',
		border: 'clientTop',
		pointer: 'clientY',
		padStart: 'paddingTop',
		padEnd: 'paddingBottom'
	}
] as const;

type RootProps = {
	orientation?: ScrollAreaOrientation;
	visibility?: ScrollAreaVisibility;
	hideDelay?: number;
};

type Bar = { element: HTMLElement; minThumbSize: () => number };

type ScrollTimelineConstructor = new (options: {
	source: Element;
	axis: 'x' | 'y';
}) => AnimationTimeline;

function clamp(value: number, max: number) {
	return Math.min(max, Math.max(0, value));
}

/**
 * The geometry and the state of a scroll area.
 *
 * The browser scrolls the viewport; this class only draws. It measures when the viewport or the
 * content changes its size, and never on mount: the first call of the `ResizeObserver` comes
 * after the layout and before the first paint, thus no measure forces a layout.
 *
 * The thumb moves with an animation that follows the scroll position (`ScrollTimeline`), which
 * the browser runs together with the scroll, also while the main thread is busy. A browser
 * without it gets the same animation, paused, with its time set on each scroll event.
 */
export class ScrollAreaState implements ScrollAreaContext {
	readonly props: RootProps;
	flags = $state(0);
	/** The length of the thumb of each axis, in pixels. */
	thumbs = $state.raw<readonly [number, number]>([0, 0]);
	/** The distance to each edge, and the size of the corner, as CSS variables of the root. */
	variables = $state.raw('');

	viewport: HTMLElement | null = null;
	#root: Element | null = null;
	#resize: ResizeObserver | null = null;
	#measured = false;
	/** The scroller of another component: a `tabindex` of this class is on it, or none. */
	#external = false;
	#tabStop = false;
	readonly #bars: [Bar | null, Bar | null] = [null, null];
	readonly #thumbElements: [HTMLElement | null, HTMLElement | null] = [null, null];
	readonly #animations: [Animation | null, Animation | null] = [null, null];
	// The distance that the content and the thumb of each axis can move.
	readonly #range: [number, number] = [0, 0];
	readonly #travel: [number, number] = [0, 0];
	// The last scroll offset of each axis, to know which one scrolls.
	readonly #last: [number, number] = [0, 0];
	// The size of the corner: the width of the vertical bar, and the height of the horizontal one.
	#corner: readonly [number, number] = [0, 0];
	#rtl = false;
	/** The scroller is a `column-reverse` one, such as a chat: `scrollTop` is 0 at its end. */
	#fromEnd = false;
	#stop: (() => void) | null = null;
	#press: { pointerId: number; bar: Element; stop: () => void } | null = null;
	readonly #timers: Record<number, ReturnType<typeof setTimeout>> = {};

	constructor(props: RootProps) {
		this.props = props;
		// Until the first measure, the rules that the server wrote in the head tell the edges.
		this.variables = `${this.#edges(0, 0)} ${UNMEASURED}: ${props.visibility ?? 'hover'};`;
	}

	get orientation(): ScrollAreaOrientation {
		return this.props.orientation ?? 'vertical';
	}

	#has(flag: number) {
		return (this.flags & flag) !== 0;
	}
	get hasOverflowX() {
		return this.#has(OVERFLOW);
	}
	get hasOverflowY() {
		return this.#has(OVERFLOW << 1);
	}
	get overflowXStart() {
		return this.#has(START);
	}
	get overflowXEnd() {
		return this.#has(END);
	}
	get overflowYStart() {
		return this.#has(START << 1);
	}
	get overflowYEnd() {
		return this.#has(END << 1);
	}
	get scrolling() {
		return this.#has(SCROLLING * BOTH);
	}

	/** The content scrolls along the axis. */
	scrolls(axis: Axis) {
		const orientation = this.orientation;
		return orientation === 'both' || (orientation === 'vertical') === (axis === 1);
	}

	/** The scrollbar of the axis shows. */
	visible(axis: Axis) {
		const visibility = this.props.visibility ?? 'hover';
		if (visibility === 'always') return true;
		const flags = this.flags;
		if (!(flags & (OVERFLOW << axis))) return false;
		return (
			visibility === 'auto' ||
			(flags & ((LINGERING | DRAGGING | BAR_HOVERED) << axis)) !== 0 ||
			(visibility === 'hover' && (flags & HOVERED) !== 0)
		);
	}

	set(flag: number, on: boolean) {
		const next = on ? this.flags | flag : this.flags & ~flag;
		if (next !== this.flags) this.flags = next;
	}

	/** Sets a flag now, and removes it after a delay. A new call starts the delay again. */
	#setFor(flag: number, delay: number) {
		this.set(flag, true);
		clearTimeout(this.#timers[flag]);
		this.#timers[flag] = setTimeout(() => this.set(flag, false), delay);
	}

	/** Keeps the scrollbar of the axis for the delay. */
	linger(axis: Axis) {
		this.#setFor(LINGERING << axis, this.props.hideDelay ?? 600);
	}

	/** Tells which kind of pointer is on the area now: a finger scrolls the content, never a track. */
	pointerKind(type: string) {
		this.set(TOUCH, type === 'touch');
	}

	get touch() {
		return this.#has(TOUCH);
	}

	hover(on: boolean) {
		if (!on && (this.props.visibility ?? 'hover') === 'hover') AXES.forEach((a) => this.linger(a));
		this.set(HOVERED, on);
	}

	// --- The elements ---------------------------------------------------------

	/** Follows the size and the scroll of `viewport`, until the next call. */
	connect(viewport: HTMLElement | null, content?: Element) {
		if (viewport === this.viewport) return;
		this.#stop?.();
		this.#stop = null;
		this.viewport = viewport;
		if (!viewport) return;

		adoptScrollAreaStyles(viewport);
		// Before the first touch, a phone is a touch screen, and a laptop is not.
		this.set(TOUCH, matchMedia('(hover: none) and (pointer: coarse)').matches);
		this.#external = !content;
		const resize = (this.#resize = new ResizeObserver(() => this.measure()));
		resize.observe(viewport);
		if (this.#root) resize.observe(this.#root);
		let mutation: MutationObserver | undefined;
		if (content) {
			resize.observe(content);
		} else {
			// The scroller of another component: its children are what can grow.
			viewport.setAttribute('data-scroll-area-viewport', 'true');
			for (const child of viewport.children) resize.observe(child);
			mutation = new MutationObserver((records) => {
				for (const record of records) {
					for (const node of record.removedNodes) {
						if (node instanceof Element) resize.unobserve(node);
					}
					for (const node of record.addedNodes) {
						if (node instanceof Element && node.isConnected) resize.observe(node);
					}
				}
				this.measure();
			});
			mutation.observe(viewport, { childList: true });
		}
		viewport.addEventListener('scroll', this.#onScroll, { passive: true });

		this.#stop = () => {
			resize.disconnect();
			this.#resize = null;
			mutation?.disconnect();
			viewport.removeEventListener('scroll', this.#onScroll);
			if (!content) viewport.removeAttribute('data-scroll-area-viewport');
			this.#setTabStop(viewport, false);
			this.#press?.stop();
			for (const axis of AXES) this.#cancel(axis);
			for (const flag in this.#timers) clearTimeout(this.#timers[flag]);
			this.#measured = false;
		};
	}

	/**
	 * A part that is not in the viewport, such as a button, can change the length of the scrollbars.
	 * The scrollbars follow the root. An observer on them would call itself with the corner.
	 */
	connectRoot(root: Element | null) {
		if (this.#root) this.#resize?.unobserve(this.#root);
		this.#root = root;
		if (root) this.#resize?.observe(root);
	}

	connectBar(axis: Axis, bar: Bar | null) {
		this.#bars[axis] = bar;
		const press = this.#press;
		// A bar that goes gets no release. Checked later: a new snippet connects the same element again.
		if (press) {
			queueMicrotask(() => {
				if (this.#press === press && !this.#bars.some((b) => b?.element === press.bar))
					press.stop();
			});
		}
		this.remeasure();
	}

	connectThumb(axis: Axis, thumb: HTMLElement | null) {
		this.#cancel(axis);
		this.#thumbElements[axis] = thumb;
		this.remeasure();
	}

	#cancel(axis: Axis) {
		this.#animations[axis]?.cancel();
		this.#animations[axis] = null;
	}

	/** Measures again after a change of a part. The first measure is the one of the observer. */
	remeasure() {
		if (this.#measured) queueMicrotask(() => this.measure());
	}

	// --- The geometry ---------------------------------------------------------

	/** Reads the sizes, then writes the thumbs and the state. */
	measure() {
		const viewport = this.viewport;
		if (!viewport?.isConnected) return;
		this.#measured = true;
		const rtl = isRtl(viewport);
		const fromEnd = getComputedStyle(viewport).flexDirection === 'column-reverse';
		// The other direction needs another kind of animation (see `#animate`).
		if (rtl !== this.#rtl) this.#cancel(0);
		if (fromEnd !== this.#fromEnd) this.#cancel(1);
		this.#rtl = rtl;
		this.#fromEnd = fromEnd;

		let flags = this.flags & ~(OVERFLOW * BOTH);
		for (const axis of AXES) {
			const { client, scroll } = GEOMETRY[axis];
			const range = this.scrolls(axis) ? viewport[scroll] - viewport[client] : 0;
			// One pixel is a rounding of a size with a fraction, not content.
			this.#range[axis] = range > 1 ? range : 0;
			if (range > 1) flags |= OVERFLOW << axis;
		}

		const [horizontal, vertical] = this.#bars;
		const before = this.#corner;
		const corner =
			horizontal && vertical && (flags & BOTH) === BOTH
				? ([vertical.element.offsetWidth, horizontal.element.offsetHeight] as const)
				: ([0, 0] as const);
		this.#corner = corner;

		const thumbs: [number, number] = [0, 0];
		for (const axis of AXES) {
			const bar = this.#bars[axis];
			const range = this.#range[axis];
			if (!bar || !range) continue;
			const { client, padStart, padEnd } = GEOMETRY[axis];
			const style = getComputedStyle(bar.element);
			// The bar still has the length that the corner of before gave it.
			const track =
				bar.element[client] -
				parseFloat(style[padStart]) -
				parseFloat(style[padEnd]) +
				before[axis] -
				corner[axis];
			const size = viewport[client];
			thumbs[axis] = clamp(Math.max(bar.minThumbSize(), (track * size) / (size + range)), track);
			this.#animate(axis, track - thumbs[axis]);
		}

		if (thumbs[0] !== this.thumbs[0] || thumbs[1] !== this.thumbs[1]) this.thumbs = thumbs;
		// A viewport that has the focus keeps its tab stop: without it, the focus goes to the body.
		if (flags & BOTH || viewport === viewport.ownerDocument.activeElement) flags &= ~NO_TAB_STOP;
		else flags |= NO_TAB_STOP;
		if (this.#external) this.#setTabStop(viewport, !(flags & NO_TAB_STOP));
		this.#update(flags);
	}

	/**
	 * The tab stop of a scroller that the consumer gave. A component that manages its own focus has
	 * a role, a `tabindex` or a control: it keeps its keyboard as it is.
	 */
	#setTabStop(viewport: HTMLElement, on: boolean) {
		if (on === this.#tabStop) return;
		if (on) {
			const role = viewport.getAttribute('role');
			if ((role && role !== 'region') || viewport.matches(CONTROLS)) return;
			if (viewport.querySelector(CONTROLS)) return;
			viewport.tabIndex = 0;
		} else {
			viewport.removeAttribute('tabindex');
		}
		this.#tabStop = on;
	}

	#animate(axis: Axis, travel: number) {
		const viewport = this.viewport;
		const thumb = this.#thumbElements[axis];
		if (!viewport || !thumb) return;
		let animation = this.#animations[axis];
		const distance = axis === 0 && this.#rtl ? -travel : travel;
		if (animation && this.#travel[axis] === distance) return;
		this.#travel[axis] = distance;
		const keyframes = { translate: ['0 0', axis ? `0 ${distance}px` : `${distance}px 0`] };
		if (animation) {
			(animation.effect as KeyframeEffect).setKeyframes(keyframes);
			return;
		}
		const Timeline = (globalThis as { ScrollTimeline?: ScrollTimelineConstructor }).ScrollTimeline;
		// The browsers do not agree on the start of the timeline of a reversed scroller.
		if (Timeline && !(axis ? this.#fromEnd : this.#rtl)) {
			animation = thumb.animate(keyframes, {
				fill: 'both',
				timeline: new Timeline({ source: viewport, axis: axis ? 'y' : 'x' })
			} as KeyframeAnimationOptions);
		} else {
			animation = thumb.animate(keyframes, { fill: 'both', duration: 1 });
			animation.pause();
		}
		this.#animations[axis] = animation;
	}

	/** The scroll position from the start edge, which is the right one in a right-to-left area. */
	#position(axis: Axis) {
		const viewport = this.viewport;
		if (!viewport) return 0;
		const range = this.#range[axis];
		const offset = viewport[GEOMETRY[axis].offset];
		// A browser can scroll past the edges, and it can round.
		return clamp(axis && this.#fromEnd ? range + offset : Math.abs(offset), range);
	}

	#edges(x: number, y: number) {
		const edge = (name: string, distance: number) =>
			`--scroll-area-overflow-${name}: ${Math.min(MAX_EDGE, Math.round(distance))}px; `;
		return (
			edge('x-start', x) +
			edge('x-end', this.#range[0] - x) +
			edge('y-start', y) +
			edge('y-end', this.#range[1] - y) +
			`--scroll-area-corner-width: ${this.#corner[0]}px; ` +
			`--scroll-area-corner-height: ${this.#corner[1]}px;`
		);
	}

	/** Writes the state that follows the scroll position, on top of `flags`. */
	#update(flags: number) {
		flags &= ~((START | END) * BOTH);
		const positions: [number, number] = [0, 0];
		for (const axis of AXES) {
			const range = this.#range[axis];
			if (!range) continue;
			const position = (positions[axis] = this.#position(axis));
			// Less than a pixel is a rounding of the browser, not content.
			if (position >= 1) flags |= START << axis;
			if (range - position >= 1) flags |= END << axis;
			const animation = this.#animations[axis];
			if (animation?.playState === 'paused') animation.currentTime = position / range;
		}
		if (flags !== this.flags) this.flags = flags;
		const variables = this.#edges(positions[0], positions[1]);
		if (variables !== this.variables) this.variables = variables;
	}

	readonly #onScroll = () => {
		const viewport = this.viewport;
		if (!viewport) return;
		for (const axis of AXES) {
			const offset = viewport[GEOMETRY[axis].offset];
			if (offset === this.#last[axis]) continue;
			this.#last[axis] = offset;
			this.#setFor(SCROLLING << axis, SCROLL_END_DELAY);
			this.linger(axis);
		}
		this.#update(this.flags);
	};

	// --- The pointer on a scrollbar -------------------------------------------

	#scrollTo(axis: Axis, position: number, behavior: ScrollBehavior) {
		this.viewport?.scrollTo({
			[GEOMETRY[axis].edge]: axis
				? position - (this.#fromEnd ? this.#range[1] : 0)
				: this.#rtl
					? -position
					: position,
			behavior
		});
	}

	/**
	 * A press on a scrollbar. On the thumb, or with `Shift` or `Alt` on the track, the thumb follows
	 * the pointer. On the track, the content moves by a page towards the pointer, and again while
	 * the user holds the press, until the thumb is under the pointer.
	 */
	press(axis: Axis, event: PointerEvent) {
		const bar = this.#bars[axis]?.element;
		const viewport = this.viewport;
		if (event.button !== 0 || !bar || !viewport || !this.#range[axis]) return;
		// No text selection, and the focus stays where it is.
		event.preventDefault();
		const { pointerId } = event;
		// A second pointer does not take a press over.
		if (this.#press && this.#press.pointerId !== pointerId) return;
		this.#press?.stop();

		const { client, border, edge, pointer, padStart, padEnd } = GEOMETRY[axis];
		const style = getComputedStyle(bar);
		// The distance of the pointer from the start of the track. The `dir` can change in the press.
		const pointerAt = (event: PointerEvent) => {
			const start = bar.getBoundingClientRect()[edge] + bar[border];
			return axis === 0 && this.#rtl
				? start + bar[client] - parseFloat(style[padEnd]) - event[pointer]
				: event[pointer] - start - parseFloat(style[padStart]);
		};
		// The content can grow during the press: the range and the thumb are read each time.
		const travel = () => Math.abs(this.#travel[axis]);
		const thumbAt = (position: number) => (position / this.#range[axis]) * travel();

		let at = pointerAt(event);
		let grab = at - thumbAt(this.#position(axis));
		let hold: ReturnType<typeof setTimeout> | undefined;
		let endPaging: (() => void) | undefined;
		const drag = () => {
			const ratio = travel() ? (at - grab) / travel() : 0;
			this.#scrollTo(axis, clamp(ratio, 1) * this.#range[axis], 'instant');
		};

		const onThumb = grab >= 0 && grab <= this.thumbs[axis];
		const dragging = onThumb || event.shiftKey || event.altKey;
		if (dragging) {
			this.set(DRAGGING << axis, true);
			if (!onThumb) {
				grab = this.thumbs[axis] / 2;
				drag();
			}
		} else {
			const size = viewport[client];
			const step = Math.max(size * 0.875, size - 40) * Math.sign(grab);
			const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches
				? 'instant'
				: 'smooth';
			let target = this.#position(axis);
			const page = () => {
				const distance = at - thumbAt(target);
				if (step < 0 ? distance < 0 : distance > this.thumbs[axis]) {
					target = clamp(target + step, this.#range[axis]);
					this.#scrollTo(axis, target, behavior);
				}
				hold = setTimeout(page, hold === undefined ? HOLD_DELAY : HOLD_INTERVAL);
			};
			page();
			// The repeats can run far ahead of a smooth scroll (Chromium). As with a native scrollbar,
			// only the page that is on its way stays after the release.
			endPaging = () => {
				const position = this.#position(axis);
				if (Math.abs(target - position) > Math.abs(step)) {
					this.#scrollTo(axis, position + step, behavior);
				}
			};
		}

		const move = (event: PointerEvent) => {
			if (event.pointerId !== pointerId) return;
			at = pointerAt(event);
			if (dragging) drag();
		};
		const ends = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
		// Without an event, the area ends the press.
		const stop = (event?: Event) => {
			if (event && (event as PointerEvent).pointerId !== pointerId) return;
			clearTimeout(hold);
			endPaging?.();
			bar.removeEventListener('pointermove', move);
			for (const type of ends) bar.removeEventListener(type, stop);
			this.#press = null;
			this.set(DRAGGING << axis, false);
			this.linger(axis);
		};
		this.#press = { pointerId, bar, stop };
		bar.addEventListener('pointermove', move);
		for (const type of ends) bar.addEventListener(type, stop);
		try {
			bar.setPointerCapture(pointerId);
		} catch {
			// The pointer went up already, or a script made the event.
		}
	}

	/** A wheel over a scrollbar, which is not in the viewport, scrolls the viewport. */
	wheel(event: WheelEvent) {
		const viewport = this.viewport;
		// With `Ctrl`, the wheel is the zoom of the browser.
		if (!viewport || event.ctrlKey) return;
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
		const { scrollLeft, scrollTop } = viewport;
		viewport.scrollBy({
			left: this.scrolls(0) ? event.deltaX * unit : 0,
			top: this.scrolls(1) ? event.deltaY * unit : 0,
			behavior: 'instant'
		});
		// At an edge, the page around the area scrolls, as with a wheel over the content.
		if (viewport.scrollLeft !== scrollLeft || viewport.scrollTop !== scrollTop) {
			event.preventDefault();
		}
	}
}
