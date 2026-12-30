<script lang="ts">
	import { tick, untrack } from 'svelte';
	import {
		SORTABLE_CANCELLED,
		SORTABLE_DROPPED,
		SORTABLE_HANDLE,
		SORTABLE_HANDLE_LABEL,
		SORTABLE_INSTRUCTIONS,
		SORTABLE_ITEM_ROLE,
		SORTABLE_MOVED,
		SORTABLE_PICKED_UP,
		SORTABLE_POSITION,
		SORTABLE_POSITION_IN_LIST,
		localize
	} from '../../internal/localized-strings.js';
	import { suppressClick, swallowClickAtRelease } from '../../internal/drag/release-click.js';
	import { isRtl } from '../../internal/rtl.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import {
		focusWithModality,
		getInteractionModality,
		type InputModality
	} from '../../primitives/input-modality.js';
	import { announcePolite } from '../../primitives/live-announcer.js';
	import type { SortableRootProps } from '../types.js';
	import {
		ITEM_DRAGGING,
		ITEM_DROP_AFTER,
		ITEM_DROP_BEFORE,
		ITEM_PLACEHOLDER,
		setSortableRootContext,
		type SortableAnnouncementDetails,
		type SortableAnnouncementType,
		type SortableDragState,
		type SortableItemPart,
		type SortableItemRegistration,
		type SortableKey,
		type SortableListPart,
		type SortableListRegistration,
		type SortableMoveReason,
		type SortablePosition,
		type SortableShift,
		type SortableRootPart
	} from './context.js';
	import {
		compareDocumentOrder,
		getContentRect,
		getEdgeScrollSpeed,
		getIndicatorGeometry,
		getInsertionIndex,
		getLayoutRect,
		getOverlapArea,
		getRectDistance,
		isNestedControl,
		isPointerPastEnd,
		isTextEntryTarget,
		type SortablePoint,
		type SortableRect
	} from './sortable-utils.js';
	import {
		alignment,
		getLines,
		getWrappedIndex,
		insertAt,
		wrapItems,
		type SortableLine,
		type SortableWrap
	} from './sortable-wrap.js';

	/**
	 * Sortable.Root — the drag, the keyboard and the announcements of one or more lists.
	 *
	 * The data is yours. The root reports a move in `onMove`, and it writes the move into the
	 * `items` of the lists only when they are bound. The root moves nothing in the document during
	 * a drag. It gives each item the distance to the place where the drop puts it, in
	 * `--sortable-shift` (and `-x`, `-y`), and you move the items with CSS. The root measures the
	 * items one time at the pick-up, and it finds the target in those rects: an item that moves
	 * does not change the target. A scroll moves the rects by the distance of the scroll.
	 */
	const generatedId = $props.id();

	let {
		id: idProp,
		onMove,
		onDragStart,
		onDragEnd,
		controlledItems = false,
		disabled = false,
		dragThreshold = 5,
		touchDelay = 250,
		autoScroll = true,
		haptics = false,
		dropAnimation = false,
		instructions,
		getAnnouncement,
		children,
		class: className = '',
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: SortableRootProps = $props();

	const localeStore = getLocaleContext()?.locale;
	const locale = $derived($localeStore);

	const instanceId = untrack(() => idProp) ?? generatedId;
	const rootId = `sortable-${instanceId}`;
	const instructionsId = `${rootId}-instructions`;

	let rootRef: HTMLDivElement | null = $state(null);

	$effect(() => {
		element = rootRef;
	});

	// --- Registry -----------------------------------------------------------------------------

	// Not reactive on purpose: the parts read the drag state, never the registry.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see above.
	const lists = new Map<SortableKey, SortableListRegistration>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- `overlayCount` is the reactive part.
	const overlays = new Set<() => HTMLElement | null>();
	let overlayCount = $state(0);

	function getLists(): SortableListRegistration[] {
		const connected: Array<{ list: SortableListRegistration; node: HTMLElement }> = [];
		for (const list of lists.values()) {
			const node = list.element();
			if (node?.isConnected) connected.push({ list, node });
		}
		connected.sort((a, b) => compareDocumentOrder(a.node, b.node));
		return connected.map((entry) => entry.list);
	}

	type Located = {
		list: SortableListRegistration;
		item: SortableItemRegistration;
		index: number;
	};

	function locate(itemId: SortableKey): Located | null {
		for (const list of lists.values()) {
			const item = list.getItem(itemId);
			if (!item) continue;
			return { list, item, index: Math.max(0, list.getItems().indexOf(item)) };
		}
		return null;
	}

	/** The items of a list without the item of the drag: the items a drop counts. */
	function othersOf(list: SortableListRegistration, itemId: SortableKey) {
		return list.getItems().filter((item) => item.id !== itemId);
	}

	function canDropInto(list: SortableListRegistration, located: Located): boolean {
		if (list.disabled) return false;
		// A list always takes its own items back: a reorder is never a new item.
		if (list.id === located.list.id) return true;
		if (list.maxItems !== undefined && othersOf(list, located.item.id).length >= list.maxItems) {
			return false;
		}
		return list.accepts({
			id: located.item.id,
			type: located.item.type,
			listId: located.list.id
		});
	}

	// --- State --------------------------------------------------------------------------------

	let drag: SortableDragState | null = $state.raw(null);

	type MeasuredList = {
		list: SortableListRegistration;
		node: HTMLElement;
		rect: SortableRect;
		content: SortableRect;
		rtl: boolean;
		accepts: boolean;
		/** The `gap` of the list along its axis. */
		gap: number;
		/** The layout of a horizontal list whose items are on more than one line, else null. */
		wrap: SortableWrap | null;
		scroll: SortablePoint;
		items: Array<{ id: SortableKey; rect: SortableRect }>;
		/** The ids of `items`, for `getReach`. */
		known?: Set<SortableKey>;
		/** The lists inside this list. */
		inner: MeasuredList[];
		/**
		 * Whether the item of a pointer drag can aim at this list. A list that refuses the item
		 * but holds a list that takes it is only a frame, for example a board for a card. A list
		 * that refuses the item inside a list that takes it gives the item to the list around it.
		 */
		aims: boolean;
		/** How far the area of the list goes past its box, see `widenAreas`. */
		margin: { left: number; top: number; right: number; bottom: number };
		/** The part of the item that the area of the list covers, at the last move. */
		overlap: number;
		/** The list starts at its right edge: a list that gets wider grows to the left. */
		fromRight: boolean;
		/** How far the list moved in the layout since the last change of the target. */
		drift: SortablePoint;
	};

	// The rects of the drag, from the pick-up. Not reactive: `drag` is the reactive part.
	let measured: MeasuredList[] = [];
	let itemRect: SortableRect | null = null;
	let pointerDrag = $state(false);
	let pendingFocusId: SortableKey | null = $state(null);
	let pendingFocusModality: InputModality = 'keyboard';
	let pendingFocusTimer = 0;
	let moveCount = $state(0);

	function samePosition(a: SortablePosition | null, b: SortablePosition | null): boolean {
		if (a === null || b === null) return a === b;
		return a.listId === b.listId && a.index === b.index;
	}

	/**
	 * Whether a target is the place of the item: a drop there moves nothing. The slots just before
	 * and just after the item are that place too. No line shows there: the placeholder does.
	 */
	function isOwnPlace(listId: SortableKey, index: number): boolean {
		return drag !== null && drag.from.listId === listId && drag.from.index === index;
	}

	/** Replaces the drag state only when something that a part shows changed. */
	function updateDrag(next: Partial<SortableDragState>) {
		if (!drag) return;
		const merged = { ...drag, ...next };
		const indicatorSame =
			merged.indicator === drag.indicator ||
			(merged.indicator !== null &&
				drag.indicator !== null &&
				merged.indicator.x === drag.indicator.x &&
				merged.indicator.y === drag.indicator.y &&
				merged.indicator.size === drag.indicator.size);
		const edgeSame =
			merged.edge === drag.edge ||
			(merged.edge !== null &&
				drag.edge !== null &&
				merged.edge.itemId === drag.edge.itemId &&
				merged.edge.side === drag.edge.side);
		if (
			samePosition(merged.target, drag.target) &&
			merged.overListId === drag.overListId &&
			indicatorSame &&
			edgeSame
		) {
			return;
		}
		drag = merged;
		syncItems();
	}

	/**
	 * Writes on an item what it shows of the drag. The items do not read the drag: with a read in
	 * each item, each change of the target ran a check in every item of every list.
	 */
	function syncItem(item: SortableItemPart) {
		const current = drag;
		let bits = 0;
		let shift = NO_SHIFT;
		if (current) {
			if (item.id === current.itemId) {
				bits = pointerDrag && overlayCount > 0 ? ITEM_DRAGGING | ITEM_PLACEHOLDER : ITEM_DRAGGING;
			} else {
				shift = getShift(item.id);
			}
			if (current.edge?.itemId === item.id) {
				bits |= current.edge.side === 'before' ? ITEM_DROP_BEFORE : ITEM_DROP_AFTER;
			}
		}
		item.setDrag(bits, shift);
	}

	function syncItems() {
		for (const list of lists.values()) {
			// A list of your own, without `Sortable.List`, has no parts: its items read the drag.
			const parts = (list as Partial<SortableListPart>).parts?.();
			if (parts) for (const item of parts) syncItem(item);
		}
	}

	// --- Text ---------------------------------------------------------------------------------

	function positionText(details: SortableAnnouncementDetails): string {
		const params = { position: details.position, size: details.size, list: details.listLabel };
		return localize(
			locale,
			details.listLabel ? SORTABLE_POSITION_IN_LIST : SORTABLE_POSITION,
			params
		);
	}

	function defaultAnnouncement(details: SortableAnnouncementDetails): string {
		const position = positionText(details);
		const item = { item: details.itemLabel };
		switch (details.type) {
			case 'start':
				return `${localize(locale, SORTABLE_PICKED_UP, item)} ${position}`;
			case 'drop':
				// A choice in a menu moves the item. Nothing picked it up, thus nothing drops it.
				return `${localize(locale, details.reason === 'menu' ? SORTABLE_MOVED : SORTABLE_DROPPED, item)} ${position}`;
			case 'cancel':
				return `${localize(locale, SORTABLE_CANCELLED, item)} ${position}`;
			default:
				return position;
		}
	}

	function announce(message: string) {
		announcePolite(message, rootRef?.ownerDocument);
	}

	/** Says where the item is. The data comes before a move, while the lists still show it. */
	function sayPosition(
		type: SortableAnnouncementType,
		itemId: SortableKey,
		itemLabel: string,
		position: SortablePosition,
		reason: SortableMoveReason
	) {
		const list = lists.get(position.listId);
		if (!list) return;
		const details: SortableAnnouncementDetails = {
			type,
			itemId,
			itemLabel,
			listId: list.id,
			listLabel: list.label(),
			position: position.index + 1,
			size: othersOf(list, itemId).length + 1,
			reason
		};
		const custom = getAnnouncement?.(details);
		const message = custom === undefined ? defaultAnnouncement(details) : custom;
		if (message) announce(message);
	}

	// --- Focus --------------------------------------------------------------------------------

	function restoreFocus() {
		if (pendingFocusId === null) return;
		const located = locate(pendingFocusId);
		const source = located?.item.source();
		if (!located || !source?.isConnected) return;
		located.list.setActiveItem(located.item.id);
		pendingFocusId = null;
		clearTimeout(pendingFocusTimer);
		if (source.ownerDocument.activeElement !== source) {
			focusWithModality(source, pendingFocusModality);
		}
	}

	/**
	 * The item takes the focus back after a move. A move to another list makes a new item, and a
	 * move in the same list moves the element, which takes the focus from it. The parent can also
	 * change its data later, thus the request waits a short time for the item.
	 */
	function requestFocus(itemId: SortableKey, modality: InputModality) {
		pendingFocusId = itemId;
		pendingFocusModality = modality;
		clearTimeout(pendingFocusTimer);
		pendingFocusTimer = window.setTimeout(() => {
			pendingFocusId = null;
		}, 1000);
		void tick().then(restoreFocus);
	}

	// --- Moves --------------------------------------------------------------------------------

	function commitMove(
		itemId: SortableKey,
		from: SortablePosition,
		to: SortablePosition,
		reason: SortableMoveReason,
		event?: Event
	) {
		const fromList = lists.get(from.listId);
		const toList = lists.get(to.listId);
		if (!controlledItems && fromList?.hasItems && toList?.hasItems) {
			const taken = fromList.takeItem(itemId);
			if (taken) toList.insertItem(taken.value, to.index);
		}
		onMove?.({ itemId, from, to, reason, event });
		// After the next render, when the document shows the new order.
		void tick().then(() => (moveCount += 1));
	}

	function moveItem(
		itemId: SortableKey,
		to: SortablePosition,
		reason: SortableMoveReason
	): boolean {
		if (disabled || drag) return false;
		const located = locate(itemId);
		const target = lists.get(to.listId);
		if (!located || !target || located.list.disabled || located.item.disabled) return false;
		if (!canDropInto(target, located)) return false;
		const index = Math.max(0, Math.min(to.index, othersOf(target, itemId).length));
		const from = { listId: located.list.id, index: located.index };
		const destination = { listId: target.id, index };
		if (samePosition(from, destination)) return false;
		const label = located.item.label();
		// Read before the stop: a move in the middle of an animation goes on from where the item shows.
		const before = readShown();
		stopMotions();
		sayPosition('drop', itemId, label, destination, reason);
		commitMove(itemId, from, destination, reason);
		onDragEnd?.({ itemId, from, to: destination, reason, outcome: 'drop', dropRect: null });
		void playMotions(before, null, itemId);
		// A menu keeps the modality of the click or of the key that chose the target.
		const modality =
			reason === 'pointer' ? 'pointer' : reason === 'menu' ? getInteractionModality() : 'keyboard';
		requestFocus(itemId, modality);
		return true;
	}

	// --- Drop animation ------------------------------------------------------------------------

	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- the animations of this root.
	const motions = new Set<Animation>();
	const MAX_MOTIONS = 100;

	function stopMotions() {
		for (const motion of motions) motion.cancel();
		motions.clear();
	}

	$effect(() => stopMotions);

	type Shown = { element: HTMLElement; rect: DOMRect };

	/**
	 * Reads where the items on the screen are shown now, with their running animations. Nothing
	 * off the screen is read or animated, and a list off the screen costs one read.
	 */
	function readShown(): Map<SortableKey, Shown> | null {
		const view = rootRef?.ownerDocument.defaultView;
		if (!dropAnimation || !view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return null;
		}
		const inside = (rect: DOMRect) =>
			rect.bottom > 0 &&
			rect.top < view.innerHeight &&
			rect.right > 0 &&
			rect.left < view.innerWidth;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read in this call only.
		const shown = new Map<SortableKey, Shown>();
		for (const list of lists.values()) {
			const node = list.element();
			if (!node || !inside(node.getBoundingClientRect())) continue;
			for (const item of list.getItems()) {
				const element = item.element();
				const rect = element?.getBoundingClientRect();
				if (element && rect && inside(rect)) shown.set(item.id, { element, rect });
			}
		}
		return shown;
	}

	/**
	 * Slides the items from the places that `before` has to the places where they are now. The item
	 * `lifted` slides over the others.
	 */
	async function playMotions(
		before: Map<SortableKey, Shown> | null,
		placeholder: HTMLElement | null = null,
		lifted: SortableKey | null = null
	) {
		if (!before) return;
		await tick();
		const options = typeof dropAnimation === 'object' ? dropAnimation : {};
		const now = readShown();
		if (!now) return;
		let count = 0;
		const moves: Array<{ element: HTMLElement; dx: number; dy: number; over: boolean }> = [];
		for (const [itemId, to] of now) {
			const from = before.get(itemId);
			if (!from) continue;
			// The items inside the placeholder of an overlay go with it: they stay inside their column.
			if (placeholder?.contains(to.element) && to.element !== placeholder) continue;
			const dx = from.rect.left - to.rect.left;
			const dy = from.rect.top - to.rect.top;
			if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1)
				moves.push({ element: to.element, dx, dy, over: itemId === lifted });
		}
		// An item inside another item, as a card in a column, moves with its ancestor: it slides only
		// the difference.
		const byElement = new Map(moves.map((move) => [move.element, move]));
		for (const { element, dx, dy, over } of moves) {
			if (count >= MAX_MOTIONS) break;
			let parent = element.parentElement;
			while (parent && !byElement.has(parent)) parent = parent.parentElement;
			const outer = parent && byElement.get(parent);
			const x = dx - (outer?.dx ?? 0);
			const y = dy - (outer?.dy ?? 0);
			if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
			count++;
			const z = over ? { zIndex: '1' } : {};
			const motion = element.animate(
				[
					{ transform: `translate(${x}px, ${y}px)`, ...z },
					{ transform: 'none', ...z }
				],
				{
					duration: options.duration ?? 200,
					easing: options.easing ?? 'cubic-bezier(0.23, 1, 0.32, 1)'
				}
			);
			motions.add(motion);
			motion.onfinish = motion.oncancel = () => motions.delete(motion);
		}
	}

	/** Ends the drag. A drop moves the item to its target; a cancel keeps it at its place. */
	function finish(outcome: 'drop' | 'cancel', event?: Event) {
		const current = drag;
		if (!current) return;
		const located = locate(current.itemId);
		const label = located?.item.label() ?? String(current.itemId);
		const to =
			outcome === 'drop' && current.target && !samePosition(current.target, current.from)
				? current.target
				: null;
		const wasPointer = pointerDrag;
		const node = located?.item.element();
		// Where the item shows now: the overlay, or the item itself. Read before the overlay goes.
		let shown: Element | null | undefined = node;
		for (const getOverlay of overlays) if (wasPointer) shown = getOverlay() ?? shown;
		const before = readShown();
		const dropRect =
			(onDragEnd || before) && shown?.isConnected ? shown.getBoundingClientRect() : null;
		// The item goes from where it shows now, the overlay or the item itself.
		if (before && node && dropRect) before.set(current.itemId, { element: node, rect: dropRect });
		stopSession();
		drag = null;
		syncItems();

		sayPosition(
			outcome === 'drop' ? 'drop' : 'cancel',
			current.itemId,
			label,
			to ?? current.from,
			current.reason
		);
		if (to) commitMove(current.itemId, current.from, to, current.reason, event);
		onDragEnd?.({
			itemId: current.itemId,
			from: current.from,
			to,
			reason: current.reason,
			outcome,
			dropRect,
			event
		});
		// After `onDragEnd`, thus a consumer can still read the place where the item is shown.
		node?.style.removeProperty('--sortable-drag-x');
		node?.style.removeProperty('--sortable-drag-y');
		measured = [];
		listObserver?.disconnect();
		listObserver = null;
		// A keyboard drag keeps the focus on the item. A pointer drag gives the item the focus
		// without a ring, thus the keyboard goes on from the item.
		if (to || wasPointer) requestFocus(current.itemId, wasPointer ? 'pointer' : 'keyboard');
		void playMotions(before, shown !== node ? (node ?? null) : null, current.itemId);
	}

	function begin(located: Located, reason: SortableMoveReason, event?: Event) {
		// The measure below needs the items at their places, not in the middle of a slide.
		stopMotions();
		const from = { listId: located.list.id, index: located.index };
		drag = {
			itemId: located.item.id,
			from,
			reason,
			target: from,
			overListId: located.list.id,
			indicator: null,
			edge: null
		};
		measure(located);
		syncItems();
		onDragStart?.({ itemId: located.item.id, from, reason, event });
		sayPosition('start', located.item.id, located.item.label(), from, reason);
	}

	// --- Keyboard drag ------------------------------------------------------------------------

	/**
	 * The distance from the item to the place where a drop puts it, from the rects of the pick-up.
	 * The items after that place move by one step, thus the item takes the place of the first of
	 * them. In its own list, an item that goes forward ends where the last item it passes ended.
	 */
	function slotOffset(m: MeasuredList, index: number): [number, number] {
		const from = itemRect;
		if (!from || !drag || isOwnPlace(m.list.id, index)) return [0, 0];
		if (m.wrap) {
			const { item } = wrapWith(m, index);
			return [item.x, item.y];
		}
		const horizontal = m.list.orientation === 'horizontal';
		const start = (rect: SortableRect) =>
			horizontal ? (m.rtl ? rect.right : rect.left) : rect.top;
		const end = (rect: SortableRect) =>
			horizontal ? (m.rtl ? rect.left : rect.right) : rect.bottom;
		const before = m.items[index - 1]?.rect;
		const after = m.items[index]?.rect;
		let reference = m.content;
		let along = start(m.content) - start(from);
		if (before && m.list.id === drag.from.listId && index > drag.from.index) {
			reference = before;
			along = end(before) - end(from);
		} else if (after) {
			reference = after;
			along = start(after) - start(from);
		} else if (before) {
			reference = before;
			along = end(before) + (m.rtl ? -m.gap : m.gap) - start(from);
		}
		return horizontal ? [along, reference.top - from.top] : [reference.left - from.left, along];
	}

	/** The lines of a list that wraps, from where its items were at the pick-up. */
	function linesOf(m: MeasuredList): SortableLine[] {
		const own = m.list.id === drag?.from.listId ? drag.from.index : -1;
		const rects = m.items.map((item) => item.rect);
		return getLines(own < 0 ? rects : insertAt(rects, own, itemRect!), own);
	}

	/**
	 * The indicator and the marked item of a drop at `index`. In a list that wraps, they are in
	 * `line`: the end of a line and the start of the next one are the same index.
	 */
	function marksAt(m: MeasuredList, index: number, line?: SortableLine) {
		const rects = m.items.map((item) => item.rect);
		const start = line?.start ?? 0;
		const near = line ? rects.slice(start, line.end) : rects;
		const after = index < start + near.length ? m.items[index] : undefined;
		const item = after ?? m.items[index - 1];
		return {
			indicator: getIndicatorGeometry(index - start, near, m.content, m.list.orientation, m.rtl),
			edge: item
				? { itemId: item.id, side: after ? ('before' as const) : ('after' as const) }
				: null
		};
	}

	function setDragOffset(node: HTMLElement | null | undefined, x: number, y: number) {
		node?.style.setProperty('--sortable-drag-x', `${x}px`);
		node?.style.setProperty('--sortable-drag-y', `${y}px`);
	}

	/**
	 * Puts the target of a keyboard drag at an index of a list. The item gets the distance to
	 * that place in `--sortable-drag-x` and `--sortable-drag-y`.
	 */
	function setKeyboardTarget(list: SortableListRegistration, index: number, reveal = true) {
		if (!drag) return;
		rebase();
		const m = measured.find((entry) => entry.list === list);
		const own = isOwnPlace(list.id, index);
		const lines = m?.wrap ? linesOf(m) : [];
		const line = lines.find((entry) => index >= entry.start && index < entry.end) ?? lines.at(-1);
		updateDrag({
			target: { listId: list.id, index },
			overListId: list.id,
			...(m && !own ? marksAt(m, index, line) : { indicator: null, edge: null })
		});
		const itemNode = locate(drag.itemId)?.item.element();
		const [x, y] = m ? slotOffset(m, index) : [0, 0];
		setDragOffset(itemNode, x, y);
		// The line must be on the screen. An item that is next to it is near enough. At its own
		// place the item itself shows the target.
		if (!reveal) return;
		const edge = drag.edge;
		const visible = own ? itemNode : edge && list.getItem(edge.itemId)?.element();
		visible?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
	}

	function pickUp(itemId: SortableKey, event?: Event): boolean {
		if (disabled || drag) return false;
		const located = locate(itemId);
		if (!located || located.list.disabled || located.item.disabled) return false;
		begin(located, 'keyboard', event);
		setKeyboardTarget(located.list, located.index);
		return true;
	}

	/** Moves the target of a keyboard drag. Returns whether the key belongs to the drag. */
	function stepKeyboardTarget(key: string): boolean {
		if (!drag) return false;
		const current = drag.target ?? drag.from;
		const list = lists.get(current.listId);
		const located = locate(drag.itemId);
		if (!list || !located) return false;

		const horizontal = list.orientation === 'horizontal';
		const rtl = isRtl(horizontal ? list.element() : rootRef);
		const forward = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
		const backward = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
		// The arrows across the list go to the list before or after it, in the order of the
		// document. Lists in a row follow the text direction.
		const nextList = horizontal ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
		const previousList = horizontal ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
		const last = othersOf(list, drag.itemId).length;

		let targetList = list;
		let index = current.index;
		switch (key) {
			case forward:
				index = Math.min(index + 1, last);
				break;
			case backward:
				index = Math.max(index - 1, 0);
				break;
			case 'Home':
				index = 0;
				break;
			case 'End':
				index = last;
				break;
			case nextList:
			case previousList: {
				const ordered = getLists();
				const step = key === nextList ? 1 : -1;
				let position = ordered.indexOf(list) + step;
				while (position >= 0 && position < ordered.length) {
					if (canDropInto(ordered[position], located)) break;
					position += step;
				}
				if (position < 0 || position >= ordered.length) return true;
				targetList = ordered[position];
				// The index stays where it was, thus a move across lists keeps the row.
				index = Math.min(index, othersOf(targetList, drag.itemId).length);
				break;
			}
			default:
				return false;
		}

		const target = { listId: targetList.id, index };
		if (samePosition(target, drag.target)) return true;
		setKeyboardTarget(targetList, index);
		sayPosition('over', drag.itemId, located.item.label(), target, 'keyboard');
		return true;
	}

	let lastKeyTime = Number.NEGATIVE_INFINITY;

	function keySource(event: KeyboardEvent, listId: SortableKey, itemId: SortableKey): boolean {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
		const list = lists.get(listId);
		if (!list) return false;
		let used = false;

		if (drag && drag.itemId === itemId && drag.reason === 'keyboard') {
			switch (event.key) {
				case ' ':
				case 'Enter':
					if (!event.repeat) finish('drop', event);
					used = true;
					break;
				case 'Escape':
					finish('cancel', event);
					used = true;
					break;
				// The focus stays on the item until the drop or the cancel.
				case 'Tab':
					used = true;
					break;
				default:
					used = stepKeyboardTarget(event.key);
			}
		} else if (!drag) {
			const horizontal = list.orientation === 'horizontal';
			const rtl = horizontal && isRtl(list.element());
			const next = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
			const previous = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
			switch (event.key) {
				case ' ':
				case 'Enter':
					if (!event.repeat) pickUp(itemId, event);
					used = true;
					break;
				case next:
					used = focusSibling(list, itemId, 'next');
					break;
				case previous:
					used = focusSibling(list, itemId, 'previous');
					break;
				case 'Home':
					used = focusSibling(list, itemId, 'first');
					break;
				case 'End':
					used = focusSibling(list, itemId, 'last');
					break;
			}
		}

		if (used) {
			if (event.key === ' ' || event.key === 'Enter') lastKeyTime = Date.now();
			event.preventDefault();
			// Escape must not also close a dialog around the lists.
			event.stopPropagation();
		}
		return used;
	}

	function focusSibling(
		list: SortableListRegistration,
		itemId: SortableKey,
		to: 'next' | 'previous' | 'first' | 'last'
	): boolean {
		const items = list.getItems();
		const index = items.findIndex((item) => item.id === itemId);
		let next = index;
		if (to === 'next') next = Math.min(index + 1, items.length - 1);
		else if (to === 'previous') next = Math.max(index - 1, 0);
		else if (to === 'first') next = 0;
		else next = items.length - 1;
		const item = items[next];
		const source = item?.source();
		if (!item || !source) return false;
		list.setActiveItem(item.id);
		if (next !== index) focusWithModality(source, 'keyboard');
		return true;
	}

	/**
	 * A click without a pointer (`detail` is 0) comes from a screen reader or from a script. It
	 * picks up the item, or drops it. A click just after Space or Enter is the echo of that key.
	 */
	function clickSource(event: MouseEvent, _listId: SortableKey, itemId: SortableKey) {
		if (event.detail !== 0 || Date.now() - lastKeyTime < 100) return;
		if (drag?.itemId === itemId && drag.reason === 'keyboard') finish('drop', event);
		else if (!drag) pickUp(itemId, event);
	}

	function blurSource(event: FocusEvent, itemId: SortableKey) {
		if (drag?.itemId !== itemId || drag.reason !== 'keyboard') return;
		finish('cancel', event);
	}

	// --- Pointer drag -------------------------------------------------------------------------

	type PointerSession = {
		/** The event of the press, which bubbles through each item around the first one. */
		press: PointerEvent;
		pointerId: number;
		pointerType: string;
		itemId: SortableKey;
		source: HTMLElement;
		itemElement: HTMLElement | null;
		start: SortablePoint;
		last: SortablePoint;
		/** The pointer at the last change of the target. */
		aim: SortablePoint;
		active: boolean;
		/** The delay of a finger on a control is over: its next move picks the item up. */
		armed: boolean;
		/** The pointer went up, or the browser cancelled it: the press is over. */
		released: boolean;
		/** The time of the last frame of the scroll. */
		frameTime: number | undefined;
		/** The part of a pixel that each axis of the scroll still has to go. */
		rest: { x: number; y: number };
		timer: number;
		frame: number;
		dirty: boolean;
		/** The item on the screen at the pick-up: the overlay starts there. */
		sourceStart: SortableRect | null;
		/** The item in the layout at the pick-up, for the distance of a scroll. */
		layoutStart: SortableRect | null;
		/** How far the slide of a drop had the item from its place when this drag took it. */
		lift: SortablePoint;
		/** The containers around the lists that can scroll, found at the first frame. */
		scrollers: Element[] | null;
	};

	let session: PointerSession | null = null;

	// A finger may tremble while it waits for the pick-up. More than this is a swipe.
	const TOUCH_TOLERANCE_PX = 10;
	const EDGE_ZONE_PX = 48;
	// The speed of the autoscroll is for a frame of 60 Hz, and goes by time: a screen of 120 Hz
	// scrolls as fast. A long frame counts only as `MAX_FRAME_MS`, thus the list does not jump.
	const MAX_SCROLL_SPEED_PX = 16;
	const FRAME_MS = 1000 / 60;
	const MAX_FRAME_MS = 50;

	function pressSource(
		event: PointerEvent,
		listId: SortableKey,
		itemId: SortableKey,
		options: { handle: boolean; delayTouch?: boolean }
	) {
		if (disabled || drag || event.button !== 0 || !event.isPrimary) return;
		// The press bubbles from an item to an item around it, for example from a card to its
		// column. The innermost item took it first, and it keeps it.
		if (session?.press === event) return;
		const list = lists.get(listId);
		const item = list?.getItem(itemId);
		const source = item?.source();
		if (!list || !item || !source || list.disabled || item.disabled) return;
		// A press in a text field of the item selects text. It does not start a drag.
		if (!options.handle && isTextEntryTarget(event.target, source)) return;
		stopSession();

		const point = { x: event.clientX, y: event.clientY };
		session = {
			press: event,
			pointerId: event.pointerId,
			pointerType: event.pointerType,
			itemId,
			source,
			itemElement: item.element(),
			start: point,
			last: point,
			aim: point,
			active: false,
			armed: false,
			released: false,
			frameTime: undefined,
			rest: { x: 0, y: 0 },
			timer: 0,
			frame: 0,
			dirty: false,
			sourceStart: null,
			layoutStart: null,
			lift: { x: 0, y: 0 },
			scrollers: null
		};

		const win = source.ownerDocument.defaultView ?? window;
		win.addEventListener('pointermove', handlePointerMove, true);
		win.addEventListener('pointerup', handlePointerUp, true);
		win.addEventListener('pointercancel', handlePointerCancel, true);
		win.addEventListener('keydown', handleSessionKeyDown, true);
		win.addEventListener('blur', handleWindowBlur);
		win.addEventListener('resize', followLists);
		// A press must not select the text near the item, open the menu of a long press, or start
		// the native drag of a link or an image in the item.
		win.document.addEventListener('selectstart', preventDefault, true);
		win.document.addEventListener('contextmenu', preventDefault, true);
		win.document.addEventListener('dragstart', preventDefault, true);
		win.document.addEventListener('scroll', handleScroll, { capture: true, passive: true });

		// A finger on an item without a handle must stay still for a short time: a swipe on the
		// item still scrolls the page. A handle blocks the scroll, thus it starts at once, unless
		// it has `delayTouch`.
		const waits = !options.handle || options.delayTouch === true;
		if (event.pointerType === 'touch' && waits && touchDelay > 0) {
			// A finger on a control of the item can be a slow tap. It gets no pick-up and no
			// capture, thus the browser gives the control its own click, until the finger moves.
			const onControl = isNestedControl(event.target, source);
			session.timer = win.setTimeout(() => {
				if (!session) return;
				session.timer = 0;
				if (onControl) session.armed = true;
				else activate();
			}, touchDelay);
		}
	}

	function preventDefault(event: Event) {
		event.preventDefault();
	}

	function handlePointerMove(event: PointerEvent) {
		const current = session;
		if (!current || event.pointerId !== current.pointerId) return;
		current.last = { x: event.clientX, y: event.clientY };
		if (!current.active) {
			const distance = Math.hypot(
				current.last.x - current.start.x,
				current.last.y - current.start.y
			);
			if (current.timer) {
				// The finger moved before the pick-up: it is a scroll, not a drag.
				if (distance > TOUCH_TOLERANCE_PX) stopSession();
				return;
			}
			// An armed finger can still tremble, as before the delay: it is a tap until it moves.
			if (current.armed ? distance <= TOUCH_TOLERANCE_PX : distance < dragThreshold) return;
			// The pick-up finds the target and paints this move itself.
			activate(event);
			if (session?.active && event.cancelable) event.preventDefault();
			return;
		}
		if (event.cancelable) event.preventDefault();
		// Before the writes of this move, thus the rects it reads need no new layout.
		wakeScroll();
		updatePointerTarget();
		paint();
	}

	function activate(event?: Event) {
		const current = session;
		if (!current) return;
		const located = locate(current.itemId);
		if (!located || drag) {
			stopSession();
			return;
		}
		current.active = true;
		try {
			current.source.setPointerCapture(current.pointerId);
		} catch {
			// A synthetic pointer cannot be captured. The window still gets its moves.
		}
		current.source.ownerDocument.getSelection()?.removeAllRanges();
		pointerDrag = true;
		// A short vibration tells a finger that the item is picked up. Not all browsers have it.
		if (haptics && current.pointerType === 'touch') navigator.vibrate?.(10);
		// Read before `begin` stops the slide of a drop: the item stays under the pointer.
		const shown = current.itemElement?.getBoundingClientRect() ?? null;
		const sliding = current.itemElement?.getAnimations?.().some((motion) => motions.has(motion));
		begin(located, 'pointer', event);
		current.layoutStart = itemRect;
		// The overlay starts where the user sees the item, also while an animation of your own
		// still moves it.
		current.sourceStart = shown ?? itemRect;
		if (sliding && shown && itemRect) {
			current.lift = { x: shown.left - itemRect.left, y: shown.top - itemRect.top };
		}
		wakeScroll();
		updatePointerTarget();
		paintOverlaySize();
		paint();
	}

	/**
	 * Reads the rects of the lists and of their items, one time at the pick-up. An item counts at
	 * its place in the layout, without its own `transform`: an animation of your own can still
	 * move it, for example after the last drop. The shifts of the root are zero at the pick-up.
	 */
	function measure(located: Located) {
		itemRect = null;
		// The loops below set `inner` and `aims`, `widenAreas` sets `margin`, and each move sets
		// `overlap`.
		type Measure = Omit<MeasuredList, 'inner' | 'aims' | 'margin' | 'overlap'>;
		measured = getLists().map((list): Measure => {
			const node = list.element() as HTMLElement;
			const horizontal = list.orientation === 'horizontal';
			const style = getComputedStyle(node);
			const items: MeasuredList['items'] = [];
			const rects: SortableRect[] = [];
			let own = -1;
			for (const item of list.getItems()) {
				const itemNode = item.element();
				if (!itemNode) continue;
				const rect = getLayoutRect(itemNode);
				if (item.id === located.item.id) {
					itemRect = rect;
					own = rects.length;
				} else items.push({ id: item.id, rect });
				rects.push(rect);
			}
			const content = getContentRect(node);
			const gap = parseFloat(horizontal ? style.columnGap : style.rowGap) || 0;
			const wraps = horizontal && getLines(rects, own).length > 1;
			return {
				list,
				node,
				rect: node.getBoundingClientRect(),
				content,
				rtl: horizontal && isRtl(node),
				fromRight: style.direction === 'rtl',
				drift: { x: 0, y: 0 },
				accepts: canDropInto(list, located),
				gap,
				wrap: wraps
					? {
							width: content.width,
							columnGap: gap,
							rowGap: parseFloat(style.rowGap) || 0,
							justify: alignment(style.justifyContent),
							align: alignment(style.alignItems)
						}
					: null,
				scroll: { x: node.scrollLeft, y: node.scrollTop },
				items
			};
		}) as MeasuredList[];
		for (const m of measured) {
			m.inner = measured.filter((other) => other !== m && m.node.contains(other.node));
		}
		for (const m of measured) {
			m.aims =
				m.accepts ||
				(!m.inner.some((other) => other.accepts) &&
					!measured.some((other) => other.accepts && other.inner.includes(m)));
		}
		widenAreas();
		watchLists();
	}

	/**
	 * In a board, a list takes the area of its whole column, from one side of the board to the
	 * other. An item under a short column, or over its header, is in that column, not in a taller
	 * one next to it.
	 */
	function widenAreas() {
		for (const m of measured) m.margin = { left: 0, top: 0, right: 0, bottom: 0 };
		for (const frame of measured) {
			if (frame.aims || frame.inner.length === 0) continue;
			const row = frame.list.orientation === 'horizontal';
			for (const item of frame.list.getItems()) {
				const node = item.element();
				if (!node) continue;
				const inside = frame.inner.filter((m) => m.aims && node.contains(m.node));
				// Two lists in one item share it: each keeps its own box.
				if (inside.length !== 1) continue;
				const [m] = inside;
				const column = getLayoutRect(node);
				const outer = frame.rect;
				const left = row ? column.left : Math.min(column.left, outer.left);
				const right = row ? column.right : Math.max(column.right, outer.right);
				const top = row ? Math.min(column.top, outer.top) : column.top;
				const bottom = row ? Math.max(column.bottom, outer.bottom) : column.bottom;
				m.margin = {
					left: Math.max(0, m.rect.left - left),
					top: Math.max(0, m.rect.top - top),
					right: Math.max(0, right - m.rect.right),
					bottom: Math.max(0, bottom - m.rect.bottom)
				};
			}
		}
	}

	/** Where a list takes the item: its box, its column, and the room it opened for the item. */
	function areaOf(m: MeasuredList): SortableRect {
		const { rect, margin } = m;
		let left = rect.left - margin.left;
		let right = rect.right + margin.right;
		const top = rect.top - margin.top;
		let bottom = rect.bottom + margin.bottom;
		// The list of the target is one step longer (`--sortable-list-shift`), and the measures are
		// from before. Without this, an item in the room that the list shows has no target.
		const target = drag?.target;
		if (target?.listId === m.list.id && m.wrap) {
			bottom = Math.max(bottom, rect.bottom + getListGrowth(m.list.id));
		} else if (target?.listId === m.list.id && target.listId !== drag?.from.listId) {
			const step = stepOf(m);
			if (m.list.orientation === 'vertical') bottom = Math.max(bottom, rect.bottom + step);
			else if (m.rtl) left = Math.min(left, rect.left - step);
			else right = Math.max(right, rect.right + step);
		}
		return { left, top, right, bottom, width: right - left, height: bottom - top };
	}

	let listObserver: ResizeObserver | null = null;

	/**
	 * A change of the size of a list, or of its padding, can move the lists while the pointer is
	 * still: the room that the drag itself opens moves a centered list, at each frame of its
	 * transition. A list that loads more items also gives the scroll more room.
	 */
	function watchLists() {
		listObserver?.disconnect();
		listObserver = null;
		if (typeof ResizeObserver === 'undefined') return;
		listObserver = new ResizeObserver(followLists);
		for (const m of measured) listObserver.observe(m.node, { box: 'border-box' });
	}

	/**
	 * Keeps what the drag shows at the places where the lists are now. It does not change the
	 * target: only a move does that, thus a target that moves its list cannot loop.
	 */
	function followLists() {
		rebase();
		const current = session;
		if (current?.active) {
			// Before the writes, as in a move of the pointer.
			wakeScroll();
			paint();
		} else if (drag?.reason === 'keyboard' && drag.target) {
			const list = lists.get(drag.target.listId);
			if (list) setKeyboardTarget(list, drag.target.index, false);
		}
	}

	const offset = (rect: SortableRect, x: number, y: number): SortableRect => ({
		left: rect.left + x,
		right: rect.right + x,
		top: rect.top + y,
		bottom: rect.bottom + y,
		width: rect.width,
		height: rect.height
	});

	/**
	 * Moves the rects to where the lists are now. The items can be shifted, thus the root does not
	 * measure them again: it reads only the position and the scroll of each list. A move that no
	 * scroll made adds to the `drift` of the list.
	 */
	function rebase() {
		const scrolled = session?.dirty;
		let line = drag?.indicator;
		for (const m of measured) {
			const now = m.node.getBoundingClientRect();
			// A list that left the page during the drag reads as zeros: it keeps its old place.
			if (!now.width && !now.height && !now.left && !now.top) continue;
			const x = m.fromRight ? now.right - m.rect.right : now.left - m.rect.left;
			const y = now.top - m.rect.top;
			// The items move with the list, and against the scroll of the list itself.
			const itemX = x - m.node.scrollLeft + m.scroll.x;
			const itemY = y - m.node.scrollTop + m.scroll.y;
			if (!x && !y && !itemX && !itemY) continue;
			if (!scrolled) m.drift = { x: m.drift.x + x, y: m.drift.y + y };
			m.rect = offset(m.rect, x, y);
			m.content = offset(m.content, x, y);
			m.scroll = { x: m.node.scrollLeft, y: m.node.scrollTop };
			for (const item of m.items) item.rect = offset(item.rect, itemX, itemY);
			if (itemRect && drag?.from.listId === m.list.id) itemRect = offset(itemRect, itemX, itemY);
			if (line && drag?.target?.listId === m.list.id) {
				line = { ...line, x: line.x + itemX, y: line.y + itemY };
			}
		}
		updateDrag({ indicator: line ?? null });
	}

	/**
	 * Whether a change of the target waits. A list that moved since the last change, often by the
	 * room that the target itself opened, puts other items under a still pointer. A change back
	 * would move it back, and a finger that trembles would see the target come and go. Thus the
	 * pointer first goes as far as the list did, at most one step.
	 */
	function isHeld(current: PointerSession, listId: SortableKey | undefined): boolean {
		let far = 0;
		for (const m of measured) {
			if (m.list.id !== drag?.target?.listId && m.list.id !== listId) continue;
			far = Math.max(far, Math.min(Math.hypot(m.drift.x, m.drift.y), stepOf(m)));
		}
		return Math.hypot(current.last.x - current.aim.x, current.last.y - current.aim.y) < far;
	}

	/** One step of a list: the size of the item of the drag along the list, and the gap. */
	function stepOf(m: MeasuredList): number {
		if (!itemRect) return 0;
		return (m.list.orientation === 'horizontal' ? itemRect.width : itemRect.height) + m.gap;
	}

	/**
	 * Where a list that wraps puts its items with the item of the drag at `index` of it, or out
	 * of it (`null`): the move of each item from its place at the pick-up, the move of the item of
	 * the drag, and how much taller the list is.
	 */
	function wrapWith(m: MeasuredList, index: number | null) {
		const rect = itemRect!;
		const own = m.list.id === drag!.from.listId ? drag!.from.index : -1;
		const sizes = m.items.map((item) => item.rect);
		const lay = (at: number | null) =>
			wrapItems(at === null || at < 0 ? sizes : insertAt(sizes, at, rect), m.wrap!);
		const before = lay(own);
		const after = lay(index);
		const sign = m.rtl ? -1 : 1;
		const move = (from: number, to: number): SortablePoint => ({
			x: sign * (after.places[to].x - before.places[from].x),
			y: after.places[to].y - before.places[from].y
		});
		let item: SortablePoint = { x: 0, y: 0 };
		if (index !== null && own >= 0) item = move(own, index);
		else if (index !== null) {
			// From another list: the distance to its place in the box of this one.
			const { x, y } = after.places[index];
			const left = m.rtl ? m.content.right - x - rect.width : m.content.left + x;
			item = { x: left - rect.left, y: m.content.top + y - rect.top };
		}
		return {
			items: m.items.map((_, i) =>
				move(own >= 0 && i >= own ? i + 1 : i, index !== null && i >= index ? i + 1 : i)
			),
			item,
			growth: after.height - before.height
		};
	}

	/**
	 * The moves that show the target, from the rects of the pick-up. In a list, the items after
	 * the item of the drag close its place, and the items from the target on open a place. In a
	 * list that wraps, `x` and `y` take each item to its place in the new lines.
	 */
	function project() {
		const target = drag?.target;
		// Every item asks after a change of the drag: the moves are computed once for all of them.
		if (shiftsFor === drag && shiftsOf === measured) return;
		shiftsFor = drag;
		shiftsOf = measured;
		shifts.clear();
		growths.clear();
		if (!drag || !target) return;
		for (const m of measured) {
			const isSource = m.list.id === drag.from.listId;
			const isTarget = m.list.id === target.listId;
			const wrapped =
				m.wrap && (isSource || isTarget) ? wrapWith(m, isTarget ? target.index : null) : null;
			if (wrapped) growths.set(m.list.id, wrapped.growth);
			const horizontal = m.list.orientation === 'horizontal';
			m.items.forEach((item, index) => {
				if (shifts.has(item.id)) return;
				let shift = 0;
				if (isSource && index >= drag!.from.index) shift -= stepOf(m);
				if (isTarget && index >= target.index) shift += stepOf(m);
				if (m.rtl) shift = -shift;
				const { x, y } =
					wrapped?.items[index] ?? (horizontal ? { x: shift, y: 0 } : { x: 0, y: shift });
				shifts.set(item.id, { along: shift, x, y });
			});
		}
	}

	const NO_SHIFT: SortableShift = { along: 0, x: 0, y: 0 };

	/** The distances in pixels that an item moves to show the target: zero without a target. */
	function getShift(itemId: SortableKey): SortableShift {
		project();
		return shifts.get(itemId) ?? NO_SHIFT;
	}

	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a cache, read through `drag`.
	const shifts = new Map<SortableKey, SortableShift>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a cache, read through `drag`.
	const growths = new Map<SortableKey, number>();
	let shiftsFor: SortableDragState | null = null;
	let shiftsOf: MeasuredList[] | null = null;

	/**
	 * How much longer a list is with the target along its axis: one step more, or one step less.
	 * A list that wraps grows across instead, see `getListGrowth`: room along its lines would
	 * change them.
	 */
	function getListShift(listId: SortableKey): number {
		const target = drag?.target;
		if (!drag || !target || target.listId === drag.from.listId) return 0;
		const m = measured.find((entry) => entry.list.id === listId);
		if (!m || m.wrap) return 0;
		if (listId === target.listId) return stepOf(m);
		return listId === drag.from.listId ? -stepOf(m) : 0;
	}

	/** How much taller a list is with the target. */
	function getListGrowth(listId: SortableKey): number {
		project();
		const m = measured.find((entry) => entry.list.id === listId);
		if (m?.wrap) return growths.get(listId) ?? 0;
		return m?.list.orientation === 'vertical' ? getListShift(listId) : 0;
	}

	/** The rect of the item of a pointer drag where it is now: it follows the pointer. */
	function getDragRect(current: PointerSession): SortableRect {
		const { x, y } = current.last;
		const rect = current.sourceStart;
		if (!rect) return { left: x, right: x, top: y, bottom: y, width: 0, height: 0 };
		return offset(rect, x - current.start.x, y - current.start.y);
	}

	// A list must cover this much more of the item than the list of the target, as a part of the
	// item, to take the target. Thus the target does not flicker between two lists.
	const OVERLAP_HYSTERESIS = 0.1;

	/**
	 * Finds the target from the rect of the item: the list whose area the item covers most, and
	 * the place of the center of the item in that list. An item over no list aims at the nearest
	 * list while it, or the pointer, is inside the area of the lists. Further out there is no
	 * target, and a release there cancels the drag. The pointer also puts the item at the end of a
	 * list, see `isPointerPastEnd`.
	 */
	function updatePointerTarget() {
		const current = session;
		if (!current?.active || !drag) return;
		rebase();
		const rect = getDragRect(current);
		const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
		const lastId = drag.overListId;
		let over: MeasuredList | null = null;
		let last: MeasuredList | null = null;
		for (const m of measured) m.overlap = m.aims ? getOverlapArea(areaOf(m), rect) : 0;
		for (const m of measured) {
			// A list inside a list wins over the list around it.
			if (!m.overlap || m.inner.some((other) => other.overlap > 0)) continue;
			if (m.list.id === lastId) last = m;
			if (!over || m.overlap > over.overlap) over = m;
		}
		if (
			over &&
			last &&
			over.overlap - last.overlap <= rect.width * rect.height * OVERLAP_HYSTERESIS
		) {
			over = last;
		}
		if (!over) {
			// The item covers no list: the nearest list to its center, inside the box of the lists.
			let left = Infinity;
			let top = Infinity;
			let right = -Infinity;
			let bottom = -Infinity;
			let distance = Infinity;
			for (const m of measured) {
				if (!m.aims) continue;
				const area = areaOf(m);
				left = Math.min(left, area.left);
				top = Math.min(top, area.top);
				right = Math.max(right, area.right);
				bottom = Math.max(bottom, area.bottom);
				const d = getRectDistance(area, center);
				if (d < distance) {
					distance = d;
					over = m;
				}
			}
			const inside = ({ x, y }: SortablePoint) =>
				x >= left && x <= right && y >= top && y <= bottom;
			if (!inside(center) && !inside(current.last)) over = null;
		}
		if (!over?.accepts) {
			aimAt(current, null, over?.list.id);
			return;
		}
		const rects = over.items.map((item) => item.rect);
		const orientation = over.list.orientation;
		let index: number;
		let line: SortableLine | undefined;
		if (over.wrap) {
			({ index, line } = getWrappedIndex(current.last, center, rects, linesOf(over), over.rtl));
		} else {
			const end = rects.at(-1);
			index =
				end && isPointerPastEnd(current.last, center, end, orientation, over.rtl)
					? rects.length
					: getInsertionIndex(center, rects, orientation, over.rtl);
		}
		aimAt(current, { listId: over.list.id, index }, over.list.id, {
			...(isOwnPlace(over.list.id, index)
				? { indicator: null, edge: null }
				: marksAt(over, index, line))
		});
	}

	/** Takes the target of a move of the pointer. A scroll moves the lists for real: it never waits. */
	function aimAt(
		current: PointerSession,
		target: SortablePosition | null,
		overListId: SortableKey | undefined,
		marks: Pick<SortableDragState, 'indicator' | 'edge'> = { indicator: null, edge: null }
	) {
		const changes = !samePosition(target, drag!.target);
		if (changes) {
			if (!current.dirty && isHeld(current, overListId)) return;
			current.aim = current.last;
			for (const m of measured) m.drift = { x: 0, y: 0 };
		}
		updateDrag({ target, overListId: overListId ?? null, ...marks });
	}

	/** Writes the position of the pointer: on the overlay, and on the item as an offset. */
	function paint() {
		const current = session;
		if (!current?.active) return;
		const dx = current.last.x - current.start.x;
		const dy = current.last.y - current.start.y;
		const startRect = current.sourceStart;
		for (const getOverlay of overlays) {
			const node = getOverlay();
			if (!node || !startRect) continue;
			node.style.setProperty('--sortable-overlay-x', `${startRect.left + dx}px`);
			node.style.setProperty('--sortable-overlay-y', `${startRect.top + dy}px`);
		}
		const layoutStart = current.layoutStart;
		if (layoutStart) {
			// A scroll moves the item, thus the offset takes the scroll back out.
			const now = itemRect ?? layoutStart;
			setDragOffset(
				current.itemElement,
				dx - (now.left - layoutStart.left) + current.lift.x,
				dy - (now.top - layoutStart.top) + current.lift.y
			);
		}
	}

	function paintOverlaySize() {
		const rect = session?.sourceStart;
		if (!rect) return;
		for (const getOverlay of overlays) {
			const node = getOverlay();
			if (!node) continue;
			node.style.setProperty('--sortable-overlay-width', `${rect.width}px`);
			node.style.setProperty('--sortable-overlay-height', `${rect.height}px`);
		}
	}

	/**
	 * The frames of a drag run only while the item is near an edge that can scroll, and one time
	 * after a scroll. A loop that asks for every frame makes the browser hold each move of the
	 * pointer until the next frame.
	 */
	function frame(time: number) {
		const current = session;
		if (!current?.active) return;
		current.frame = 0;
		// Nothing says how long the first frame of a scroll was: it counts as one.
		const last = current.frameTime;
		const frames = last === undefined ? 1 : Math.min(time - last, MAX_FRAME_MS) / FRAME_MS;
		const near = autoScroll && scrollStep(current, frames);
		current.frameTime = near ? time : undefined;
		if (!near) current.rest = { x: 0, y: 0 };
		if (current.dirty) {
			updatePointerTarget();
			current.dirty = false;
			paint();
		}
		if (near) current.frame = requestAnimationFrame(frame);
	}

	function requestFrame(current: PointerSession) {
		if (current.active && current.frame === 0) current.frame = requestAnimationFrame(frame);
	}

	/** Starts the frames when the item is near an edge that can scroll. */
	function wakeScroll() {
		const current = session;
		if (!autoScroll || !current?.active || current.frame !== 0) return;
		const view = current.source.ownerDocument.defaultView;
		if (view && nearScrollEdge(current, scrollPoint(current, view), view)) requestFrame(current);
	}

	/**
	 * How far a list reaches from its start along an axis, for the box of a scroll. It is the size
	 * of the pick-up, and further when the list got items since: the end of the last of them, and
	 * the space after the items as at the pick-up. The size of the list now is no part of this:
	 * the room that the drag adds to a list, with a padding or a transition, depends on the target,
	 * and the target depends on the scroll. An item that the root did not measure has no shift.
	 */
	function getReach(m: MeasuredList, axis: 'x' | 'y'): number {
		const own = axis === 'y' ? m.rect.height : m.rect.width;
		if (m.rtl) return own;
		// Compared by id: a list that lost an item and got another still grew.
		const known = (m.known ??= new Set(m.items.map((item) => item.id)));
		const trailing =
			axis === 'y' ? m.rect.bottom - m.content.bottom : m.rect.right - m.content.right;
		const now = m.node.getBoundingClientRect();
		const from = axis === 'y' ? now.top : now.left;
		let reach = own;
		for (const item of m.list.getItems()) {
			if (known.has(item.id)) continue;
			const rect = item.element()?.getBoundingClientRect();
			if (!rect) continue;
			reach = Math.max(reach, (axis === 'y' ? rect.bottom : rect.right) - from + trailing);
		}
		return reach;
	}

	/**
	 * Shortens a step of a scroll so that it never takes the item out of the box of the lists that
	 * the scroller moves. Outside that box the item has no target, and a list can
	 * grow while it takes the item (see `--sortable-list-shift`): the room that the drag itself
	 * adds is not room to scroll to. Without this the target is lost at the end of the scroll, the
	 * list shrinks, the scroll goes back, the target returns, and the loop never ends while the
	 * pointer is still. The box has the live positions of the lists, and their reach (`getReach`).
	 */
	function limitStep(
		current: PointerSession,
		node: Element | null,
		axis: 'x' | 'y',
		step: number
	): number {
		let start = Infinity;
		let end = -Infinity;
		for (const m of measured) {
			if (!m.aims || (node && !node.contains(m.node))) continue;
			const now = m.node.getBoundingClientRect();
			const from = axis === 'y' ? now.top : now.left;
			start = Math.min(start, from);
			end = Math.max(end, from + getReach(m, axis));
		}
		// No list moves with this scroller.
		if (start > end) return step;
		const rect = getDragRect(current);
		const first = axis === 'y' ? rect.top : rect.left;
		const last = axis === 'y' ? rect.bottom : rect.right;
		// The item keeps a target while it covers a part of a list. A scroll forward moves the lists
		// toward the start of the window by the step, thus the first edge of the item must stay before
		// the end of the box. One pixel stays covered: at the exact edge, a rounding loses the list.
		if (step > 0) return first >= end ? step : Math.min(step, Math.max(0, end - first - 1));
		return last <= start ? step : Math.max(step, -Math.max(0, last - start - 1));
	}

	/**
	 * What an axis still has to go after a frame that was due `due` pixels. A browser can round a
	 * scroll to the pixels of the screen, thus it counts what moved, and takes that error back too.
	 */
	function getScrollRest(due: number, moved: number): number {
		return Math.max(-1, Math.min(1, due - (moved || Math.trunc(due))));
	}

	/** Scrolls one axis of a container. `false`: the container cannot go that way. */
	function scrollAxis(
		current: PointerSession,
		node: Element,
		axis: 'x' | 'y',
		speed: number,
		frames: number
	): boolean {
		if (speed === 0) return false;
		const due = current.rest[axis] + speed * frames;
		const pixels = Math.trunc(due);
		let moved = 0;
		// Less than a pixel only waits, and the scroll goes on.
		if (pixels !== 0) {
			const step = limitStep(current, node, axis, pixels);
			if (step === 0) return false;
			const property = axis === 'y' ? 'scrollTop' : 'scrollLeft';
			const before = node[property];
			node[property] = before + step;
			moved = node[property] - before;
			if (moved === 0) return false;
		}
		current.rest[axis] = getScrollRest(due, moved);
		return true;
	}

	function scrollElement(
		current: PointerSession,
		node: Element,
		point: SortablePoint,
		view: Window,
		frames: number
	): boolean {
		const style = view.getComputedStyle(node);
		const scrollY =
			/(auto|scroll|overlay)/.test(style.overflowY) && node.scrollHeight > node.clientHeight;
		const scrollX =
			/(auto|scroll|overlay)/.test(style.overflowX) && node.scrollWidth > node.clientWidth;
		if (!scrollX && !scrollY) return false;
		const rect = node.getBoundingClientRect();
		// Only the part of the container that is on the screen has edges the pointer can reach.
		const top = Math.max(rect.top, 0);
		const bottom = Math.min(rect.bottom, view.innerHeight);
		const left = Math.max(rect.left, 0);
		const right = Math.min(rect.right, view.innerWidth);
		let moved = false;
		const speed = (position: number, start: number, end: number) =>
			getEdgeScrollSpeed(position, start, end, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX);
		if (scrollY && point.x >= left && point.x <= right) {
			moved = scrollAxis(current, node, 'y', speed(point.y, top, bottom), frames);
		}
		if (scrollX && point.y >= top && point.y <= bottom) {
			moved = scrollAxis(current, node, 'x', speed(point.x, left, right), frames) || moved;
		}
		return moved;
	}

	/**
	 * Scrolls the nearest container under the center of the item that can scroll toward the edge,
	 * and the window after it. A container at its end gives the scroll to the next one out.
	 */
	function scrollStep(current: PointerSession, frames: number): boolean {
		const doc = current.source.ownerDocument;
		const view = doc.defaultView;
		if (!view) return false;
		const point = scrollPoint(current, view);
		// Finding the containers under that point is the costly part of a frame: it runs only
		// with the point in the edge zone of the window or of a container around the lists.
		if (!nearScrollEdge(current, point, view)) return false;
		const stack = doc.elementsFromPoint?.(point.x, point.y) ?? [];
		// The item of the drag can follow the pointer. The containers around it are not the ones
		// under the point.
		let node: Element | null =
			stack.find((candidate) => !current.itemElement?.contains(candidate)) ?? null;
		for (; node && node !== doc.body && node !== doc.documentElement; node = node.parentElement) {
			if (scrollElement(current, node, point, view, frames)) return true;
		}
		const speedY = getEdgeScrollSpeed(
			point.y,
			0,
			view.innerHeight,
			EDGE_ZONE_PX,
			MAX_SCROLL_SPEED_PX
		);
		const speedX = getEdgeScrollSpeed(
			point.x,
			0,
			view.innerWidth,
			EDGE_ZONE_PX,
			MAX_SCROLL_SPEED_PX
		);
		const dueY = speedY && current.rest.y + speedY * frames;
		const dueX = speedX && current.rest.x + speedX * frames;
		const pixelsY = Math.trunc(dueY);
		const pixelsX = Math.trunc(dueX);
		const dy = pixelsY && limitStep(current, null, 'y', pixelsY);
		const dx = pixelsX && limitStep(current, null, 'x', pixelsX);
		const waits = (speedY !== 0 && pixelsY === 0) || (speedX !== 0 && pixelsX === 0);
		if (dx === 0 && dy === 0 && !waits) return false;
		const { scrollX, scrollY } = view;
		if (dx !== 0 || dy !== 0) view.scrollBy(dx, dy);
		current.rest = {
			x: getScrollRest(dueX, view.scrollX - scrollX),
			y: getScrollRest(dueY, view.scrollY - scrollY)
		};
		return true;
	}

	/**
	 * The center of the part of the item in the window: an item taller than the window does not
	 * scroll it at once.
	 */
	function scrollPoint(current: PointerSession, view: Window): SortablePoint {
		const rect = getDragRect(current);
		return {
			x: (Math.max(rect.left, 0) + Math.min(rect.right, view.innerWidth)) / 2,
			y: (Math.max(rect.top, 0) + Math.min(rect.bottom, view.innerHeight)) / 2
		};
	}

	function nearScrollEdge(current: PointerSession, point: SortablePoint, view: Window): boolean {
		const speed = (position: number, start: number, end: number) =>
			getEdgeScrollSpeed(position, start, end, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX) !== 0;
		if (speed(point.y, 0, view.innerHeight) || speed(point.x, 0, view.innerWidth)) return true;
		const doc = view.document;
		if (!current.scrollers) {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to this search.
			const seen = new Set<Element>();
			const found: Element[] = [];
			for (const start of [current.source, ...measured.map((m) => m.node)]) {
				for (
					let node: Element | null = start;
					node && node !== doc.body && node !== doc.documentElement && !seen.has(node);
					node = node.parentElement
				) {
					seen.add(node);
					const style = view.getComputedStyle(node);
					if (/(auto|scroll|overlay)/.test(style.overflowY + style.overflowX)) found.push(node);
				}
			}
			current.scrollers = found;
		}
		for (const node of current.scrollers) {
			const rect = node.getBoundingClientRect();
			const top = Math.max(rect.top, 0);
			const bottom = Math.min(rect.bottom, view.innerHeight);
			const left = Math.max(rect.left, 0);
			const right = Math.min(rect.right, view.innerWidth);
			if (point.x >= left && point.x <= right && speed(point.y, top, bottom)) return true;
			if (point.y >= top && point.y <= bottom && speed(point.x, left, right)) return true;
		}
		return false;
	}

	let scrollFrame = 0;

	function handleScroll() {
		if (session?.active) {
			session.dirty = true;
			requestFrame(session);
			return;
		}
		// A keyboard drag measures its line again after a scroll.
		if (drag?.reason !== 'keyboard' || scrollFrame !== 0) return;
		scrollFrame = requestAnimationFrame(() => {
			scrollFrame = 0;
			const target = drag?.target;
			const list = target && lists.get(target.listId);
			if (!target || !list) return;
			setKeyboardTarget(list, target.index, false);
		});
	}

	function handlePointerUp(event: PointerEvent) {
		const current = session;
		if (!current || event.pointerId !== current.pointerId) return;
		if (!current.active) {
			// A press without a drag is a click, and the click goes on to the item.
			stopSession();
			return;
		}
		// A release where the last move was has the target of that move.
		if (current.dirty || event.clientX !== current.last.x || event.clientY !== current.last.y) {
			current.last = { x: event.clientX, y: event.clientY };
			updatePointerTarget();
		}
		current.released = true;
		suppressClick(current.source.ownerDocument.defaultView ?? window);
		// A release outside the lists, or over a list that refuses the item, is a cancel: the item
		// stays at its place and takes the focus back.
		finish(drag?.target ? 'drop' : 'cancel', event);
	}

	function handlePointerCancel(event: PointerEvent) {
		if (!session || event.pointerId !== session.pointerId) return;
		session.released = true;
		if (session.active) finish('cancel', event);
		else stopSession();
	}

	function handleSessionKeyDown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !session?.active) return;
		event.preventDefault();
		event.stopPropagation();
		finish('cancel', event);
	}

	function handleWindowBlur() {
		if (session?.active) finish('cancel');
		else stopSession();
	}

	function stopSession() {
		const current = session;
		if (!current) return;
		session = null;
		const doc = current.source.ownerDocument;
		const win = doc.defaultView ?? window;
		win.clearTimeout(current.timer);
		if (current.frame) cancelAnimationFrame(current.frame);
		win.removeEventListener('pointermove', handlePointerMove, true);
		win.removeEventListener('pointerup', handlePointerUp, true);
		win.removeEventListener('pointercancel', handlePointerCancel, true);
		win.removeEventListener('keydown', handleSessionKeyDown, true);
		win.removeEventListener('blur', handleWindowBlur);
		win.removeEventListener('resize', followLists);
		doc.removeEventListener('selectstart', preventDefault, true);
		doc.removeEventListener('contextmenu', preventDefault, true);
		doc.removeEventListener('dragstart', preventDefault, true);
		doc.removeEventListener('scroll', handleScroll, true);
		try {
			if (current.source.hasPointerCapture?.(current.pointerId)) {
				current.source.releasePointerCapture(current.pointerId);
			}
		} catch {
			// The capture is gone already.
		}
		if (current.active && !current.released) {
			swallowClickAtRelease(win, current.pointerId);
		}
		pointerDrag = false;
	}

	// The browser decides at the touchstart whether a touch scrolls, before a listener added at
	// the press can run. Thus this listener stays on the root. It stops the scroll of a finger
	// only while that finger drags an item, or is armed to drag one.
	$effect(() => {
		const node = rootRef;
		if (!node || disabled) return;
		const handleTouchMove = (event: TouchEvent) => {
			if ((session?.active || session?.armed) && event.cancelable) event.preventDefault();
		};
		node.addEventListener('touchmove', handleTouchMove, { passive: false });
		return () => node.removeEventListener('touchmove', handleTouchMove);
	});

	// A keyboard drag measures its line again after a scroll of the page or of a list.
	$effect(() => {
		if (drag?.reason !== 'keyboard') return;
		const doc = rootRef?.ownerDocument;
		if (!doc) return;
		doc.addEventListener('scroll', handleScroll, { capture: true, passive: true });
		return () => doc.removeEventListener('scroll', handleScroll, true);
	});

	// The item of a pointer drag is a placeholder while an overlay shows it. An effect and not the
	// register calls of the overlay: it can leave in a teardown, where the state reads as it was
	// before the change, thus an ended drag reads as open.
	$effect(() => {
		void overlayCount;
		untrack(() => {
			if (drag) syncItems();
		});
	});

	// A disabled root stops its drag. An unmount stops it too.
	$effect(() => {
		if (disabled) untrack(() => finish('cancel'));
	});

	$effect(() => {
		return () => {
			untrack(stopSession);
			clearTimeout(pendingFocusTimer);
			if (scrollFrame !== 0) cancelAnimationFrame(scrollFrame);
		};
	});

	// --- Context ------------------------------------------------------------------------------

	const sortableContext: SortableRootPart = {
		rootId,
		instructionsId,
		get isDisabled() {
			return disabled;
		},
		get drag() {
			return drag;
		},
		get isPointerDrag() {
			return pointerDrag;
		},
		get hasOverlay() {
			return overlayCount > 0;
		},
		get itemRoleDescription() {
			return localize(locale, SORTABLE_ITEM_ROLE);
		},
		getHandleLabel(itemLabel) {
			return itemLabel
				? localize(locale, SORTABLE_HANDLE_LABEL, { label: itemLabel })
				: localize(locale, SORTABLE_HANDLE);
		},
		registerList(list) {
			const listId = list.id;
			lists.set(listId, list);
			return () => {
				if (lists.get(listId) !== list) return;
				lists.delete(listId);
				// A list that leaves during a drag can hold the item of the drag. Look after the flush:
				// this runs in a teardown, where a drag that the same change ended still reads as open.
				queueMicrotask(() => {
					if (drag && (drag.from.listId === listId || drag.target?.listId === listId)) {
						finish('cancel');
					}
				});
			};
		},
		registerOverlay(getElement) {
			overlays.add(getElement);
			// The size and not `+= 1` and `-= 1`: a teardown reads the count from before the change,
			// thus the old overlay of a swap took the count of the new one away.
			overlayCount = overlays.size;
			return {
				paint() {
					paintOverlaySize();
					paint();
				},
				unregister() {
					overlays.delete(getElement);
					overlayCount = overlays.size;
				}
			};
		},
		pressSource,
		keySource,
		clickSource,
		blurSource,
		pickUp,
		drop: (event) => finish('drop', event),
		cancel: (event) => finish('cancel', event),
		moveItem,
		canDrop(itemId, listId) {
			const located = locate(itemId);
			const list = lists.get(listId);
			return !!located && !!list && canDropInto(list, located);
		},
		getLists,
		getShift,
		getListShift,
		getListGrowth,
		// An item that registers during a drag shows the drag too.
		syncItem(item) {
			if (drag) syncItem(item);
		},
		announce,
		dragElement: () => (drag ? (locate(drag.itemId)?.item.element() ?? null) : null),
		get pendingFocusId() {
			return pendingFocusId;
		},
		get moveCount() {
			return moveCount;
		},
		restoreFocus
	};

	setSortableRootContext(sortableContext);
	context = sortableContext;

	const instructionsText = $derived(instructions ?? localize(locale, SORTABLE_INSTRUCTIONS));
</script>

<div
	{...restProps}
	bind:this={rootRef}
	id={rootId}
	class={className}
	data-sortable-root="true"
	data-dragging={drag !== null || undefined}
	data-disabled={disabled || undefined}
>
	{@render children?.()}
	<!-- A hidden element still gives its text to `aria-describedby`, and it takes no room. -->
	<span id={instructionsId} hidden>{instructionsText}</span>
</div>
