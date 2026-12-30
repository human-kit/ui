/**
 * The pointer part of a drag, for the components that move bars on a time axis: when a press
 * becomes a drag, what ends it, and the scroll near an edge. It knows nothing of bars or of time.
 *
 * It follows `Sortable`: a mouse moves a few pixels first, a finger stays for a moment first (a
 * swipe still scrolls the page), `Escape` and the loss of the window cancel, and the click that
 * comes after a drag, or after its cancel, goes nowhere.
 */

import { suppressClick, swallowClickAtRelease } from '../drag/release-click.js';
import { suspendSnap } from './scroll-snap.js';

export type DragPoint = { x: number; y: number };

export type DragAxes = { x: boolean; y: boolean };

export type PointerDragOptions = {
	event: PointerEvent;
	/** The element that was pressed. It must stay in the document for the length of the drag. */
	source: HTMLElement;
	/** The pixels that a mouse or a pen moves before the drag starts. */
	threshold?: number;
	/** How long a finger stays before the drag starts, in milliseconds. 0 starts as a mouse does. */
	touchDelay?: number;
	/**
	 * The box that scrolls when the pointer comes near one of its edges. Its scroll snap is off for
	 * the length of the drag.
	 */
	scroller?: () => HTMLElement | null;
	/** The element under the pointer that the scroller shows when it takes its snap again. */
	keep?: (point: DragPoint) => Element | null | undefined;
	/** The headers that stay at the top and at the start of the scroller. They scroll nothing. */
	insets?: () => { top: number; left: number; right: number };
	/**
	 * The scroll that the pointer at an edge can reach, in `scrollLeft`. The scroll stops there, also
	 * when the pointer stays. Use it when the drag adds room at the edge, so the scroll does not run
	 * away behind the pointer.
	 */
	scrollLimits?: () => { min: number; max: number };
	/**
	 * The axes along which the drag can change something now. Only these scroll near an edge, thus a
	 * pointer that drifts near the other edges loses nothing out of sight. Without it, the two do.
	 */
	axes?: () => DragAxes;
	onStart?: (point: DragPoint) => void;
	/** Called for each move, and for each scroll under a pointer that stays. */
	onMove: (point: DragPoint) => void;
	onDrop: (point: DragPoint, event: PointerEvent) => void;
	/**
	 * The drag stopped, or the press ended before it became a drag (`started` is false). A finger
	 * that waits and lifts without a move ends here too: it is a press, and its click goes on.
	 */
	onCancel?: (started: boolean) => void;
};

const TOUCH_TOLERANCE_PX = 8;
const EDGE_PX = 40;
/** The pixels that the pointer goes toward an edge before the scroll of that edge starts. */
const AIM_PX = 4;
const MAX_SPEED_PX = 14;
/** The frame for which `edgeSpeed` gives the pixels: one of a 60 Hz screen. */
const FRAME_MS = 1000 / 60;
/** The longest time that one frame counts for: a page that stalled does not jump. */
const MAX_FRAME_MS = 50;

/** The distance outside a box where a drop cancels. */
const AWAY_PX = 96;

/**
 * Whether the pointer is far outside a box: a drop there cancels, it does not choose the nearest
 * place.
 */
export function isAway({ x, y }: DragPoint, box: DOMRect): boolean {
	return (
		x < box.left - AWAY_PX ||
		x > box.right + AWAY_PX ||
		y < box.top - AWAY_PX ||
		y > box.bottom + AWAY_PX
	);
}

/** The boxes in which a drag runs now. */
const dragging = new WeakSet<Element>();

/**
 * Keep this on the box that scrolls, for as long as something in it can be dragged. The browser asks
 * at the first move of a finger if the page can cancel it, and looks for a listener where the finger
 * is then, not on the element that it pressed. The listener of a drag covers only that element, thus
 * this one covers the box. It is there before the press, and it cancels only the moves of a drag.
 */
export function holdTouch(box: HTMLElement): () => void {
	const handle = (event: Event) => {
		if (dragging.has(box) && event.cancelable) event.preventDefault();
	};
	box.addEventListener('touchmove', handle, { passive: false });
	return () => box.removeEventListener('touchmove', handle);
}

/**
 * The scroll of one frame of 60 Hz along one axis: faster nearer to the edge. A small box, as the dates of a
 * chart on a phone, has narrow zones and a slow scroll: the user needs room to aim, and the same
 * speed would cross the box a few times each second.
 */
