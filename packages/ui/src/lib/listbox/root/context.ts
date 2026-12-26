import { setContext, getContext } from 'svelte';
import { VersionedSet } from '../../primitives/versioned-collections.svelte.js';
import {
	createKeyboardNavigation,
	type KeyboardNavigationReturn,
	type NavigationCollection,
	type NavigationIntent
} from '../../primitives/keyboard-navigation.js';

/** How {@link ListBoxContext.scrollIndexIntoView} places a row. */
export type ScrollIndexOptions = {
	/** `nearest` moves as little as possible; `center` puts the row in the middle. */
	align?: 'nearest' | 'center';
	/**
	 * Keeps the row in view for a few frames after the scroll lands, for a list that just
	 * opened. A popover can resize its list after the first scroll (a max height that waits
	 * for the position), and the browser clamps the scroll to the size it had in between,
	 * which sent the list back to the top. Any scroll, wheel or key of the user stops it.
	 */
	settle?: boolean;
};

/**
 * Context object shared between ListBox and ListBox.Item components.
 * Provides state management and actions for selection and focus.
 */
export type ListBoxContext = {
	/** Current selection mode. */
	selectionMode: 'single' | 'multiple';
	/** Current selection behavior. */
	selectionBehavior: 'toggle' | 'replace';
	/** Set of disabled item keys. */
	disabledKeys: Set<string | number>;

	/** Returns a copy of the currently selected keys. */
	getSelectedKeys: () => Set<string | number>;
	/** Returns the currently focused item ID. */
	getFocusedId: () => string | number | null;
	/** Checks if an item is selected. */
	isSelected: (id: string | number) => boolean;
	/** Checks if an item is disabled. */
	isDisabled: (id: string | number) => boolean;
	/** Checks if an item is focused. */
	isFocused: (id: string | number) => boolean;
	/** Whether keyboard focus-visible should be shown for the currently focused item. */
	getFocusVisible: () => boolean;

	/** Keyboard navigation controller from the shared primitive. */
	keyboardNav: KeyboardNavigationReturn;

	/** Map of registered items with their metadata. */
	items: Map<string | number, { textValue?: string; element?: HTMLElement }>;
	/** Registers an item in the listbox. */
	registerItem: (id: string | number, textValue?: string, element?: HTMLElement) => void;
	/** Unregisters an item from the listbox. */
	unregisterItem: (id: string | number) => void;
	/** Returns all registered item IDs. */
	getItemIds: () => (string | number)[];
	/** Returns the current item count. */
	getItemCount: () => number;
	/** Subscribes to item count changes. Returns unsubscribe function. */
	subscribeToItemCount: (callback: (count: number) => void) => () => void;

	/** Selects or toggles an item based on current mode and behavior. */
	select: (id: string | number) => void;
	/**
	 * Selects an item honouring the modifier keys that were held.
	 *
	 * `shift` extends the selection from the anchor — the last item selected without
	 * modifiers — to this one, replacing whatever was selected, which is what the APG
	 * multi-select listbox pattern does. `ctrlOrMeta` forces a toggle even when
	 * `selectionBehavior` is `'replace'`. Both are ignored in single-selection mode.
	 */
	selectWithModifiers: (
		id: string | number,
		modifiers?: { shift?: boolean; ctrlOrMeta?: boolean }
	) => void;
	/** Selects every enabled item between the anchor and `id`, in list order. */
	extendSelectionTo: (id: string | number) => void;
	/** The item ranges are measured from, or `null` when there isn't one yet. */
	getAnchorId: () => string | number | null;
	/**
	 * Registers the full list of keys, in list order, for a virtualized list.
	 *
	 * Ranges are otherwise measured over the options in the DOM, which in a virtualized
	 * list is only the rendered window — a Shift range then stops at the edge of what
	 * happens to be on screen. The ListBox supplies this when it has both `items` and a
	 * `getItemKey` to read their keys with.
	 */
	setOrderedKeys: (read: (() => (string | number)[]) | null) => void;
	/** Every key in list order: the full collection when the ListBox registered one. */
	getOrderedIds: () => (string | number)[];
	/**
	 * Moves the focus to a key, and scrolls a virtualized list until its row is in the DOM.
	 * In a list that is not virtualized it is the same as `keyboardNav.focusById`.
	 */
	focusKey: (
		key: string | number,
		options?: { intent?: NavigationIntent } & ScrollIndexOptions
	) => Promise<boolean>;
	/**
	 * Registers the full collection of a virtualized list for `Home`, `End` and the typeahead.
	 * `null` returns them to the rendered options.
	 */
	setCollection: (collection: NavigationCollection | null) => void;
	/** Registers the ListBox's own implementation of {@link focusKey}. */
	setFocusKey: (
		fn: (
			key: string | number,
			options?: { intent?: NavigationIntent } & ScrollIndexOptions
		) => Promise<boolean>
	) => void;
	/** Selects all enabled items (only works in multiple mode). */
	selectAll: () => void;
	/** Sets the selection programmatically (for controlled mode). */
	setSelection: (selection: Set<string | number>) => void;
	/** Goes back to the selection at the start, as a change of the user does. */
	resetSelection: () => void;
	/** Sets the focused item ID. */
	setFocusedId: (id: string | number | null) => void;
	/** Sets whether the focused item should render keyboard focus-visible. */
	setFocusVisible: (visible: boolean) => void;

	/**
	 * Brings a row into view by its index in the full list, mounting it when the listbox is
	 * virtualized and the window hadn't reached it. Resolves once the row exists in the DOM.
	 *
	 * A no-op for an unvirtualized listbox, where every row is mounted already. Registered by
	 * the ListBox itself — the context is created before that function exists, so it starts
	 * out as the no-op and is replaced on mount.
	 */
	scrollIndexIntoView: (index: number, options?: ScrollIndexOptions) => Promise<boolean>;
	/**
	 * Whether the ListBox renders only a window of its rows.
	 *
	 * An item asks before scrolling itself into view: in a virtualized list the scroll
	 * belongs to the list, which is the only one that knows where a row *would* be — and
	 * an item nudging itself to the nearest edge undoes the placement the list just made.
	 */
	isVirtualized: () => boolean;
	/**
	 * Registers how to read that. A *getter*, registered while the ListBox initializes,
	 * rather than a value pushed from an effect: a child's effects run before its parent's,
	 * so an item would ask the question before the answer had been written and scroll itself
	 * anyway.
	 */
	setVirtualized: (isVirtualized: () => boolean) => void;
	/** Registers the ListBox's own implementation of {@link scrollIndexIntoView}. */
	setScrollIndexIntoView: (
		fn: (index: number, options?: ScrollIndexOptions) => Promise<boolean>
	) => void;

	/** Subscribes to selection changes for a specific item. Returns unsubscribe function. */
	subscribeToItem: (id: string | number, callback: (selected: boolean) => void) => () => void;
	/** Subscribes to focus changes for a specific item. Returns unsubscribe function. */
	subscribeToFocus: (id: string | number, callback: (focused: boolean) => void) => () => void;
	/** Subscribes to focus-visible state changes. Returns unsubscribe function. */
	subscribeToFocusVisible: (callback: (visible: boolean) => void) => () => void;
};

