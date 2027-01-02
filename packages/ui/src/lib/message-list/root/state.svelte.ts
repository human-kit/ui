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
	atBottom = $state(true);
	unread = $state(0);
	firstUnreadKey = $state.raw<MessageKey>();
	/** Written only when another message gets to the top edge. */
	firstVisibleKey = $state.raw<MessageKey>();
	/** `#loading`, for the page: `#sync` runs in a derived, and it can write no signal. */
	loading = $state(false);
	/** Changes when `view` must run again for another reason than new messages. */
	#version = $state(0);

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
	#anchor: MessageKey | null = null;

	/** The scroll distance from the end, and the sizes of the viewport. */
	#distance = 0;
	#height = DEFAULT_VIEWPORT;
	#padding = 0;
	#scrollPadding: readonly [number, number] = [0, 0];

	// The first visible row, and the distance of its top edge from the end of the scroll.
	#top = 0;
	#topEdge = 0;
	/** The line at the top edge, inside that row, while the list does not follow. */
	#line: (ReadingLine & { edge: number }) | null = null;
	/** The list is not displayed, as in a tab that is closed. */
	#hidden = false;
	/** The width of the viewport at its last measure. */
	#width = 0;
	/** The height of the viewport for which `#room` was computed. */
	#roomHeight = 0;

	/** The index of the message that was the oldest one until older ones came, up to their measure. */
	#joint = -1;

	#appended: number[] = [];
	/** The messages before some of them went away, until `settle` counts the unread ones again. */
	#before: MessageKey[] | null = null;
	/** The messages that came live, until their rows are in the page. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #arriving = new Set<MessageKey>();
	/** Another conversation came: it starts at its end. */
	#isOther = false;
	#settled: 'no' | 'empty' | 'yes' = 'no';
	#wasStreaming = false;
	#focused: MessageKey | null = null;
	/** The message that had the focus before the last render. */
	#lost: MessageKey | null = null;
	#selected: readonly [number, number] | null = null;
	/** Only the text selection stopped the list: it follows again when the selection goes. */
	#paused = false;
	#toggledUntil = 0;
	/** The user scrolled up, also by less than the threshold: a new token must not pull back. */
	#released = false;
	#target: { key: MessageKey; align: MessageAlign; until: number } | null = null;
	/** A smooth scroll to a message is on its way to the distance `to`. */
	#seek: {
		key: MessageKey;
		align: MessageAlign;
		to: number;
		timer: ReturnType<typeof setTimeout>;
	} | null = null;
	/** A smooth scroll to the end is on its way. The timer ends one that the browser stopped. */
	#ending: ReturnType<typeof setTimeout> | 0 = 0;
	#loading = false;
	#loads = 0;
	#frame = 0;

	// --- The messages ---------------------------------------------------------

	keyOf(item: unknown): MessageKey {
		const { getItemKey } = this.options;
		return getItemKey ? getItemKey(item) : (item as { id: MessageKey }).id;
	}

	isOwn(item: unknown) {
		return this.options.isOwn?.(item) ?? false;
	}

	#estimate() {
		return (
			this.options.estimatedHeight ??
			(this.#measured.size ? this.#measuredTotal / this.#measured.size : DEFAULT_HEIGHT)
		);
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
		const keyAt = (index: number) => this.keyOf(items[index]);

		let added = 0;
		if (before) {
			while (added < count && keyAt(added) !== this.#keys[0]) added++;
			const isSame = (index: number) =>
				added + index < count && keyAt(added + index) === this.#keys[index];
			let index = this.#from;
			while (index <= this.#to && isSame(index)) index++;
			if (index <= this.#to || !isSame(before - 1)) return this.#rebuild(items);
		}

		const estimate = this.#estimate();
		const fill = (from: number, to: number) => {
			this.#total += estimate * (to - from);
			const keys: MessageKey[] = [];
			for (let index = from; index < to; index++) keys.push(keyAt(index));
			return [keys, new Array<number>(to - from).fill(estimate)] as const;
		};
		if (added) {
			const [keys, heights] = fill(0, added);
			this.#joint = added;
			// The user went to the oldest message, and it is not at the start now.
			if (this.#target?.key === this.#keys[0]) this.#target = null;
			this.#keys = keys.concat(this.#keys);
			this.#heights = heights.concat(this.#heights);
			this.#top += added;
			this.#from += added;
			this.#to += added;
			if (this.#selected) {
				this.#selected = [this.#selected[0] + added, this.#selected[1] + added];
			}
			this.#loading = false;
		}
		const known = before + added;
		if (count > known) {
			const [keys, heights] = fill(known, count);
			this.#keys = this.#keys.concat(keys);
			this.#heights = this.#heights.concat(heights);
			for (let index = known; before && index < count; index++) this.#appended.push(index);
			this.#fit();
		}
	}

	/** Messages went away, or moved: each one that stays keeps its height. */
	#rebuild(items: readonly unknown[]) {
		const before = this.#keys;
		this.#before ??= before;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const known = new Map(before.map((key, index) => [key, this.#heights[index]]));
		const top = before[this.#top];
		const estimate = this.#estimate();
		const keys = (this.#keys = Array.from(items, (item) => this.keyOf(item)));
		this.#heights = keys.map((key) => known.get(key) ?? estimate);
		this.#total = this.#heights.reduce((sum, height) => sum + height, 0);
		// The messages after the last one that stays are new. A key that changed (a message that got
		// the id of the server) is not a new message.
		let last = keys.length;
		while (last > 0 && !known.has(keys[last - 1])) last--;
		this.#isOther = !last;
		const added = last ? Math.min(keys.length - last, keys.length - before.length) : 0;
		this.#appended = [];
		for (let index = keys.length - added; index < keys.length; index++) this.#appended.push(index);
		if (this.#anchor !== null) this.#anchor = this.#keyNow(before, this.#anchor) ?? null;
		const index = keys.indexOf(top);
		this.#top = Math.max(0, index);
		// The row that held the view went away: there is nothing to hold.
		if (index < 0) this.#topEdge = this.#edge(0);
		// A message that goes away while older ones load is not their arrival.
		if (keys[0] !== before[0]) this.#loading = false;
		this.#to = this.#joint = -1;
	}

	/**
	 * The key that a message of `before` has now. A new key in its place is its own: the message got
	 * the id of the server. The search starts at the end, where such a message is.
	 */
	#keyNow(before: MessageKey[], key: MessageKey): MessageKey | undefined {
		if (this.#keys.lastIndexOf(key) >= 0) return key;
		const took = this.#keys[before.lastIndexOf(key)];
		return before.includes(took) ? undefined : took;
	}

	// --- The window -----------------------------------------------------------

	/** The distance of the top edge of a row from the end of the scroll. */
	#edge(index: number) {
		return this.#padding + this.#room + this.#sum(index, this.#keys.length);
	}

	/** The rows in the viewport and in `margin` around it. */
	#range(margin: number): [number, number] {
		let index = this.#keys.length - 1;
		if (this.options.virtualized === false) return [0, index];
		let edge = this.#padding + this.#room;
		while (index > 0 && edge + this.#heights[index] <= this.#distance - margin) {
			edge += this.#heights[index--];
		}
		const to = index;
		while (index > 0 && edge + this.#heights[index] < this.#distance + this.#height + margin) {
			edge += this.#heights[index--];
		}
		return [index, to];
	}

	/** Moves the window to the viewport. Returns whether it moved. */
	#fit() {
		if (!this.#keys.length) return false;
		const overscan = this.options.overscan ?? DEFAULT_OVERSCAN;
		const [from, to] = this.#range(overscan / 2);
		// The window stays while it holds half of the overscan: a scroll then renders in steps.
		if (from >= this.#from && to <= this.#to) return false;
		[this.#from, this.#to] = this.#range(overscan);
		return true;
	}

	/** Renders again when the viewport came near the edge of the window. */
	#refresh() {
		if (this.#fit()) this.#version++;
	}

	/** The rows to render now. Called from a derived, which tracks `items` and `#version`. */
	view(items: readonly unknown[]): MessageListView {
		void this.#version;
		this.#lost = this.#focused;
		this.#sync(items);
		const count = this.#keys.length;
		const indexes: number[] = [];
		const spaces: number[] = [];
		if (this.#to < 0) this.#fit();
		let from = this.#from;
		let to = count ? this.#to : -1;
		if (this.#selected && count) {
			// A copy reads the page: the rows between the ends of the selection stay in it.
			const first = Math.min(from, this.#selected[0]);
			const last = Math.min(count - 1, Math.max(to, this.#selected[1]));
			if (last - first <= MAX_SELECTED) [from, to] = [first, last];
		}
		for (let index = from; index <= to; index++) indexes.push(index);
		// The row with the focus stays too, or the focus goes to the body.
		const focused = this.#focused === null ? -1 : this.#keys.indexOf(this.#focused);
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
		const release = () => {
			this.#target = null;
			this.#stopEnding();
			this.#stopSeek();
		};
		viewport.addEventListener('scroll', () => this.#onScroll(), { passive: true, signal });
		viewport.addEventListener('wheel', release, { passive: true, signal });
		viewport.addEventListener('touchstart', release, { passive: true, signal });
		viewport.addEventListener('pointerdown', release, { passive: true, signal });
		viewport.addEventListener('keydown', release, { signal });
		viewport.addEventListener('click', (event) => this.#onClick(event), { capture: true, signal });
		document.addEventListener('selectionchange', () => this.#onSelect(), { signal });
		// The user can scroll the page of the server before it hydrates.
		this.#onScroll();
		return () => {
			controller.abort();
			observer.disconnect();
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
			this.#stopSeek();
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
		if (this.#settled === 'empty') return this.#keys.length <= 2;
		return (
			this.#settled === 'yes' &&
			(this.#appended.includes(index) || this.#arriving.has(this.#keys[index]))
		);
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
			const index = this.#rows.get(target)?.index;
			const key = index === undefined ? undefined : this.#keys[index];
			if (index === undefined || key === undefined || !target.isConnected) continue;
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
		const anchor = this.#anchor === null ? -1 : this.#keys.indexOf(this.#anchor);
		if (anchor >= 0) {
			const below = this.#sum(anchor, this.#keys.length) + this.#padding;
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
		// A write of the position stops a smooth scroll: `#arrive` corrects the place at its end.
		if (this.#seek) return this.#locate();
		const target = this.#target;
		if (target && performance.now() < target.until) {
			const index = this.#keys.indexOf(target.key);
			if (index >= 0) return this.#jump(this.#place(index, target.align));
		}
		const line = this.#line && this.#edgeOfLine(this.#line);
		const moved = line === null ? this.#edge(this.#top) - this.#topEdge : line - this.#line!.edge;
		if (this.atBottom && !this.#held) {
			// The end can be near and not in view. New content would push it away.
			if (this.#distance && this.#distance <= this.#threshold) this.#jump(0);
			else this.#locate();
		} else if (Math.abs(moved + (turned ?? 0)) >= 0.5 && this.viewport) {
			// With a new width, the browser can have clamped the position already.
			const from = turned === undefined ? this.#read(this.#distance) : this.#distance;
			this.#jump(from + moved + (turned ?? 0));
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
		const end = this.#distance + this.#height;
		let index = this.#keys.length;
		let edge = this.#padding + this.#room;
		while (index > 0 && edge < end) edge += this.#heights[--index];
		this.#top = index;
		this.#topEdge = edge;
		this.firstVisibleKey = this.#keys[index];
		// While the list follows, the end stays in place: a stream then costs no read of the page.
		this.#line = !this.atBottom || this.#held ? this.#findLine(index) : null;
	}

	#findLine(index: number) {
		const viewport = this.viewport;
		// A row above the joint has no place yet: the row at the joint can have lost the line with its
		// date, and its height is the old one until the next measure. The top edge stays then. The
		// rows can be in the page before that measure.
		if (!viewport || index < this.#joint) return null;
		const top = viewport.getBoundingClientRect().top + viewport.clientTop;
		for (const [element, row] of this.#rows) {
			if (row.index !== index) continue;
			const line = findReadingLine(element, top, this.#line);
			const edge = line && this.#edgeOfLine(line);
			return line && edge !== null ? { ...line, edge } : null;
		}
		return null;
	}

	/** The distance of a line from the end of the scroll, or `null` when it left the page. */
	#edgeOfLine(line: ReadingLine): number | null {
		const index = this.#rows.get(line.row)?.index;
		const below = index === undefined ? null : heightBelow(line);
		// The rows after this one come from their heights: a change in this row does not count.
		return below === null ? null : this.#edge(index! + 1) + below;
	}

	#follow(on: boolean) {
		if (on) {
			this.unread = 0;
		} else {
			this.#arriving.clear();
			this.#stopEnding();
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
			if (!this.#room) this.#anchor = null;
			if (!distance) this.#stopEnding();
			this.#follow(true);
		} else if (up) {
			this.#follow(false);
		}
		this.#released = up;
		// After a new width, and before its measure, the line is the one of the old layout.
		if (!this.#width || this.#width === viewport.clientWidth) this.#locate();
		if (this.unread) this.unread = Math.min(this.unread, this.#countBelow());
		this.#refresh();
		this.#checkStart();
		if (this.#seek && Math.abs(distance - this.#seek.to) < 1) this.#arrive();
	}

	/** The number of messages whose start is below the viewport. */
	#countBelow() {
		let count = 0;
		let edge = this.#padding + this.#room;
		for (let i = this.#keys.length - 1; i >= 0; i--) {
			edge += this.#heights[i];
			if (edge > this.#distance) break;
			count++;
		}
		return count;
	}

	/** Runs after each render of `view`: the new rows are in the page. */
	settle() {
		const { items, streaming = false, anchor } = this.options;
		const count = items.length;
		// The first message of an empty chat is a new one. A long list that comes to an empty chat
		// is its history.
		if (this.#settled === 'empty' && count && count <= 2) {
			this.#appended = Array.from({ length: count }, (_, index) => index);
		} else if (this.#settled !== 'yes') {
			this.#appended = [];
		}
		this.#settled = count ? 'yes' : 'empty';
		const appended = this.#appended;
		this.#appended = [];
		const before = this.#before ?? [];
		this.#before = null;
		const lost = this.#lost;
		this.#lost = null;
		const page = this.viewport?.ownerDocument;
		// The focus of a message that went away is on the body now, unless the app moved it.
		if (lost !== null && !this.#keys.includes(lost) && page?.activeElement === page?.body) {
			const from = before.slice(before.indexOf(lost));
			const next = from.find((key) => this.#keyNow(before, key) !== undefined);
			if (this.#isOther) this.viewport?.focus({ preventScroll: true });
			else this.#focus(this.#keys.indexOf(this.#keyNow(before, next!)!));
		}
		const first = before.indexOf(this.firstUnreadKey!);
		if (first >= 0) {
			const left = before.slice(first).map((key) => this.#keyNow(before, key));
			const seen = left.length - this.unread;
			this.unread = left.filter((key, i) => key !== undefined && i >= seen).length;
			this.firstUnreadKey = left.find((key) => key !== undefined);
		}

		const own = appended.findLast((index) => this.isOwn(items[index]));
		if (own !== undefined && anchor === 'start') this.#anchor = this.#keys[own];
		if (this.#isOther) {
			this.#isOther = false;
			this.#anchor = this.#target = null;
			this.#stopSeek();
			this.firstUnreadKey = undefined;
			this.#follow(true);
			this.#jump(0);
		}
		this.#layout();
		this.#correct();
		if (own !== undefined) {
			this.firstUnreadKey = undefined;
			this.scrollToLatest();
		} else if (!this.atBottom && appended.length) {
			if (!this.unread) this.firstUnreadKey = this.#keys[appended[0]];
			this.unread += appended.length;
		}
		for (const index of appended) this.#arriving.add(this.#keys[index]);
		if (appended.length) for (const [element, row] of this.#rows) this.#enter(element, row);
		// A smooth scroll to the end brings the last rows later. A message that is far from the view
		// does not enter when the user scrolls to it.
		if (!this.atBottom) this.#arriving.clear();

		const finished = streaming ? [] : appended;
		// The message that grew until now is complete.
		if (this.#wasStreaming && (!streaming || appended.length)) {
			finished.unshift((appended[0] ?? count) - 1);
		}
		this.#announce(finished);
		this.#wasStreaming = streaming;
		this.#refresh();
		this.loading = this.#loading;
		this.#checkStart();
	}

	/** Reads the complete messages of the others through the live region of the document. */
	#announce(indexes: number[]) {
		const { items, getAnnouncement } = this.options;
		const texts: string[] = [];
		for (const index of indexes) {
			const item = items[index];
			if (item === undefined || this.isOwn(item)) continue;
			let text = getAnnouncement ? getAnnouncement(item) : this.#itemElement(index)?.innerText;
			text = text?.replace(/\s+/g, ' ').trim();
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
		if (!onReachStart || this.#loading || !this.#measured.size) return;
		if (this.#distance + this.#height * 2 < this.#edge(0)) return;
		this.loading = this.#loading = true;
		const load = ++this.#loads;
		// Not in the middle of a render or of a measure.
		queueMicrotask(() => {
			const result = onReachStart();
			// Older messages set the flag back (see `#sync`). A promise with no new message does it
			// too, and the next scroll asks again. The messages of one load can start the next one
			// before the promise of the first ends.
			if (result) {
				void Promise.resolve(result).finally(() => {
					if (load === this.#loads) this.loading = this.#loading = false;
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

	#stopEnding() {
		clearTimeout(this.#ending);
		this.#ending = 0;
	}

	#stopSeek() {
		if (this.#seek) clearTimeout(this.#seek.timer);
		this.#seek = null;
	}

	/** The end of a smooth scroll to a message: the list can have grown while it moved. */
	#arrive() {
		if (!this.#seek) return;
		const { key, align } = this.#seek;
		this.#stopSeek();
		const index = this.#keys.indexOf(key);
		if (index < 0) return;
		this.#target = { key, align, until: performance.now() + TARGET_TIME };
		this.#jump(this.#place(index, align));
		this.#refresh();
	}

	scrollToLatest = ({ behavior }: { behavior?: 'smooth' | 'instant' } = {}) => {
		const viewport = this.viewport;
		if (!viewport) return;
		this.#target = null;
		this.#stopEnding();
		this.#stopSeek();
		this.#follow(true);
		if (this.#behavior(behavior) === 'instant') {
			this.#jump(0);
		} else {
			const ending = (this.#ending = setTimeout(() => {
				this.#ending = 0;
				this.#jump(0);
			}, TARGET_TIME));
			const start = () => {
				if (this.#ending === ending) viewport.scrollTo({ top: 0, behavior: 'smooth' });
			};
			// A smooth scroll over many messages shows only empty space: it starts near the end. The
			// rows there come first. WebKit stops a smooth scroll when they come in the middle of it.
			const near = this.#height * 2;
			if (-viewport.scrollTop > near) {
				this.#jump(near);
				requestAnimationFrame(start);
			} else {
				start();
			}
		}
		this.#refresh();
	};

	scrollToMessage = (key: MessageKey, options: ScrollToMessageOptions = {}) => {
		const { align = 'start', behavior, focus = false } = options;
		let index = this.#keys.indexOf(key);
		const { items } = this.options;
		if (index < 0 && items.length === this.#keys.length) {
			// A message that is not in the page can get another key with no `#rebuild`.
			this.#rebuild(items);
			index = this.#keys.indexOf(key);
		}
		if (index < 0 || !this.viewport) return false;
		const distance = this.#place(index, align);
		const rendered = index >= this.#from && index <= this.#to;
		// By distance: with `virtualized={false}`, each message is in the page.
		const near = Math.abs(distance - this.#distance) <= this.#height * 3;
		this.#stopEnding();
		this.#stopSeek();
		this.#follow(distance <= this.#threshold);
		if (rendered && this.#behavior(behavior ?? (near ? 'smooth' : 'instant')) === 'smooth') {
			this.#target = null;
			const to = Math.max(0, distance);
			const timer = setTimeout(() => this.#arrive(), TARGET_TIME);
			this.#seek = { key, align, to, timer };
			this.viewport.scrollTo({ top: -to, behavior: 'smooth' });
		} else {
			this.#target = { key, align, until: performance.now() + TARGET_TIME };
			this.#jump(distance);
			this.#refresh();
		}
		if (focus) this.#focus(index);
		return true;
	};

	/** The scroll distance that puts a row in its place. */
	#place(index: number, align: MessageAlign): number {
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

	/** The index of the row that holds a node of the page, or -1. */
	#rowOf(node: Node | null): number {
		const element = node instanceof Element ? node : node?.parentElement;
		const row = element?.closest('[data-message-list-row]');
		return (row && this.#rows.get(row)?.index) ?? -1;
	}

	#itemElement(index: number): HTMLElement | null {
		for (const [element, row] of this.#rows) {
			if (row.index === index) return element.querySelector('[data-message-list-item]');
		}
		return null;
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
		const index = this.#rowOf(target as Node | null);
		this.#focused = index < 0 ? null : this.#keys[index];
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
		let next: readonly [number, number] | null = null;
		if (selection && !selection.isCollapsed) {
			const a = this.#rowOf(selection.anchorNode);
			const b = this.#rowOf(selection.focusNode);
			if (a >= 0 && b >= 0) next = a < b ? [a, b] : [b, a];
		}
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
				index = Math.max(this.#top, last - this.#countBelow());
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