export function edgeSpeed(position: number, start: number, end: number, inset = false): number {
	const size = end - start;
	const edge = Math.min(EDGE_PX, size / 6);
	if (edge <= 0 || (inset && position < start)) return 0;
	const max = Math.min(MAX_SPEED_PX, size / 32);
	const before = start + edge - position;
	const after = position - (end - edge);
	if (before > 0) return -Math.ceil(max * Math.min(1, before / edge));
	if (after > 0) return Math.ceil(max * Math.min(1, after / edge));
	return 0;
}

/** Follows a press that can become a drag. Returns a function that stops it without a drop. */
export function startPointerDrag(options: PointerDragOptions): () => void {
	const { event: press, source, threshold = 5, touchDelay = 250, scroller } = options;
	const doc = source.ownerDocument;
	const view = doc.defaultView ?? window;
	const waits = press.pointerType === 'touch' && touchDelay > 0;
	const start: DragPoint = { x: press.clientX, y: press.clientY };
	let last = start;
	let started = false;
	// A finger that waited for the drag to start is a drag only when it moves after that.
	let moved = false;
	// `Escape` ended the drag, but the pointer is still down: the rest of its press does nothing.
	let escaped = false;
	let frame = 0;
	let timer = 0;
	let resumeSnap: ReturnType<typeof suspendSnap>;
	let held: HTMLElement | null | undefined;

	const controller = new AbortController();
	const capture = { capture: true, signal: controller.signal };

	/** Ends what the drag does to the page. The listeners stay. */
	function release(keep?: Element | null) {
		view.clearTimeout(timer);
		view.cancelAnimationFrame(frame);
		resumeSnap?.({ ...options.insets?.(), keep });
		resumeSnap = undefined;
	}

	function stop(keep?: Element | null) {
		controller.abort();
		release(keep);
		if (held) dragging.delete(held);
	}

	function cancel() {
		stop();
		// After an `Escape`, the caller knows that the drag ended.
		if (!escaped) options.onCancel?.(started);
	}

	/** A cancel that the press did not make: the pointer can be down still, with its release to come. */
	function interrupt() {
		if (started && !controller.signal.aborted) swallowClickAtRelease(view, press.pointerId);
		cancel();
	}

	function escape() {
		escaped = true;
		release();
		// A new press of this pointer says that the release of the old one did not arrive.
		view.addEventListener(
			'pointerdown',
			(event) => (event.isPrimary || !isOther(event)) && stop(),
			capture
		);
		options.onCancel?.(true);
	}

	function begin() {
		started = true;
		doc.getSelection()?.removeAllRanges();
		held = scroller?.();
		if (held) dragging.add(held);
		resumeSnap = held ? suspendSnap(held) : undefined;
		options.onStart?.(start);
	}

	// For each axis: the place that the pointer in the zone of an edge counts from, and if it then
	// went toward that edge. `outside` is its last place out of the zones, or the press.
	type Aim = { from: number; sure: boolean };
	const inside: { x: Aim | null; y: Aim | null } = { x: null, y: null };
	const outside = { ...start };

	/**
	 * The scroll of one frame for each axis. It starts only after the pointer went toward the edge in
	 * this drag: a press in the zone does not scroll.
	 */
	function speeds(box: HTMLElement) {
		const rect = box.getBoundingClientRect();
		const { top = 0, left = 0, right = 0 } = options.insets?.() ?? {};
		const aim = (axis: 'x' | 'y', speed: number) => {
			const place = last[axis];
			if (speed === 0) return ((outside[axis] = place), (inside[axis] = null), 0);
			// The way into the zone counts too: the pointer can jump over the edge and rest there. A way
			// in from the header goes away from the edge, thus it counts from the place in the zone.
			const from = (speed > 0 ? Math.min : Math.max)(outside[axis], place);
			const state = (inside[axis] ??= { from, sure: false });
			state.sure ||= (place - state.from) * Math.sign(speed) >= AIM_PX;
			return state.sure ? speed : 0;
		};
		return {
			y: aim(
				'y',
				edgeSpeed(
					last.y,
					Math.max(rect.top + top, 0),
					Math.min(rect.bottom, view.innerHeight),
					top > 0
				)
			),
			x: aim(
				'x',
				edgeSpeed(
					last.x,
					Math.max(rect.left + left, 0),
					Math.min(rect.right - right, view.innerWidth)
				)
			)
		};
	}

	// The time of the last frame of the scroll, and the part of a pixel that each axis still has to go.
	let frameTime: number | undefined;
	const rest = { x: 0, y: 0 };

	/** The whole pixels to scroll in this frame, from a speed for a frame of 60 Hz. */
	function pixels(axis: 'x' | 'y', speed: number, frames: number) {
		rest[axis] = speed ? rest[axis] + speed * frames : 0;
		return Math.trunc(rest[axis]);
	}

	/**
	 * What did not move waits for the next frames. A browser can round a scroll to the pixels of the
	 * screen: this takes that error back too.
	 */
	const owed = (axis: 'x' | 'y', moved: number) => Math.max(-1, Math.min(1, rest[axis] - moved));

	function scrollFrame(time: number) {
		frame = 0;
		const box = scroller?.();
		if (!box) return;
		const due = speeds(box);
		const axes = options.axes?.();
		const speed = { x: axes?.x === false ? 0 : due.x, y: axes?.y === false ? 0 : due.y };
		// The speed goes by time, thus it is the same on each screen. Nothing says how long the first
		// frame of a scroll was: it counts as one.
		const frames =
			frameTime === undefined ? 1 : Math.min(time - frameTime, MAX_FRAME_MS) / FRAME_MS;
		frameTime = time;
		const x = pixels('x', speed.x, frames);
		const y = pixels('y', speed.y, frames);
		const { scrollTop, scrollLeft } = box;
		if (y) box.scrollTop += y;
		if (x) {
			const limits = options.scrollLimits?.() ?? { min: -Infinity, max: Infinity };
			// A scroll that is already out of the limits does not go farther, and it is not pulled back.
			const next = scrollLeft + x;
			box.scrollLeft =
				x < 0
					? Math.max(next, Math.min(limits.min, scrollLeft))
					: Math.min(next, Math.max(limits.max, scrollLeft));
		}
		rest.x = owed('x', box.scrollLeft - scrollLeft);
		rest.y = owed('y', box.scrollTop - scrollTop);
		const scrolled = box.scrollTop !== scrollTop || box.scrollLeft !== scrollLeft;
		if (scrolled) options.onMove(last);
		// The scroll goes on while it moves, or while less than a pixel is due. The end of the box, or
		// a limit, stops it.
		if (scrolled || (speed.x && !x) || (speed.y && !y)) {
			frame = view.requestAnimationFrame(scrollFrame);
		} else {
			frameTime = undefined;
			rest.x = rest.y = 0;
		}
	}
	const first = scroller?.();
	if (first) speeds(first);

	const isOther = (event: PointerEvent) => event.pointerId !== press.pointerId;
	const prevent = (event: Event) => event.preventDefault();

	view.addEventListener(
		'pointermove',
		(event) => {
			if (isOther(event)) return;
			// The button went up where the page could not see it.
			if (event.pointerType === 'mouse' && event.buttons === 0) return cancel();
			if (escaped) return;
			last = { x: event.clientX, y: event.clientY };
			if (!started) {
				const distance = Math.hypot(last.x - start.x, last.y - start.y);
				if (waits) {
					// The finger moved first: it is a scroll.
					if (distance > TOUCH_TOLERANCE_PX) cancel();
					return;
				}
				if (distance < threshold) return;
				begin();
			}
			if (waits && Math.hypot(last.x - start.x, last.y - start.y) > TOUCH_TOLERANCE_PX)
				moved = true;
			options.onMove(last);
			// Each move counts for the aim at an edge, also when the frame comes after more than one.
			const box = scroller?.();
			if (box) speeds(box);
			frame ||= view.requestAnimationFrame(scrollFrame);
		},
		capture
	);
	view.addEventListener(
		'pointerup',
		(event) => {
			if (isOther(event)) return;
			if (escaped) {
				suppressClick(view);
				return stop();
			}
			// A long tap is a press, as a short one is: a finger drops only after it moves.
			if (!started || (waits && !moved)) return cancel();
			last = { x: event.clientX, y: event.clientY };
			stop(options.keep?.(last));
			suppressClick(view);
			options.onDrop(last, event);
		},
		capture
	);
	view.addEventListener('pointercancel', (event) => isOther(event) || cancel(), capture);
	view.addEventListener('blur', interrupt, { signal: controller.signal });
	view.addEventListener(
		'keydown',
		(event) => {
			if (event.key !== 'Escape' || !started || escaped) return;
			event.preventDefault();
			event.stopPropagation();
			escape();
		},
		capture
	);
	for (const type of ['selectstart', 'contextmenu', 'dragstart']) {
		doc.addEventListener(type, prevent, capture);
	}
	// A finger that drags must not scroll the page. Before the drag, it can.
	source.addEventListener(
		'touchmove',
		(event) => {
			if (started && event.cancelable) prevent(event);
		},
		{ passive: false, signal: controller.signal }
	);
	if (waits) {
		timer = view.setTimeout(() => {
			begin();
			options.onMove(last);
		}, touchDelay);
	}
	return interrupt;
}
