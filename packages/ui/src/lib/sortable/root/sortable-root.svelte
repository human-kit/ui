<script lang="ts">
	import { tick, untrack } from 'svelte';
	import {
		SORTABLE_CANCELLED,
		SORTABLE_DROPPED,
		SORTABLE_HANDLE,
		SORTABLE_HANDLE_LABEL,
		SORTABLE_INSTRUCTIONS,
		SORTABLE_ITEM_ROLE,
		SORTABLE_PICKED_UP,
		SORTABLE_POSITION,
		SORTABLE_POSITION_IN_LIST,
		localize
	} from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { focusWithModality, type InputModality } from '../../primitives/input-modality.js';
	import { announcePolite } from '../../primitives/live-announcer.js';
	import type { SortableRootProps } from '../types.js';
	import {
		setSortableRootContext,
		type SortableAnnouncementDetails,
		type SortableAnnouncementType,
		type SortableDragState,
		type SortableItemRegistration,
		type SortableKey,
		type SortableListRegistration,
		type SortableMoveReason,
		type SortablePosition,
		type SortableRootContext
	} from './context.js';
	import {
		compareDocumentOrder,
		containsPoint,
		getContentRect,
		getEdgeScrollSpeed,
		getIndicatorGeometry,
		getInsertionIndex,
		isTextEntryTarget,
		type SortablePoint,
		type SortableRect
	} from './sortable-utils.js';

	/**
	 * Sortable.Root — the drag, the keyboard and the announcements of one or more lists.
	 *
	 * The data is yours. The root reports a move in `onMove`, and it writes the move into the
	 * `items` of the lists only when they are bound. Nothing in the document moves during a drag:
	 * the item stays at its place, and `Sortable.DropIndicator` shows where it lands. Thus the
	 * rects that the root measures at the pick-up stay true until the drop, and only a scroll
	 * makes it measure again.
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
		instructions,
		getAnnouncement,
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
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
	let pointerDrag = $state(false);
	let pendingFocusId: SortableKey | null = $state(null);
	let pendingFocusModality: InputModality = 'keyboard';
	let pendingFocusTimer = 0;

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
				return `${localize(locale, SORTABLE_DROPPED, item)} ${position}`;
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
		sayPosition('drop', itemId, label, destination, reason);
		commitMove(itemId, from, destination, reason);
		requestFocus(itemId, reason === 'pointer' ? 'pointer' : 'keyboard');
		return true;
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
		stopSession();
		drag = null;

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
			event
		});
		// A keyboard drag keeps the focus on the item. A pointer drag gives the item the focus
		// without a ring, thus the keyboard goes on from the item.
		if (to || wasPointer) requestFocus(current.itemId, wasPointer ? 'pointer' : 'keyboard');
	}

	function begin(located: Located, reason: SortableMoveReason, event?: Event) {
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
		onDragStart?.({ itemId: located.item.id, from, reason, event });
		sayPosition('start', located.item.id, located.item.label(), from, reason);
	}

	// --- Keyboard drag ------------------------------------------------------------------------

	/** Measures the line of a keyboard drag at an index of a list. */
	function measureKeyboardLine(
		list: SortableListRegistration,
		index: number,
		others: SortableItemRegistration[]
	) {
		const node = list.element();
		if (!node || isOwnPlace(list.id, index)) return null;
		const rects: SortableRect[] = [];
		for (const item of others) {
			const itemNode = item.element();
			if (itemNode) rects.push(itemNode.getBoundingClientRect());
		}
		const rtl = list.orientation === 'horizontal' && isRtl(node);
		return getIndicatorGeometry(index, rects, getContentRect(node), list.orientation, rtl);
	}

	/** Puts the target of a keyboard drag at an index of a list, and measures its line. */
	function setKeyboardTarget(list: SortableListRegistration, index: number) {
		if (!drag) return;
		const others = othersOf(list, drag.itemId);
		const own = isOwnPlace(list.id, index);
		const indicator = measureKeyboardLine(list, index, others);
		const edgeItem = own ? undefined : (others[index] ?? others[index - 1]);
		const edge = edgeItem
			? { itemId: edgeItem.id, side: others[index] ? ('before' as const) : ('after' as const) }
			: null;
		updateDrag({ target: { listId: list.id, index }, overListId: list.id, indicator, edge });
		// The line must be on the screen. An item that is next to it is near enough. At its own
		// place the item itself shows the target.
		const visible = own ? list.getItem(drag.itemId) : edgeItem;
		visible?.element()?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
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

	type MeasuredList = {
		list: SortableListRegistration;
		rect: SortableRect;
		content: SortableRect;
		rtl: boolean;
		accepts: boolean;
		items: Array<{ id: SortableKey; rect: SortableRect }>;
	};

	type PointerSession = {
		pointerId: number;
		pointerType: string;
		itemId: SortableKey;
		source: HTMLElement;
		itemElement: HTMLElement | null;
		start: SortablePoint;
		last: SortablePoint;
		active: boolean;
		timer: number;
		frame: number;
		dirty: boolean;
		sourceStart: SortableRect | null;
		sourceNow: SortableRect | null;
		measured: MeasuredList[];
	};

	let session: PointerSession | null = null;

	// A finger may tremble while it waits for the pick-up. More than this is a swipe.
	const TOUCH_TOLERANCE_PX = 10;
	const EDGE_ZONE_PX = 48;
	const MAX_SCROLL_SPEED_PX = 16;

	function pressSource(
		event: PointerEvent,
		listId: SortableKey,
		itemId: SortableKey,
		options: { handle: boolean }
	) {
		if (disabled || drag || event.button !== 0 || !event.isPrimary) return;
		const list = lists.get(listId);
		const item = list?.getItem(itemId);
		const source = item?.source();
		if (!list || !item || !source || list.disabled || item.disabled) return;
		// A press in a text field of the item selects text. It does not start a drag.
		if (!options.handle && isTextEntryTarget(event.target, source)) return;
		stopSession();

		const point = { x: event.clientX, y: event.clientY };
		session = {
			pointerId: event.pointerId,
			pointerType: event.pointerType,
			itemId,
			source,
			itemElement: item.element(),
			start: point,
			last: point,
			active: false,
			timer: 0,
			frame: 0,
			dirty: false,
			sourceStart: null,
			sourceNow: null,
			measured: []
		};

		const win = source.ownerDocument.defaultView ?? window;
		win.addEventListener('pointermove', handlePointerMove, true);
		win.addEventListener('pointerup', handlePointerUp, true);
		win.addEventListener('pointercancel', handlePointerCancel, true);
		win.addEventListener('keydown', handleSessionKeyDown, true);
		win.addEventListener('blur', handleWindowBlur);
		// A press must not select the text near the item, open the menu of a long press, or start
		// the native drag of a link or an image in the item.
		win.document.addEventListener('selectstart', preventDefault, true);
		win.document.addEventListener('contextmenu', preventDefault, true);
		win.document.addEventListener('dragstart', preventDefault, true);
		win.document.addEventListener('scroll', handleScroll, { capture: true, passive: true });

		// A finger on an item without a handle must stay still for a short time: a swipe on the
		// item still scrolls the page. A handle blocks the scroll, thus it starts at once.
		if (event.pointerType === 'touch' && !options.handle && touchDelay > 0) {
			session.timer = win.setTimeout(() => {
				if (session) {
					session.timer = 0;
					activate();
				}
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
			if (distance < dragThreshold) return;
			activate(event);
			if (!session?.active) return;
		}
		if (event.cancelable) event.preventDefault();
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
		begin(located, 'pointer', event);
		measure();
		current.sourceStart = current.sourceNow;
		updatePointerTarget();
		paintOverlaySize();
		paint();
		current.frame = requestAnimationFrame(frame);
	}

	/** Reads the rects of the lists and of their items. A pick-up and a scroll call it. */
	function measure() {
		const current = session;
		const located = current && locate(current.itemId);
		if (!current || !located) return;
		current.measured = getLists().map((list) => {
			const node = list.element() as HTMLElement;
			const items: MeasuredList['items'] = [];
			for (const item of othersOf(list, current.itemId)) {
				const itemNode = item.element();
				if (itemNode) items.push({ id: item.id, rect: itemNode.getBoundingClientRect() });
			}
			return {
				list,
				rect: node.getBoundingClientRect(),
				content: getContentRect(node),
				rtl: list.orientation === 'horizontal' && isRtl(node),
				accepts: canDropInto(list, located),
				items
			};
		});
		current.sourceNow = current.itemElement?.getBoundingClientRect() ?? null;
		current.dirty = false;
	}

	function updatePointerTarget() {
		const current = session;
		if (!current?.active || !drag) return;
		let over: MeasuredList | null = null;
		// The last list in the document order wins, thus a list inside a list wins.
		for (const measured of current.measured) {
			if (containsPoint(measured.rect, current.last)) over = measured;
		}
		if (!over || !over.accepts) {
			updateDrag({ target: null, overListId: over?.list.id ?? null, indicator: null, edge: null });
			return;
		}
		const rects = over.items.map((item) => item.rect);
		const orientation = over.list.orientation;
		const index = getInsertionIndex(current.last, rects, orientation, over.rtl);
		const own = isOwnPlace(over.list.id, index);
		const indicator = own
			? null
			: getIndicatorGeometry(index, rects, over.content, orientation, over.rtl);
		const edgeItem = own ? undefined : (over.items[index] ?? over.items[index - 1]);
		const edge = edgeItem
			? {
					itemId: edgeItem.id,
					side: over.items[index] ? ('before' as const) : ('after' as const)
				}
			: null;
		updateDrag({
			target: { listId: over.list.id, index },
			overListId: over.list.id,
			indicator,
			edge
		});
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
		const itemNode = current.itemElement;
		if (itemNode && startRect) {
			// A scroll moves the item, thus the offset takes the scroll back out.
			const now = current.sourceNow ?? startRect;
			itemNode.style.setProperty('--sortable-drag-x', `${dx - (now.left - startRect.left)}px`);
			itemNode.style.setProperty('--sortable-drag-y', `${dy - (now.top - startRect.top)}px`);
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

	function frame() {
		const current = session;
		if (!current?.active) return;
		current.frame = 0;
		if (autoScroll) scrollStep(current);
		if (current.dirty) {
			measure();
			updatePointerTarget();
			paint();
		}
		current.frame = requestAnimationFrame(frame);
	}

	function scrollElement(node: Element, point: SortablePoint, view: Window): boolean {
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
		if (scrollY && point.x >= left && point.x <= right) {
			const speed = getEdgeScrollSpeed(point.y, top, bottom, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX);
			if (speed !== 0) {
				const before = node.scrollTop;
				node.scrollTop = before + speed;
				moved = node.scrollTop !== before;
			}
		}
		if (scrollX && point.y >= top && point.y <= bottom) {
			const speed = getEdgeScrollSpeed(point.x, left, right, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX);
			if (speed !== 0) {
				const before = node.scrollLeft;
				node.scrollLeft = before + speed;
				moved = moved || node.scrollLeft !== before;
			}
		}
		return moved;
	}

	/**
	 * Scrolls the nearest container under the pointer that can scroll toward the edge, and the
	 * window after it. A container at its end gives the scroll to the next one out.
	 */
	function scrollStep(current: PointerSession) {
		const doc = current.source.ownerDocument;
		const view = doc.defaultView;
		if (!view) return;
		const point = current.last;
		const stack = doc.elementsFromPoint?.(point.x, point.y) ?? [];
		// The item of the drag can follow the pointer. The containers around it are not the ones
		// under the pointer.
		let node: Element | null =
			stack.find((candidate) => !current.itemElement?.contains(candidate)) ?? null;
		for (; node && node !== doc.body && node !== doc.documentElement; node = node.parentElement) {
			if (scrollElement(node, point, view)) return;
		}
		const dy = getEdgeScrollSpeed(point.y, 0, view.innerHeight, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX);
		const dx = getEdgeScrollSpeed(point.x, 0, view.innerWidth, EDGE_ZONE_PX, MAX_SCROLL_SPEED_PX);
		if (dx !== 0 || dy !== 0) view.scrollBy(dx, dy);
	}

	let scrollFrame = 0;

	function handleScroll() {
		if (session?.active) {
			session.dirty = true;
			return;
		}
		// A keyboard drag measures its line again after a scroll.
		if (drag?.reason !== 'keyboard' || scrollFrame !== 0) return;
		scrollFrame = requestAnimationFrame(() => {
			scrollFrame = 0;
			const target = drag?.target;
			const list = target ? lists.get(target.listId) : undefined;
			if (!target || !list || !drag) return;
			updateDrag({
				indicator: measureKeyboardLine(list, target.index, othersOf(list, drag.itemId))
			});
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
		current.last = { x: event.clientX, y: event.clientY };
		updatePointerTarget();
		suppressClick(current.source.ownerDocument.defaultView ?? window);
		// A release outside the lists, or over a list that refuses the item, is a cancel: the item
		// stays at its place and takes the focus back.
		finish(drag?.target ? 'drop' : 'cancel', event);
	}

	function handlePointerCancel(event: PointerEvent) {
		if (!session || event.pointerId !== session.pointerId) return;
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

	/** The click that follows the release of a drag is not a click on the item. */
	function suppressClick(view: Window) {
		const swallow = (event: Event) => {
			event.preventDefault();
			event.stopPropagation();
		};
		view.addEventListener('click', swallow, true);
		view.setTimeout(() => view.removeEventListener('click', swallow, true), 0);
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
		current.itemElement?.style.removeProperty('--sortable-drag-x');
		current.itemElement?.style.removeProperty('--sortable-drag-y');
		pointerDrag = false;
	}

	// The browser decides at the touchstart whether a touch scrolls, before a listener added at
	// the press can run. Thus this listener stays on the root. It stops the scroll of a finger
	// only while that finger drags an item.
	$effect(() => {
		const node = rootRef;
		if (!node || disabled) return;
		const handleTouchMove = (event: TouchEvent) => {
			if (session?.active && event.cancelable) event.preventDefault();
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

	const sortableContext: SortableRootContext = {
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
			lists.set(list.id, list);
			return () => {
				if (lists.get(list.id) !== list) return;
				lists.delete(list.id);
				// A list that leaves during a drag can hold the item of the drag.
				if (drag && (drag.from.listId === list.id || drag.target?.listId === list.id)) {
					untrack(() => finish('cancel'));
				}
			};
		},
		registerOverlay(getElement) {
			overlays.add(getElement);
			overlayCount += 1;
			return {
				paint() {
					paintOverlaySize();
					paint();
				},
				unregister() {
					if (overlays.delete(getElement)) overlayCount -= 1;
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
		announce,
		get pendingFocusId() {
			return pendingFocusId;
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