const KEY = Symbol('listbox');

/**
 * Options for creating a ListBox context.
 */
export type CreateListBoxContextOptions = {
	/** Selection mode: 'single' or 'multiple'. Default: 'single'. */
	selectionMode?: 'single' | 'multiple';
	/** Selection behavior: 'toggle' or 'replace'. Default: 'toggle'. */
	selectionBehavior?: 'toggle' | 'replace';
	/** Initial set of disabled item keys. */
	disabledKeys?: Iterable<string | number>;
	/** Whether arrow-key navigation wraps at the ends. Default false. */
	loop?: boolean;
	/** Whether typing characters moves focus to a matching item. Default false. */
	typeahead?: boolean;
	/** The selection at the start, for when the component controls the state. */
	initialSelection?: Set<string | number>;
	/** Callback fired when selection changes. */
	onSelectionChange?: (selection: Set<string | number>) => void;
	/**
	 * Whether selection is controlled by the parent. When true, `select`/`selectAll`
	 * only emit `onSelectionChange` and the parent applies the new selection back
	 * down via `setSelection`.
	 */
	isControlled?: boolean;
};

export function createListBoxContext(options: CreateListBoxContextOptions = {}): ListBoxContext {
	// Read mode/behavior through the options object at each use site so that
	// getter-based options stay reactive after creation.
	const getSelectionMode = () => options.selectionMode ?? 'single';
	const getSelectionBehavior = () => options.selectionBehavior ?? 'toggle';

	// Reactive, so runtime mutations are tracked by item-level reads.
	const disabledKeys = new VersionedSet<string | number>();
	for (const key of options.disabledKeys ?? []) disabledKeys.add(key);
	const items = new Map<string | number, { textValue?: string; element?: HTMLElement }>();

	const initialSelection = new Set<string | number>(options.initialSelection ?? []);
	let selectedKeys = new Set<string | number>(initialSelection);
	/** Where a Shift range starts: the last item selected without modifiers. */
	let anchorId: string | number | null = null;
	/** Set by a virtualized ListBox so ranges can reach rows that were never rendered. */
	let readOrderedKeys: (() => (string | number)[]) | null = null;
	const itemCallbacks = new Map<string | number, Set<(selected: boolean) => void>>();

	// Item count tracking with subscription
	const itemCountCallbacks = new Set<(count: number) => void>();

	function notifyItemCountChange() {
		const count = items.size;
		itemCountCallbacks.forEach((cb) => cb(count));
	}

	function registerItem(id: string | number, textValue?: string, element?: HTMLElement) {
		const hadItem = items.has(id);
		items.set(id, { textValue, element });
		if (!hadItem) {
			notifyItemCountChange();
		}
	}

	function unregisterItem(id: string | number) {
		items.delete(id);
		itemCallbacks.delete(id);
		// A range measured from an item that no longer exists would silently select nothing.
		// In a virtualized list, though, unregistering is just scrolling away — the anchor is
		// still part of the collection and has to survive, or a range made across a scroll
		// collapses to the single option that ended it. The `anchorId` check comes first so
		// the list order is only rebuilt for the one row that could matter.
		if (anchorId === id && !getOrderedIds().includes(id)) {
			anchorId = null;
		}
		notifyItemCountChange();
	}

	/**
	 * Ids in list order.
	 *
	 * A virtualized list registers the whole collection up front, because only its
	 * rendered window exists in the DOM and a range measured over that stops wherever the
	 * user happened to have scrolled.
	 *
	 * Otherwise: sorted by DOM position when every item has an element on the page,
	 * because registration order and render order diverge as soon as a keyed list is
	 * reordered. Falls back to registration order rather than sorting a partial set, which
	 * would interleave measured and unmeasured items into an order that matches neither.
	 */
	function getOrderedIds(): (string | number)[] {
		if (readOrderedKeys) return readOrderedKeys();

		const entries = Array.from(items.entries());
		const positioned = entries.filter(([, meta]) => meta.element?.isConnected);
		if (positioned.length !== entries.length) {
			return entries.map(([id]) => id);
		}

		positioned.sort(([, a], [, b]) => {
			const position = a.element!.compareDocumentPosition(b.element!);
			if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
			if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
			return 0;
		});
		return positioned.map(([id]) => id);
	}

	function getItemCount(): number {
		return items.size;
	}

	function subscribeToItemCount(callback: (count: number) => void): () => void {
		itemCountCallbacks.add(callback);
		// Immediately call with current count
		callback(items.size);
		return () => {
			itemCountCallbacks.delete(callback);
		};
	}

	function getItemIds(): (string | number)[] {
		return Array.from(items.keys());
	}

	function isDisabled(id: string | number): boolean {
		return disabledKeys.has(id);
	}

	function isSelected(id: string | number): boolean {
		return selectedKeys.has(id);
	}

	function getSelectedKeys(): Set<string | number> {
		return new Set(selectedKeys);
	}

	function notifyItem(id: string | number, selected: boolean) {
		const callbacks = itemCallbacks.get(id);
		if (callbacks) {
			callbacks.forEach((cb) => cb(selected));
		}
	}

	let focusedId: string | number | null = null;
	const focusCallbacks = new Map<string | number, Set<(focused: boolean) => void>>();
	let focusVisible = false;
	const focusVisibleCallbacks = new Set<(visible: boolean) => void>();

	function getFocusedId(): string | number | null {
		return focusedId;
	}

	// Strict comparison, matching how selection/disabled Sets compare keys.
	// A String() coercion here made the string id "1" and the number id 1
	// indistinguishable for focus, while the Sets kept treating them as two
	// different items. Item ids are re-typed from `data-item-id-type` before
	// they reach the context, so no coercion is needed.
	function isFocused(id: string | number): boolean {
		return focusedId === id;
	}

	function getFocusVisible(): boolean {
		return focusVisible;
	}

	function setFocusedId(newId: string | number | null) {
		focusedId = newId;

		for (const [id, callbacks] of focusCallbacks) {
			// Strict comparison (see isFocused): "1" and 1 are different items.
			const focused = newId !== null && id === newId;
			callbacks.forEach((callback) => callback(focused));
		}
	}

	function setFocusVisible(visible: boolean) {
		if (focusVisible === visible) return;
		focusVisible = visible;
		focusVisibleCallbacks.forEach((callback) => callback(visible));
	}

	function subscribeToFocus(id: string | number, callback: (focused: boolean) => void): () => void {
		if (!focusCallbacks.has(id)) {
			focusCallbacks.set(id, new Set());
		}
		focusCallbacks.get(id)!.add(callback);
		callback(isFocused(id));

		return () => {
			const callbacks = focusCallbacks.get(id);
			if (callbacks) {
				callbacks.delete(callback);
				if (callbacks.size === 0) {
					focusCallbacks.delete(id);
				}
			}
		};
	}

	function subscribeToFocusVisible(callback: (visible: boolean) => void): () => void {
		focusVisibleCallbacks.add(callback);
		callback(focusVisible);

		return () => {
			focusVisibleCallbacks.delete(callback);
		};
	}

	function subscribeToItem(id: string | number, callback: (selected: boolean) => void): () => void {
		if (!itemCallbacks.has(id)) {
			itemCallbacks.set(id, new Set());
		}
		itemCallbacks.get(id)!.add(callback);
		callback(selectedKeys.has(id));

		return () => {
			const callbacks = itemCallbacks.get(id);
			if (callbacks) {
				callbacks.delete(callback);
				if (callbacks.size === 0) {
					itemCallbacks.delete(id);
				}
			}
		};
	}

	function applySelection(newSelection: Set<string | number>) {
		const previouslySelected = selectedKeys;
		selectedKeys = new Set(newSelection);

		previouslySelected.forEach((prevId) => {
			if (!selectedKeys.has(prevId)) {
				notifyItem(prevId, false);
			}
		});

		selectedKeys.forEach((newId) => {
			if (!previouslySelected.has(newId)) {
				notifyItem(newId, true);
			}
		});
	}

	function commitSelection(newSelection: Set<string | number>) {
		if (options.isControlled) {
			// Controlled mode: emit the change and let the parent push the new
			// selection back down through `setSelection`.
			options.onSelectionChange?.(new Set(newSelection));
			return;
		}

		applySelection(newSelection);
		options.onSelectionChange?.(new Set(selectedKeys));
	}

	function computeNextSelection(id: string | number): Set<string | number> {
		const wasSelected = selectedKeys.has(id);

		if (getSelectionMode() === 'single') {
			if (getSelectionBehavior() === 'toggle') {
				return wasSelected ? new Set() : new Set([id]);
			}
			return new Set([id]);
		}

		const nextSelection = new Set(selectedKeys);
		if (getSelectionBehavior() === 'toggle') {
			if (wasSelected) {
				nextSelection.delete(id);
			} else {
				nextSelection.add(id);
			}
		} else {
			nextSelection.add(id);
		}
		return nextSelection;
	}

	function select(id: string | number) {
		if (isDisabled(id)) return;

		// Any unmodified selection re-anchors: the next Shift range is measured from here.
		anchorId = id;
		commitSelection(computeNextSelection(id));
	}

	function extendSelectionTo(id: string | number) {
		if (getSelectionMode() !== 'multiple') return;

		const ordered = getOrderedIds();
		const from = ordered.indexOf(anchorId ?? id);
		const to = ordered.indexOf(id);
		if (from === -1 || to === -1) return;

		const [start, end] = from <= to ? [from, to] : [to, from];
		const next = new Set<string | number>();
		for (let index = start; index <= end; index += 1) {
			const key = ordered[index];
			if (!isDisabled(key)) next.add(key);
		}

		// The range REPLACES the selection rather than adding to it: dragging a Shift range
		// back and forth has to shrink it again, which only works if each extension is
		// recomputed from the anchor.
		commitSelection(next);
	}

	function selectWithModifiers(
		id: string | number,
		modifiers?: { shift?: boolean; ctrlOrMeta?: boolean }
	) {
		if (isDisabled(id)) return;

		if (modifiers?.shift && getSelectionMode() === 'multiple') {
			// First Shift press with nothing anchored yet: the item the user was on is the
			// start of the range.
			if (anchorId === null) {
				anchorId = focusedId ?? id;
			}
			extendSelectionTo(id);
			return;
		}

		if (modifiers?.ctrlOrMeta && getSelectionMode() === 'multiple') {
			// Toggle regardless of `selectionBehavior`: with `'replace'` a plain click clears
			// the rest, and Ctrl/Cmd+click is how you add one item without losing them.
			anchorId = id;
			const next = new Set(selectedKeys);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			commitSelection(next);
			return;
		}

		select(id);
	}

	function selectAll() {
		if (getSelectionMode() !== 'multiple') return;

		// The whole collection of a virtualized list, not only the rows that are mounted.
		const enabledIds = (readOrderedKeys ? readOrderedKeys() : getItemIds()).filter(
			(id) => !isDisabled(id)
		);
		commitSelection(new Set(enabledIds));
	}

	function setSelection(newSelection: Set<string | number>) {
		applySelection(newSelection);
	}

	function resetSelection() {
		anchorId = null;
		const isSame =
			selectedKeys.size === initialSelection.size &&
			Array.from(initialSelection).every((id) => selectedKeys.has(id));
		if (!isSame) commitSelection(new Set(initialSelection));
	}

	let readVirtualized: () => boolean = () => false;
	let collection: NavigationCollection | null = null;
	let focusKeyImpl: (
		key: string | number,
		options?: { intent?: NavigationIntent } & ScrollIndexOptions
	) => Promise<boolean> = async (key, focusOptions) => {
		keyboardNav.focusById(key, focusOptions?.intent);
		return true;
	};
	let scrollIndexIntoViewImpl: (
		index: number,
		options?: ScrollIndexOptions
	) => Promise<boolean> = async () => false;

	const keyboardNav = createKeyboardNavigation({
		orientation: 'vertical',
		// Getter-based so reactive prop changes are honoured after creation.
		loop: () => options.loop ?? false,
		typeahead: () => options.typeahead ?? false,
		itemSelector: '[data-navigation-item]:not([data-disabled])',
		onSelect: (id) => {
			select(id);
		},
		onFocusChange: (id, _element, intent) => {
			setFocusedId(id);
			if (!intent?.extend || id === null) return;
			// With nothing anchored, a Shift+Arrow starts its range at the item the user was
			// standing on — which only `intent.from` still knows, since focusing the new item
			// already moved `focusedId`.
			if (anchorId === null) {
				anchorId = intent.from ?? id;
			}
			extendSelectionTo(id);
		},
		// `selectAll` checks the selection mode at call time so runtime mode
		// changes are respected.
		onSelectAll: selectAll,
		homeEndKeys: true,
		collection: () => collection
	});

	const ctx: ListBoxContext = {
		get selectionMode() {
			return getSelectionMode();
		},
		get selectionBehavior() {
			return getSelectionBehavior();
		},
		disabledKeys,
		getSelectedKeys,
		getFocusedId,
		isSelected,
		isDisabled,
		isFocused,
		getFocusVisible,
		keyboardNav,
		items,
		registerItem,
		unregisterItem,
		getItemIds,
		getItemCount,
		subscribeToItemCount,
		select,
		selectWithModifiers,
		extendSelectionTo,
		getAnchorId: () => anchorId,
		setOrderedKeys: (read) => {
			readOrderedKeys = read;
		},
		getOrderedIds,
		focusKey: (key, focusOptions) => focusKeyImpl(key, focusOptions),
		setCollection: (next) => {
			collection = next;
		},
		setFocusKey: (fn) => {
			focusKeyImpl = fn;
		},
		selectAll,
		setSelection,
		resetSelection,
		setFocusedId,
		setFocusVisible,
		isVirtualized: () => readVirtualized(),
		setVirtualized: (next) => {
			readVirtualized = next;
		},
		scrollIndexIntoView: (index, options) => scrollIndexIntoViewImpl(index, options),
		setScrollIndexIntoView: (fn) => {
			scrollIndexIntoViewImpl = fn;
		},
		subscribeToItem,
		subscribeToFocus,
		subscribeToFocusVisible
	};

	setContext(KEY, ctx);
	return ctx;
}

export function useListBoxContext(): ListBoxContext {
	const ctx = getContext<ListBoxContext>(KEY);
	if (!ctx) {
		throw new Error('useListBoxContext must be used within a ListBox component');
	}
	return ctx;
}
