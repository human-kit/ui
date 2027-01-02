import { tick, untrack } from 'svelte';
import { announcePolite } from '../../primitives/live-announcer.js';
import { trackPhase } from '../../primitives/presence.svelte.js';
import type {
	MessageAlign,
	MessageKey,
	MessageListViewportProps,
	ScrollToMessageOptions
} from '../types.js';
import type { MessageListContext } from './context.js';
import { findReadingLine, heightBelow, type ReadingLine } from './reading-line.js';

/** The messages to render: their indexes, and the empty space before each one, in pixels. */
export type MessageListView = { indexes: number[]; spaces: number[] };

/** The state of a row that the list needs. */
type Row = { readonly index: number; starting: boolean; entering: boolean };

/** A message to put in its place. */
type Target = { index: number; align: MessageAlign; until: number };

/** The props of the viewport that the state reads, on each use. */
export type MessageListOptions = Pick<
	MessageListViewportProps<unknown>,
	| 'items'
	| 'getItemKey'
	| 'isOwn'
	| 'anchor'
	| 'streaming'
	| 'getAnnouncement'
	| 'onReachStart'
	| 'onAtBottomChange'
	| 'threshold'
	| 'estimatedHeight'
	| 'overscan'
	| 'virtualized'
>;

/** The height of a message before the first measure, and of the viewport on the server. */
const DEFAULT_HEIGHT = 96;
const DEFAULT_VIEWPORT = 800;
const DEFAULT_THRESHOLD = 24;
const DEFAULT_OVERSCAN = 600;
/** The most messages that a text selection keeps in the page. */
const MAX_SELECTED = 300;
/** The time in which a disclosure in a message can change its height after a press. */
const TOGGLE_TIME = 500;
/**
 * The time in which new measures still move the target of `scrollToMessage`, and after which a
 * smooth scroll that did not arrive ends at once.
 */
const TARGET_TIME = 1000;
/** The longest announcement. A live region that reads a long text is hard to stop. */
const MAX_ANNOUNCEMENT = 500;

const pixels = (value: string) => parseFloat(value) || 0;
/** The indexes from `from` to the one before `to`. A loop: `Array.from` is slow with many. */
function range(from: number, to: number) {
	const indexes: number[] = [];
	for (let index = from; index < to; index++) indexes.push(index);
	return indexes;
}

/**
 * The geometry and the state of a message list.
 *
 * The viewport is a `column-reverse` scroller: its scroll position starts at the end, and it
 * counts from there. Thus the browser itself does the work that a chat needs most:
 *
 * - The first paint of the server shows the latest message, before any script.
 * - A message that grows at the end keeps the end in view, with no write per token.
 * - Older messages at the start, and rows above that get their real height, move nothing. A
 *   write of the scroll position there would stop the momentum of a touch scroll.
 *
 * All the distances in this class are from the end. Only a change below the first visible row,
 * while the user reads older messages, needs a write (`#correct`).
 *
 * `list-virtualizer` does not fit: its rows have one height, and it counts from the start.
 */
export class MessageListState implements MessageListContext {
	/** The list follows the latest message. */
	atBottom = $state.raw(true);
	unread = $state.raw(0);
	firstUnreadKey = $state.raw<MessageKey>();
	/** Written only when another message gets to the top edge. */
	firstVisibleKey = $state.raw<MessageKey>();
	/** Whether there is a `#load`, for the page: `#sync` runs in a derived, and it can write no signal. */
	loading = $state.raw(false);
	/** Changes when `view` must run again for another reason than new messages. */
	#version = $state.raw(0);

	options!: MessageListOptions;
	viewport: HTMLElement | null = null;
	#tailElement: HTMLElement | null = null;

	// The rows, by index. A height is an estimate until the row is measured. It does not follow
	// the average after that: an estimate that changes later moves the view.
	#keys: MessageKey[] = [];
	#heights: number[] = [];
	#total = 0;
	// Nothing renders from these collections: `#version` tells the view to run again.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #measured = new Set<MessageKey>();
	#measuredTotal = 0;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #rows = new Map<Element, Row>();
	#observer: ResizeObserver | null = null;

	// The window: the first and the last index.
	#from = 0;
	#to = -1;
	/** The space for the messages after the last rendered one. */
	#tail = 0;
	/** The space that lets the message of the user reach the top (`anchor="start"`). */
	#room = 0;
	/** The index of the message that the room is for, or -1. */
	#anchor = -1;

	/** The scroll distance from the end, and the sizes of the viewport. */
	#distance = 0;
	#height = DEFAULT_VIEWPORT;
	#padding = 0;
	#scrollPadding: readonly [number, number] = [0, 0];

	// The first visible row, and the distance of its top edge from the end of the scroll.
	#top = 0;
	#topEdge = 0;
	/** The line at the top edge, inside that row, while the list does not follow. */
	#line: ReadingLine | null = null;
	#lineEdge = 0;
	/** The list is not displayed, as in a tab that is closed. */
	#hidden = false;
	/** The width of the viewport at its last measure. */
	#width = 0;
	/** The height of the viewport for which `#room` was computed. */
	#roomHeight = 0;

	/** The index of the message that was the oldest one until older ones came, up to their measure. */
	#joint = -1;

	#appended: number[] = [];
	/** The messages that came live, until their rows are in the page. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #arriving = new Set<MessageKey>();
	/** Another conversation came: it starts at its end. */
	#isOther = false;
	/** The list rendered one time: the next messages come live. */
	#isLive = false;
	#wasStreaming = false;
	/** The index of the message that has the focus, or -1. */
	#focused = -1;
	/** The index of the message that gets the focus of one that went away. -1 is the last one. */
	#heir: number | null = null;
	/** The index of the first message that the user did not see. */
	#unseen = 0;
	/** The index of the message of `firstUnreadKey`. `Infinity` is none. */
	#firstUnread = Infinity;
	#selected: readonly [number, number] | null = null;
	/** Only the text selection stopped the list: it follows again when the selection goes. */
	#paused = false;
	#toggledUntil = 0;
	/** The user scrolled up, also by less than the threshold: a new token must not pull back. */
	#released = false;
	/** The message that `scrollToMessage` goes to. New measures move it up to the time `until`. */
	#target: Target | null = null;
	/** A smooth scroll is on its way to the distance `to`. The timer ends one that stopped. */
	#smooth: { to: number; timer: ReturnType<typeof setTimeout> } | null = null;
	/** The load of older messages that the list waits for. */
	#load: object | null = null;
	#frame = 0;

	// --- The messages ---------------------------------------------------------

	keyOf(item: unknown): MessageKey {
		const { getItemKey } = this.options;
		return getItemKey ? getItemKey(item) : (item as { id: MessageKey }).id;
	}

	isOwn(item: unknown) {
		return this.options.isOwn?.(item) ?? false;
	}

	/**
	 * Follows a change of `items`. It writes no signal: `view` calls it from a derived.
	 *
	 * A token of an answer can come with a new array. The keys at the ends and in the window tell
	 * that the messages are the same ones, thus the cost of a token does not grow with the list.
	 */
	#sync(items: readonly unknown[]) {
		const before = this.#keys.length;
		const count = items.length;
		let added = 0;
		if (before) {
			const isAt = (index: number, old: number) =>
				index < count && this.keyOf(items[index]) === this.#keys[old];
			while (added < count && !isAt(added, 0)) added++;
			let index = this.#from;
			while (index <= this.#to && isAt(added + index, index)) index++;
			if (index <= this.#to || !isAt(added + before - 1, before - 1)) return this.#move(items);
		}
		if (count > before) this.#move(items, added, before);
	}

	/**
	 * Takes the new messages. All that the list knows by index goes to the new place of its message.
	 *
	 * The first `added` messages are older ones that came, and the `kept` ones after them did not
	 * change. With none, messages went away or changed their place, and the keys tell where each is.
	 */
	#move(items: readonly unknown[], added = 0, kept = 0) {
		const before = this.#keys;
		const count = items.length;
		const estimate =
			this.options.estimatedHeight ??
			(this.#measured.size ? this.#measuredTotal / this.#measured.size : DEFAULT_HEIGHT);
		let end = added + kept;
		// The kept values stay together, with no step for each one: older messages come in a scroll.
		const keysOf = (from: number, to: number) =>
			items.slice(from, to).map((item) => this.keyOf(item));
		const heightsOf = (length: number) => new Array<number>(length).fill(estimate);
		const keys = keysOf(0, added).concat(kept ? before : [], keysOf(end, count));
		const heights = heightsOf(added).concat(kept ? this.#heights : [], heightsOf(count - end));
		let total = (kept && this.#total) + estimate * (count - kept);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const old = new Map<MessageKey, number>();
		if (kept === before.length) {
			this.#from += added;
			this.#to += added;
			if (added) {
				this.#joint = added;
				// The user went to the oldest message, and it is not at the start now.
				if (!this.#smooth && this.#target?.index === 0) this.#target = null;
			}
		} else {
			before.forEach((key, index) => old.set(key, index));
			keys.forEach((key, index) => {
				const height = this.#heights[old.get(key)!];
				if (height === undefined) return;
				heights[index] = height;
				total += height - estimate;
				end = index + 1;
			});
			this.#isOther = !end;
			// The messages after the last one that stays are new, and only when there are more than before.
			end = Math.max(end, before.length);
			this.#to = this.#joint = -1;
		}
		/** The new index of a message of `before`, or -1 when it went away. */
		const placeOf = (index: number) => {
			if (!(index in before)) return -1;
			// From the end: the user is there most of the time.
			const place = keys.lastIndexOf(before[index]);
			// A new key in the place of a message that went away is its own: the message got the id of
			// the server.
			const isGone = this.#isOther || index >= count || old.has(keys[index]);
			return place >= 0 || isGone ? place : index;
		};
		this.#keys = keys;
		this.#heights = heights;
		this.#total = total;
		// The first message of an empty chat is a new one. A long list that comes to an empty chat is
		// its history.
		const isLive = before.length ? !this.#isOther : this.#isLive && count <= 2;
		this.#appended = isLive ? range(end, count) : [];
		for (const index of this.#appended) this.#arriving.add(keys[index]);
		// A message that goes away while older ones load is not their arrival.
		if (keys[0] !== before[0]) this.#load = null;

		/** The place of the first message from `index` on that did not go away, or `none`. */
		const nextOf = (index: number, none: number) => {
			for (; index < before.length; index++) if (placeOf(index) >= 0) return placeOf(index);
			return none;
		};
		/** A top row or a selection that went away is at the start until the next read of the page. */
		const placeOrStart = (index: number) => Math.max(0, placeOf(index));
		const top = placeOrStart(this.#top);
		// The row that held the view went away: there is nothing to hold.
		if (keys[top] !== before[this.#top]) this.#topEdge = this.#edge(top);
		this.#top = top;
		this.#anchor = placeOf(this.#anchor);
		if (this.#target) this.#target.index = placeOf(this.#target.index);
		const focused = placeOf(this.#focused);
		if (keys[focused] !== before[this.#focused]) this.#heir = nextOf(this.#focused, -1);
		this.#focused = focused;
		this.#unseen = nextOf(this.#unseen, Math.min(end, count));
		this.#firstUnread = nextOf(this.#firstUnread, Infinity);
		if (this.#selected) {
			this.#selected = [placeOrStart(this.#selected[0]), placeOrStart(this.#selected[1])];
		}
	}

	// --- The window -----------------------------------------------------------

	/** The distance of the top edge of a row from the end of the scroll. */
	#edge(index: number) {
		return this.#padding + this.#room + this.#sum(index, this.#keys.length);
	}

	/**
	 * The last row that starts at `distance` from the end of the scroll or above, and its top edge.
	 * The search goes up from the end, or from a row that an earlier search found.
	 */
	#rowAt(
		distance: number,
		[index, edge] = [this.#keys.length, this.#padding + this.#room]
	): [index: number, edge: number] {
		while (index > 0 && edge < distance) edge += this.#heights[--index];
		return [index, edge];
	}

	/** The rows in the viewport and in `margin` around it. */
	#range(margin: number): [from: number, to: number] {
		const last = this.#rowAt(this.#distance - margin);
		const first = this.#rowAt(this.#distance + this.#height + margin, last);
		const end = this.#keys.length - 1;
		return [Math.min(end, first[0]), Math.min(end, last[0])];
	}

	/** The last message whose start is in the viewport or above, by half a pixel or more. */
	#lastStarted() {
		return this.#range(-0.5)[1];
	}

	/** Moves the window to the viewport. Returns whether it moved. */
	#fit() {
		if (!this.#keys.length) return false;
		const { virtualized, overscan = DEFAULT_OVERSCAN } = this.options;
		const margin = virtualized === false ? Infinity : overscan;
		const [from, to] = this.#range(margin / 2);
		// The window stays while it holds half of the overscan: a scroll then renders in steps.
		if (from >= this.#from && to <= this.#to) return false;
		[this.#from, this.#to] = this.#range(margin);
		return true;
	}

	/** Renders again when the viewport came near the edge of the window. */
	#refresh() {
		if (this.#fit()) this.#version++;
	}

	/** The rows to render now. Called from a derived, which tracks `items` and `#version`. */
	view(items: readonly unknown[]): MessageListView {
		void this.#version;
		this.#sync(items);
		const count = this.#keys.length;
		const spaces: number[] = [];
		if (this.#to < 0 || this.#appended.length) this.#fit();
		let from = this.#from;
		let to = this.#to;
		if (this.#selected) {
			// A copy reads the page: the rows between the ends of the selection stay in it.
			const first = Math.min(from, this.#selected[0]);
			const last = Math.min(count - 1, Math.max(to, this.#selected[1]));
			if (last - first <= MAX_SELECTED) [from, to] = [first, last];
		}
		const indexes = range(from, to + 1);
		// The row with the focus stays too, or the focus goes to the body.
		const focused = this.#focused;
		if (focused >= 0 && focused < from) indexes.unshift(focused);
		else if (focused > to) indexes.push(focused);

		let next = 0;
		for (const index of indexes) {
			spaces.push(this.#sum(next, index));
			next = index + 1;
		}
		this.#tail = this.#sum(next, count);
		return { indexes, spaces };
	}

	/** The height of the rows from `from` to the one before `to`. */
	#sum(from: number, to: number): number {
		const count = this.#keys.length;
		// A run of more than half of the rows is the rest of the total.
		if (to - from > count / 2) {
			return Math.max(0, this.#total - this.#sum(0, from) - this.#sum(to, count));
		}
		let sum = 0;
		for (let index = from; index < to; index++) sum += this.#heights[index];
		return sum;
	}

	// --- The elements ---------------------------------------------------------

	connect(viewport: HTMLElement, tail: HTMLElement) {
		this.viewport = viewport;
		this.#tailElement = tail;
		const observer = (this.#observer = new ResizeObserver((entries) => this.#measure(entries)));
		observer.observe(viewport);
		for (const row of this.#rows.keys()) observer.observe(row);

		const document = viewport.ownerDocument;
		const controller = new AbortController();
		const { signal } = controller;
		const options = { passive: true, signal };
		viewport.addEventListener('scroll', () => this.#onScroll(), options);
		for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
			viewport.addEventListener(type, () => this.#stop(), options);
		}
		viewport.addEventListener('click', (event) => this.#onClick(event), { capture: true, signal });
		document.addEventListener('selectionchange', () => this.#onSelect(), { signal });
		// The user can scroll the page of the server before it hydrates.
		this.#onScroll();
		return () => {
			controller.abort();
			observer.disconnect();
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
			this.#stop();
			this.viewport = this.#tailElement = this.#observer = null;
		};
	}

	connectRow(element: Element, row: Row) {
		this.#rows.set(element, row);
		this.#observer?.observe(element);
		if (this.#arriving.size) untrack(() => this.#enter(element, row));
		return () => {
			this.#rows.delete(element);
			this.#observer?.unobserve(element);
		};
	}

	/**
	 * Whether the message whose row renders now came live. The row has its enter state from its first
	 * render: the list reads the layout before the paint, and a style that comes after that read
	 * would play the enter backwards first.
	 */
	arrives(index: number) {
		return this.#arriving.has(this.#keys[index]);
	}

	/** Follows the enter of a new message, and ends its state. */
	#enter(element: Element, row: Row) {
		if (!this.#arriving.delete(this.#keys[row.index])) return;
		const item = element.querySelector<HTMLElement>('[data-message-list-item]');
		if (!item) return;
		trackPhase(
			item,
			'enter',
			() => (row.starting = false),
			() => (row.entering = false)
		);
	}

	/** New sizes. The observer runs after the layout and before the paint. */
	#measure(entries: ResizeObserverEntry[]) {
		const viewport = this.viewport;
		// A list that is not displayed has no sizes.
		if (!viewport?.clientHeight) {
			this.#hidden = true;
			return;
		}
		/** The height that the viewport lost together with a change of its width. */
		let turned: number | undefined;
		for (const { target, borderBoxSize } of entries) {
			if (target === viewport) {
				const style = getComputedStyle(viewport);
				const content = getComputedStyle(this.#tailElement!.parentElement!);
				if (this.#width && this.#width !== viewport.clientWidth) {
					turned = this.#height - viewport.clientHeight;
				}
				this.#width = viewport.clientWidth;
				this.#height = viewport.clientHeight;
				this.#padding = pixels(style.paddingBottom) + pixels(content.paddingBottom);
				this.#scrollPadding = [pixels(style.scrollPaddingTop), pixels(style.scrollPaddingBottom)];
				continue;
			}
			const index = this.#indexOf(target);
			const key = this.#keys[index];
			if (key === undefined || !target.isConnected) continue;
			const height = borderBoxSize[0].blockSize;
			const change = height - this.#heights[index];
			this.#total += change;
			this.#heights[index] = height;
			// Older messages came into view, and the message after them can lose the line with its date:
			// the text below that line stays.
			if (index >= this.#top && index <= this.#joint) this.#topEdge += change;
			if (!this.#measured.has(key)) {
				this.#measured.add(key);
				this.#measuredTotal += height;
			}
		}
		this.#joint = -1;
		this.#layout();
		// The position of a list that was not displayed changed only here.
		if (this.#hidden) viewport.scrollTo({ top: -this.#distance, behavior: 'instant' });
		this.#hidden = false;
		this.#correct(turned);
		this.#checkStart();
		// New rows wait for the next frame: the observer cannot report them in this one.
		this.#frame ||= requestAnimationFrame(() => {
			this.#frame = 0;
			this.#refresh();
		});
	}

	/** Writes the space at the end: the rows that are not in the page, and the room. */
	#layout() {
		let room = 0;
		if (this.#anchor >= 0) {
			const below = this.#sum(this.#anchor, this.#keys.length) + this.#padding;
			room = Math.max(0, this.#height - this.#scrollPadding[0] - below);
			// The answer is longer than the viewport now. Its start stays in place, and the user
			// scrolls to follow it. A viewport that gets smaller, as for the keyboard of a phone,
			// is not that: the list follows the end then.
			const isLonger = below >= this.#roomHeight - this.#scrollPadding[0];
			if (!room && this.#room && isLonger) this.#follow(false);
		}
		this.#roomHeight = this.#height;
		this.#room = room;
		if (this.#tailElement) this.#tailElement.style.height = `${this.#tail + room}px`;
	}

	// --- The scroll position --------------------------------------------------

	/** The user holds the view, also at the end: a scroll, a text selection or a toggle. */
	get #held() {
		return this.#released || !!this.#selected || performance.now() < this.#toggledUntil;
	}

	get #threshold() {
		return this.options.threshold ?? DEFAULT_THRESHOLD;
	}

	/**
	 * The scroll distance from the end now. The browser rounds the position that it gets: a
	 * difference of less than a pixel is that rounding, and it must not add up token by token.
	 */
	#read(expected: number) {
		const viewport = this.viewport!;
		// A list that is not displayed has no position.
		if (!viewport.clientHeight) return expected;
		// A browser can scroll past the end.
		const distance = Math.max(0, -viewport.scrollTop);
		return Math.abs(distance - expected) < 1 ? expected : distance;
	}

	/** Moves the viewport now. */
	#jump(distance: number) {
		if (!this.viewport) return;
		distance = Math.max(0, distance);
		// At once, also on a viewport with `scroll-behavior: smooth`.
		this.viewport.scrollTo({ top: -distance, behavior: 'instant' });
		this.#distance = this.#read(distance);
		this.#locate();
	}

	/**
	 * Keeps the line at the top edge in place after a change below it. With no line inside the
	 * first visible row, the top edge of that row stays.
	 *
	 * `turned` comes with a new width, as when a phone turns: the height that the viewport lost.
	 * The text wraps again then, and the top edge stays, and not the end.
	 */
	#correct(turned?: number) {
		const target = this.#target;
		// A write of the position stops a smooth scroll: `#arrive` corrects the place at its end.
		if (target && this.#smooth) return this.#locate();
		if (target && target.index >= 0 && performance.now() < target.until) {
			return this.#jump(this.#place(target));
		}
		const edge = this.#edgeOfLine();
		const moved =
			(edge === null ? this.#edge(this.#top) - this.#topEdge : edge - this.#lineEdge) +
			(turned ?? 0);
		if (this.atBottom && !this.#held) {
			// The end can be near and not in view. New content would push it away.
			if (this.#distance && this.#distance <= this.#threshold) this.#jump(0);
			else this.#locate();
		} else if (Math.abs(moved) >= 0.5 && this.viewport) {
			// With a new width, the browser can have clamped the position already.
			const from = turned === undefined ? this.#read(this.#distance) : this.#distance;
			this.#jump(from + moved);
			// The end is not in view now, thus the list tells that there is more below.
			if (
				this.atBottom &&
				!this.#ending &&
				(this.#released || this.#selected) &&
				this.#distance > this.#threshold
			) {
				const paused = !this.#released;
				this.#follow(false);
				this.#paused = paused;
			}
		} else {
			this.#locate();
		}
	}

	/** Finds the first visible row. */
	#locate() {
		[this.#top, this.#topEdge] = this.#rowAt(this.#distance + this.#height);
		this.firstVisibleKey = this.#keys[this.#top];
		// While the list follows, the end stays in place: a stream then costs no read of the page.
		this.#line = !this.atBottom || this.#held ? this.#findLine() : null;
		const edge = this.#edgeOfLine();
		if (edge === null) this.#line = null;
		else this.#lineEdge = edge;
	}

	#findLine() {
		const viewport = this.viewport;
		const row = this.#rowElement(this.#top);
		// A row above the joint has no place yet: the row at the joint can have lost the line with its
		// date, and its height is the old one until the next measure. The top edge stays then. The
		// rows can be in the page before that measure.
		if (!viewport || !row || this.#top < this.#joint) return null;
		const top = viewport.getBoundingClientRect().top + viewport.clientTop;
		return findReadingLine(row, top, this.#line);
	}

	/** The distance of `#line` from the end of the scroll, or `null` when it left the page. */
	#edgeOfLine(): number | null {
		const index = this.#line ? this.#indexOf(this.#line.row) : -1;
		const below = index < 0 ? null : heightBelow(this.#line!);
		// The rows after this one come from their heights: a change in this row does not count.
		return below === null ? null : this.#edge(index + 1) + below;
	}

	#follow(on: boolean) {
		if (on) {
			this.#see(this.#keys.length);
		} else {
			this.#arriving.clear();
			if (this.#ending) this.#stop();
		}
		this.#released = this.#paused = false;
		if (on === this.atBottom) return;
		this.atBottom = on;
		this.options.onAtBottomChange?.(on);
	}

	#onScroll() {
		const viewport = this.viewport;
		if (!viewport?.clientHeight) return;
		const distance = this.#read(this.#distance);
		const moved = distance - this.#distance;
		// The event of a write of this class comes later: the position is known.
		if (!moved) return;
		this.#distance = distance;
		// Only a scroll up of the user stops the list: a smooth scroll to the end goes down in steps,
		// and WebKit can start it from an older place.
		const up = moved > 0 && !this.#ending;
		if (distance <= this.#threshold) {
			if (!this.#room) this.#anchor = -1;
			this.#follow(true);
		} else if (up) {
			this.#follow(false);
		}
		this.#released = up;
		// After a new width, and before its measure, the line is the one of the old layout.
		if (!this.#width || this.#width === viewport.clientWidth) this.#locate();
		if (this.unread) this.#see(Math.max(this.#unseen, this.#lastStarted() + 1));
		this.#refresh();
		this.#checkStart();
		if (this.#smooth && Math.abs(distance - this.#smooth.to) < 1) this.#arrive();
	}

	/** The user saw the messages before `index`. */
	#see(index: number) {
		this.#unseen = index;
		this.unread = this.#keys.length - index;
	}

	/** Runs after each render of `view`: the new rows are in the page. */
	settle() {
		const { items, streaming = false, anchor } = this.options;
		const appended = this.#appended;
		this.#appended = [];
		this.#isLive = true;
		const own = appended.findLast((index) => this.isOwn(items[index]));
		if (own !== undefined && anchor === 'start') this.#anchor = own;
		const page = this.viewport?.ownerDocument;
		// The focus of a message that went away is on the body now, unless the app moved it.
		if (this.#heir !== null && page?.activeElement === page?.body) {
			if (this.#isOther) this.viewport?.focus({ preventScroll: true });
			else this.#focus(this.#heir);
		}
		this.#heir = null;
		if (this.#isOther) {
			this.#isOther = false;
			this.scrollToLatest({ behavior: 'instant' });
		}
		this.#layout();
		this.#correct();
		if (own !== undefined) {
			this.#firstUnread = Infinity;
			this.scrollToLatest();
		} else if (!this.atBottom && appended[0] === this.#unseen) {
			this.#firstUnread = this.#unseen;
		}
		this.#see(this.atBottom ? items.length : this.#unseen);
		this.firstUnreadKey = this.#keys[this.#firstUnread];
		// A smooth scroll to the end brings the last rows later. A message that is far from the view
		// does not enter when the user scrolls to it.
		if (!this.atBottom) this.#arriving.clear();

		const finished = streaming ? [] : appended;
		// The message that grew until now is complete.
		if (this.#wasStreaming && (!streaming || appended.length)) {
			finished.unshift((appended[0] ?? items.length) - 1);
		}
		this.#announce(finished);
		this.#wasStreaming = streaming;
		this.#refresh();
		this.loading = !!this.#load;
		this.#checkStart();
	}

	/** Reads the complete messages of the others through the live region of the document. */
	#announce(indexes: number[]) {
		const { items, getAnnouncement } = this.options;
		const texts: string[] = [];
		for (const index of indexes) {
			const item = items[index];
			if (item === undefined || this.isOwn(item)) continue;
			let text = (getAnnouncement ? getAnnouncement(item) : this.#itemElement(index)?.innerText)
				?.replace(/\s+/g, ' ')
				.trim();
			if (!text) continue;
			if (text.length > MAX_ANNOUNCEMENT) {
				text = `${text.slice(0, MAX_ANNOUNCEMENT).replace(/\s\S*$/, '')}…`;
			}
			texts.push(text);
		}
		if (texts.length) announcePolite(texts.join(' '), this.viewport?.ownerDocument);
	}

	/** Asks for older messages when the start is less than a viewport away. */
	#checkStart() {
		const { onReachStart } = this.options;
		if (!onReachStart || this.#load || !this.#measured.size) return;
		if (this.#distance + this.#height * 2 < this.#edge(0)) return;
		const load = (this.#load = {});
		this.loading = true;
		// Not in the middle of a render or of a measure.
		queueMicrotask(() => {
			const result = onReachStart();
			// Older messages end the load (see `#move`). A promise with no new message does it
			// too, and the next scroll asks again. The messages of one load can start the next one
			// before the promise of the first ends.
			if (result) {
				void Promise.resolve(result).finally(() => {
					if (load !== this.#load) return;
					this.#load = null;
					this.loading = false;
				});
			}
		});
	}

	// --- The actions ----------------------------------------------------------

	#behavior(behavior: 'smooth' | 'instant' = 'smooth') {
		return !this.viewport!.clientHeight || matchMedia('(prefers-reduced-motion: reduce)').matches
			? 'instant'
			: behavior;
	}

	/** A smooth scroll to the end is on its way. */
	get #ending() {
		return !!this.#smooth && !this.#target;
	}

	/** Ends a smooth scroll, and changes the target. */
	#stop(target: Target | null = null) {
		clearTimeout(this.#smooth?.timer);
		this.#smooth = null;
		this.#target = target;
	}

	/** Makes a smooth scroll. The function that it returns starts it, if nothing stopped it. */
	#glide(to: number) {
		const smooth = { to, timer: setTimeout(() => this.#arrive(), TARGET_TIME) };
		this.#smooth = smooth;
		return () => {
			if (this.#smooth === smooth) this.viewport?.scrollTo({ top: -to, behavior: 'smooth' });
		};
	}

	/** Puts the target, or the end, in its place: the list can have grown in a smooth scroll. */
	#arrive() {
		const target = this.#target;
		this.#stop(target);
		if (target) {
			if (target.index < 0) return;
			target.until = performance.now() + TARGET_TIME;
		}
		this.#jump(target ? this.#place(target) : 0);
		this.#refresh();
	}

	scrollToLatest = ({ behavior }: { behavior?: 'smooth' | 'instant' } = {}) => {
		const viewport = this.viewport;
		if (!viewport) return;
		this.#stop();
		this.#follow(true);
		if (this.#behavior(behavior) === 'instant') return this.#arrive();
		const start = this.#glide(0);
		// A smooth scroll over many messages shows only empty space: it starts near the end. The
		// rows there come first. WebKit stops a smooth scroll when they come in the middle of it.
		const near = this.#height * 2;
		if (-viewport.scrollTop > near) {
			this.#jump(near);
			requestAnimationFrame(start);
		} else {
			start();
		}
		this.#refresh();
	};

	scrollToMessage = (key: MessageKey, options: ScrollToMessageOptions = {}) => {
		const { align = 'start', behavior, focus = false } = options;
		let index = this.#keys.indexOf(key);
		const { items } = this.options;
		if (index < 0 && items.length === this.#keys.length) {
			// A message that is not in the page can get another key with no `#move`.
			this.#move(items);
			index = this.#keys.indexOf(key);
		}
		if (index < 0 || !this.viewport) return false;
		const target = { index, align, until: 0 };
		const distance = this.#place(target);
		const rendered = index >= this.#from && index <= this.#to;
		// By distance: with `virtualized={false}`, each message is in the page.
		const near = Math.abs(distance - this.#distance) <= this.#height * 3;
		this.#stop(target);
		this.#follow(distance <= this.#threshold);
		if (rendered && this.#behavior(behavior ?? (near ? 'smooth' : 'instant')) === 'smooth') {
			this.#glide(Math.max(0, distance))();
		} else {
			this.#arrive();
		}
		if (focus) this.#focus(index);
		return true;
	};

	/** The scroll distance that puts a row in its place. */
	#place({ index, align }: Target): number {
		const edge = this.#edge(index);
		const [before, after] = this.#scrollPadding;
		const start = edge + before - this.#height;
		const end = edge - this.#heights[index] - after;
		if (align === 'start') return start;
		if (align === 'end') return end;
		if (align === 'center') return (start + end) / 2;
		// The nearest edge. A row that is longer than the viewport shows its start.
		if (start > end || this.#distance < start) return start;
		return Math.min(this.#distance, end);
	}

	// --- The user -------------------------------------------------------------

	#indexOf(row: Element): number {
		return this.#rows.get(row)?.index ?? -1;
	}

	#rowElement(index: number): Element | undefined {
		for (const row of this.#rows.keys()) if (this.#indexOf(row) === index) return row;
	}

	/** The index of the row that holds a node of the page, or -1. */
	#rowOf(node: Node | null | undefined): number {
		const element = node instanceof Element ? node : node?.parentElement;
		const row = element?.closest('[data-message-list-row]');
		return row ? this.#indexOf(row) : -1;
	}

	#itemElement(index: number) {
		return this.#rowElement(index)?.querySelector<HTMLElement>('[data-message-list-item]');
	}

	/**
	 * Gives the focus to a message, which can come into the page with the next render. -1 is the
	 * last one.
	 */
	#focus(index: number, options?: { focusVisible: true }) {
		const key = this.#keys.at(index)!;
		void tick().then(() => {
			this.#itemElement(this.#keys.indexOf(key))?.focus({ preventScroll: true, ...options });
		});
	}

	/** Follows the focus: the row that has it stays in the page. */
	focusChanged(target: EventTarget | null) {
		this.#focused = this.#rowOf(target as Node | null);
	}

	/**
	 * A press on a disclosure in a message, such as `Reasoning.Trigger`: the view holds its place,
	 * thus the trigger stays under the pointer while its panel opens or closes.
	 */
	#onClick(event: Event) {
		if (!(event.target as Element).closest('[aria-expanded], summary')) return;
		this.#toggledUntil = performance.now() + TOGGLE_TIME;
		// Before the panel changes.
		this.#locate();
		setTimeout(() => {
			if (this.viewport && !this.#held) this.#follow(this.#distance <= this.#threshold);
		}, TOGGLE_TIME + 20);
	}

	/** The list does not follow while the user selects text: the text must not move. */
	#onSelect() {
		const selection = this.viewport?.ownerDocument.getSelection();
		const before = this.#selected;
		const anchor = this.#rowOf(selection?.anchorNode);
		const focus = this.#rowOf(selection?.focusNode);
		const isInRows = !selection?.isCollapsed && anchor >= 0 && focus >= 0;
		const next = isInRows ? ([Math.min(anchor, focus), Math.max(anchor, focus)] as const) : null;
		this.#selected = next;
		if (next && !before) this.#locate();
		if (before && !next && (this.atBottom || this.#paused)) this.scrollToLatest();
	}

	/** `PageUp`, `PageDown`, `Home` and `End` move between messages, as in the feed pattern. */
	onKeydown(event: KeyboardEvent) {
		const { key } = event;
		const target = event.target as HTMLElement;
		if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
		const step = key === 'PageUp' ? -1 : key === 'PageDown' ? 1 : 0;
		if (event.shiftKey || (!step && key !== 'Home' && key !== 'End')) return;
		// A text field in a message uses these keys.
		if (target.isContentEditable || target.closest('input, textarea, select')) return;
		// A part of a message that scrolls, such as the text of a reasoning, scrolls to its end first.
		const { scrollTop, scrollHeight, clientHeight } = target;
		const rest = step < 0 || key === 'Home' ? scrollTop : scrollHeight - clientHeight - scrollTop;
		if (
			rest > 1 &&
			target !== this.viewport &&
			/auto|scroll/.test(getComputedStyle(target).overflowY)
		) {
			return;
		}

		const last = this.#keys.length - 1;
		const end = this.#distance + this.#height;
		let index = key === 'Home' ? 0 : last;
		if (step) {
			const focused = this.#rowOf(target);
			if (focused >= 0) {
				const edge = this.#edge(focused);
				const height = this.#heights[focused];
				const hidden = step > 0 ? this.#distance - (edge - height) : edge - end;
				// A long message: the browser scrolls to the rest of it first.
				if (hidden > 1 && height > this.#height) return;
				index = focused + step;
			} else if (step < 0) {
				index = Math.max(this.#top, this.#lastStarted());
			} else {
				// The first message whose start is in the viewport.
				index = Math.min(last, this.#topEdge > end + 1 ? this.#top + 1 : this.#top);
			}
		}
		if (index < 0 || index > last) return;
		event.preventDefault();
		if (key === 'End') {
			this.scrollToLatest({ behavior: 'instant' });
		} else {
			// Up shows the end of a long message, and down shows its start.
			const isLong = this.#heights[index] > this.#height;
			const align = !step ? 'start' : step < 0 && isLong ? 'end' : 'nearest';
			this.scrollToMessage(this.#keys[index], { align, behavior: 'instant' });
		}
		// Firefox shows no focus ring for a focus from a script, unless it gets the option.
		this.#focus(index, { focusVisible: true });
	}
}
