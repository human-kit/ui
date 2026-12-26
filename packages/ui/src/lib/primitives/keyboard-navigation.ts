import type { Writable } from 'svelte/store';
import { isRtl } from '../internal/rtl.js';

/**
 * A writable store with the contract of `svelte/store` (and its `safe_not_equal` check), without
 * the store module: a list that never reads its focus as a store does not carry it.
 */
function writable<T>(value: T): Writable<T> {
	const subscribers = new Set<(value: T) => void>();
	const set = (next: T) => {
		const changed =
			// NaN is equal to NaN here, as in Svelte.
			value !== value
				? next === next
				: value !== next ||
					(value !== null && typeof value === 'object') ||
					typeof value === 'function';
		if (!changed) return;
		value = next;
		for (const run of [...subscribers]) run(value);
	};
	return {
		subscribe(run) {
			subscribers.add(run);
			run(value);
			return () => subscribers.delete(run);
		},
		set,
		update: (updater) => set(updater(value))
	};
}

export type KeyboardNavigationOrientation = 'vertical' | 'horizontal' | 'both';

/**
 * Why the focus moved, for consumers that do more than move a highlight.
 *
 * `extend` is set when the key was pressed with Shift held — the multi-select
 * listbox pattern, where arrowing extends the selection from an anchor instead of
 * just walking it. Programmatic moves (`focusNext()`, `focusById()`) carry no
 * intent at all, so a consumer that ignores this argument behaves exactly as before.
 */
export type NavigationIntent = {
	extend?: boolean;
	/**
	 * The item focus moved away from. Reported because the consumer cannot recover it
	 * afterwards: `focusItem` focuses the element before it notifies, and the focused
	 * element's own `focus` handler has already overwritten the consumer's idea of where
	 * focus was by the time this runs.
	 */
	from?: string | number | null;
};

/**
 * A collection that holds more items than the DOM does, such as a virtualized list.
 *
 * The navigation otherwise walks the items it finds in the container, and in a virtualized
 * list those are only the rows near the viewport: `Home`, `End` and the typeahead stopped at
 * the edge of that window. With a collection, those three read the full list of keys, and
 * `focusKey` brings the target row into the DOM before it takes the focus.
 */
export type NavigationCollection = {
	/** Every key, in list order, mounted or not. */
	keys: () => (string | number)[];
	/** Whether the key is disabled. The navigation skips it. */
	isDisabled: (key: string | number) => boolean;
	/** The text that the typeahead compares with. */
	getText: (key: string | number) => string;
	/**
	 * Mounts the row of the key when it is not in the DOM, and focuses it. A promise that
	 * resolves to `false` says the row never came, and the next key press starts again from
	 * the focused row.
	 */
	focusKey: (key: string | number, intent?: NavigationIntent) => void | Promise<boolean>;
};

export type KeyboardNavigationOptions = {
	/**
	 * Orientation of the navigation
	 * - 'vertical': ArrowUp/ArrowDown for navigation
	 * - 'horizontal': ArrowLeft/ArrowRight for navigation, mirrored in a right-to-left container
	 * - 'both': All arrow keys for navigation
	 * Accepts a getter so the value can change reactively after creation.
	 */
	orientation?: KeyboardNavigationOrientation | (() => KeyboardNavigationOrientation);

	/**
	 * Whether navigation wraps around at the ends.
	 * Accepts a getter so the value can change reactively after creation.
	 */
	loop?: boolean | (() => boolean);

	/**
	 * Selector for finding navigable items within the container.
	 * Accepts a getter so the value can change reactively after creation.
	 */
	itemSelector?: string | (() => string);

	/**
	 * Callback when an item is selected (Enter/Space)
	 */
	onSelect?: (id: string | number, element: HTMLElement) => void;

	/**
	 * Callback when focused item changes
	 */
	onFocusChange?: (
		id: string | number | null,
		element: HTMLElement | null,
		intent?: NavigationIntent
	) => void;

	/**
	 * Callback for Ctrl+A (select all)
	 */
	onSelectAll?: () => void;

	/**
	 * Whether to handle Home/End keys
	 */
	homeEndKeys?: boolean;

	/**
	 * Whether to handle typeahead (character search).
	 * Accepts a getter so the value can change reactively after creation.
	 */
	typeahead?: boolean | (() => boolean);

	/**
	 * The full collection, when the DOM holds only part of it. `Home`, `End` and the typeahead
	 * use it in place of the rendered items. Return `null` to use the DOM.
	 */
	collection?: () => NavigationCollection | null;
};

export type KeyboardNavigationState = {
	focusedId: Writable<string | number | null>;
	focusedElement: Writable<HTMLElement | null>;
};

/**
 * Every navigable container registers itself here so a parent navigation scope can tell
 * when an item (or keydown target) actually belongs to a *nested* widget. Without this, a
 * `ListBox` or another menu rendered inside a `Menu.Content` would have its options matched
 * by the parent's `itemSelector` and its keystrokes hijacked by the parent's handler.
 */
const navigationContainers = new WeakSet<HTMLElement>();

const DEFAULT_ITEM_SELECTOR = '[data-navigation-item]:not([data-disabled])';

export type KeyboardNavigationReturn = {
	/** Current state stores */
	state: KeyboardNavigationState;

	/** Svelte action to attach to container */
	action: (node: HTMLElement) => { destroy: () => void };

	/** Programmatic navigation methods */
	focusNext: (intent?: NavigationIntent) => void;
	focusPrevious: (intent?: NavigationIntent) => void;
	focusFirst: (intent?: NavigationIntent) => void;
	focusLast: (intent?: NavigationIntent) => void;
	focusById: (id: string | number, intent?: NavigationIntent) => void;
	setCurrentId: (id: string | number | null) => void;
	/**
	 * Focuses the container itself and leaves every item without the highlight. The arrow keys
	 * then start at the first or the last item. For a widget that a pointer opened.
	 */
	focusContainer: () => void;

	/** Update items (call after DOM changes) */
	updateItems: () => void;

	/**
	 * Searches with a printable character, the same as a key press on the container. For a
	 * widget that opens on a character typed outside the container, such as a select: the
	 * character is applied once the items exist.
	 */
	typeahead: (char: string) => void;
};

/**
 * Creates a keyboard navigation controller for list-like components.
 * Implements WAI-ARIA patterns for keyboard navigation.
 *
 * @example
 * ```svelte
 * <script>
 *   import { createKeyboardNavigation } from '$lib/primitives/keyboard-navigation';
 *
 *   const { action, state, focusNext } = createKeyboardNavigation({
 *     orientation: 'vertical',
 *     onSelect: (id) => console.log('Selected:', id)
 *   });
 * </script>
 *
 * <div use:action>
 *   <div data-navigation-item data-item-id="1">Item 1</div>
 *   <div data-navigation-item data-item-id="2">Item 2</div>
 * </div>
 * ```
 */
export function createKeyboardNavigation(
	options: KeyboardNavigationOptions = {}
): KeyboardNavigationReturn {
	const { onSelect, onFocusChange, onSelectAll, homeEndKeys = true } = options;

	// `orientation`, `loop`, `itemSelector` and `typeahead` may be getters so they can change
	// reactively after creation.
	const getOrientation = () =>
		typeof options.orientation === 'function'
			? options.orientation()
			: (options.orientation ?? 'vertical');
	const getItemSelector = () =>
		typeof options.itemSelector === 'function'
			? options.itemSelector()
			: (options.itemSelector ?? DEFAULT_ITEM_SELECTOR);
	const getLoop = () =>
		typeof options.loop === 'function' ? options.loop() : (options.loop ?? false);
	const getTypeahead = () =>
		typeof options.typeahead === 'function' ? options.typeahead() : (options.typeahead ?? false);

	const focusedId = writable<string | number | null>(null);
	const focusedElement = writable<HTMLElement | null>(null);

	let container: HTMLElement | null = null;
	let items: HTMLElement[] = [];
	let typeaheadBuffer = '';
	let typeaheadTimeout: ReturnType<typeof setTimeout> | null = null;
	// Set while `focusContainer` runs, thus the focus handler of the container keeps the focus.
	let holdContainerFocus = false;

	/** Nearest ancestor registered as a navigation container, or `null` if none. */
	function nearestNavigationContainer(element: HTMLElement): HTMLElement | null {
		let current: HTMLElement | null = element.parentElement;
		while (current) {
			if (navigationContainers.has(current)) return current;
			current = current.parentElement;
		}
		return null;
	}

	function getItems(): HTMLElement[] {
		if (!container) return [];
		const scope = container;
		// Exclude items owned by a nested navigation widget (e.g. a ListBox or another menu
		// embedded in this container's content); those have their own keyboard handling.
		return Array.from(scope.querySelectorAll<HTMLElement>(getItemSelector())).filter(
			(el) => nearestNavigationContainer(el) === scope
		);
	}

	/**
	 * Whether this controller should act on a keydown. We only drive navigation when focus is
	 * on the container itself or on one of *our* items — never when it sits on an input, a
	 * button, or an item owned by a nested widget, which must own their own keys (typing,
	 * caret movement, activation).
	 */
	function isNavigableTarget(target: EventTarget | null): boolean {
		if (!container) return false;
		if (target === container) return true;
		if (!(target instanceof HTMLElement)) return false;
		return target.matches(getItemSelector()) && nearestNavigationContainer(target) === container;
	}

	function updateItems() {
		items = getItems();
		// Note: tabIndex is now controlled by Svelte components via isFocused state
		// The primitive only manages focus() calls and notifies about focus changes
	}

	function getItemId(element: HTMLElement): string | number | null {
		const rawId = element.dataset.itemId;
		if (rawId === undefined) return null;

		const idType = element.dataset.itemIdType;
		if (idType === 'number') {
			const parsed = Number(rawId);
			return Number.isNaN(parsed) ? rawId : parsed;
		}

		return rawId;
	}

	function focusItem(element: HTMLElement | null, intent?: NavigationIntent) {
		pendingKey = null;
		let previousId: string | number | null = null;
		focusedId.subscribe((value) => (previousId = value))();
		const resolvedIntent = intent ? { ...intent, from: previousId } : undefined;

		if (!element) {
			focusedId.set(null);
			focusedElement.set(null);
			onFocusChange?.(null, null, resolvedIntent);
			return;
		}

		const id = getItemId(element);
		focusedId.set(id);
		focusedElement.set(element);

		// Note: tabIndex is controlled by Svelte via isFocused state
		// We just call focus() and notify - the component will react to onFocusChange
		element.focus();
		onFocusChange?.(id, element, resolvedIntent);
	}

	function getCurrentIndex(): number {
		// The live DOM focus wins: a native focus change (mouse click, script `.focus()`, focus
		// restoration) can move focus without going through `focusItem`, leaving the internal
		// store stale — navigating from the store would then jump from the wrong item.
		const active = document.activeElement;
		if (active instanceof HTMLElement) {
			const idx = items.indexOf(active);
			if (idx !== -1) return idx;
		}

		// Fall back to the internal store (covers virtual focus, where DOM focus sits on the
		// container rather than on an item).
		let currentElement: HTMLElement | null = null;
		focusedElement.subscribe((el) => (currentElement = el))();
		return currentElement ? items.indexOf(currentElement) : -1;
	}

	function focusNext(intent?: NavigationIntent) {
		const collection = getCollection();
		if (collection) {
			stepCollection(collection, 1, intent);
			return;
		}
		items = getItems();
		if (items.length === 0) return;

		const currentIdx = getCurrentIndex();
		let nextIdx: number;

		if (currentIdx === -1) {
			nextIdx = 0;
		} else if (getLoop()) {
			nextIdx = (currentIdx + 1) % items.length;
		} else {
			nextIdx = Math.min(currentIdx + 1, items.length - 1);
		}

		focusItem(items[nextIdx], intent);
	}

	function focusPrevious(intent?: NavigationIntent) {
		const collection = getCollection();
		if (collection) {
			stepCollection(collection, -1, intent);
			return;
		}
		items = getItems();
		if (items.length === 0) return;

		const currentIdx = getCurrentIndex();
		let prevIdx: number;

		if (currentIdx === -1) {
			prevIdx = items.length - 1;
		} else if (getLoop()) {
			prevIdx = (currentIdx - 1 + items.length) % items.length;
		} else {
			prevIdx = Math.max(currentIdx - 1, 0);
		}

		focusItem(items[prevIdx], intent);
	}

	function getCollection(): NavigationCollection | null {
		return options.collection?.() ?? null;
	}

	/**
	 * The key a collection move asked for and that has not taken the focus yet: its row may
	 * still be on its way into the DOM. The next key press moves on from it, not from the row
	 * the focus is still on, thus fast presses are not lost.
	 */
	let pendingKey: string | number | null = null;

	function requestCollectionKey(
		collection: NavigationCollection,
		key: string | number,
		intent?: NavigationIntent
	) {
		pendingKey = key;
		const result = collection.focusKey(key, intent);
		if (result instanceof Promise) {
			void result.then((landed) => {
				if (!landed && pendingKey === key) pendingKey = null;
			});
		}
	}

	/** The key the user is on: the focused item in the DOM, or the last one the store holds. */
	function getCurrentKey(): string | number | null {
		if (pendingKey !== null) return pendingKey;
		const active = document.activeElement;
		if (active instanceof HTMLElement && items.includes(active)) {
			return getItemId(active);
		}
		let current: string | number | null = null;
		focusedId.subscribe((value) => (current = value))();
		return current;
	}

	function focusCollectionEnd(
		collection: NavigationCollection,
		end: 'first' | 'last',
		intent?: NavigationIntent
	) {
		const keys = collection.keys();
		const ordered = end === 'first' ? keys : [...keys].reverse();
		const target = ordered.find((key) => !collection.isDisabled(key));
		if (target !== undefined) requestCollectionKey(collection, target, intent);
	}

	/**
	 * One step over the whole collection. In a virtualized list the next row can be outside
	 * the window, or rendered but out of view: the browser scrolls a focused row only until a
	 * part of it shows, and a step that walked the DOM stopped at the last rendered row.
	 */
	function stepCollection(
		collection: NavigationCollection,
		step: 1 | -1,
		intent?: NavigationIntent
	) {
		const keys = collection.keys();
		if (keys.length === 0) return;
		const current = getCurrentKey();
		const currentIdx =
			current === null ? -1 : keys.findIndex((key) => String(key) === String(current));
		const loop = getLoop();
		let index = currentIdx === -1 ? (step === 1 ? -1 : keys.length) : currentIdx;
		for (let visited = 0; visited < keys.length; visited += 1) {
			index += step;
			if (index < 0 || index >= keys.length) {
				if (!loop || currentIdx === -1) return;
				index = step === 1 ? 0 : keys.length - 1;
			}
			if (!collection.isDisabled(keys[index])) {
				if (index !== currentIdx) requestCollectionKey(collection, keys[index], intent);
				return;
			}
		}
	}

	function focusFirst(intent?: NavigationIntent) {
		const collection = getCollection();
		if (collection) {
			focusCollectionEnd(collection, 'first', intent);
			return;
		}
		items = getItems();
		if (items.length === 0) return;
		focusItem(items[0], intent);
	}

	function focusLast(intent?: NavigationIntent) {
		const collection = getCollection();
		if (collection) {
			focusCollectionEnd(collection, 'last', intent);
			return;
		}
		items = getItems();
		if (items.length === 0) return;
		focusItem(items[items.length - 1], intent);
	}

	function focusById(id: string | number, intent?: NavigationIntent) {
		items = getItems();
		const element = items.find((el) => {
			const itemId = getItemId(el);
			return itemId === id || String(itemId) === String(id);
		});
		if (element) {
			focusItem(element, intent);
		}
	}

	function setCurrentId(id: string | number | null) {
		pendingKey = null;
		if (id === null) {
			focusedId.set(null);
			focusedElement.set(null);
			onFocusChange?.(null, null);
			return;
		}

		items = getItems();
		const element = items.find((el) => {
			const itemId = getItemId(el);
			return itemId === id || String(itemId) === String(id);
		});

		focusedId.set(id);
		focusedElement.set(element ?? null);
		onFocusChange?.(id, element ?? null);
	}

	/** The same search as over the DOM, with the same wrap, over every key of the collection. */
	function typeaheadCollection(collection: NavigationCollection, search: string) {
		const keys = collection.keys();
		const current = getCurrentKey();
		const currentIdx =
			current === null ? -1 : keys.findIndex((key) => String(key) === String(current));
		const ordered =
			currentIdx === -1 ? keys : [...keys.slice(currentIdx + 1), ...keys.slice(0, currentIdx + 1)];
		const match = ordered.find(
			(key) =>
				!collection.isDisabled(key) &&
				collection.getText(key).trim().toLowerCase().startsWith(search)
		);
		if (match !== undefined) requestCollectionKey(collection, match);
	}

	function handleTypeahead(char: string) {
		if (!getTypeahead()) return;

		if (typeaheadTimeout) {
			clearTimeout(typeaheadTimeout);
		}

		typeaheadBuffer += char.toLowerCase();

		items = getItems();

		// APG: pressing the same character repeatedly cycles through the items starting with
		// it, so a buffer made of one repeated character collapses to a single-character search.
		const isRepeatedChar =
			typeaheadBuffer.length > 1 &&
			typeaheadBuffer.split('').every((c) => c === typeaheadBuffer[0]);
		const search = isRepeatedChar ? typeaheadBuffer[0] : typeaheadBuffer;

		// APG: the search starts AFTER the currently focused item and wraps around, so typeahead
		// cycles through matches instead of sticking on the first one. The current item stays in
		// the candidate list as the LAST entry, so a growing multi-character buffer can still
		// confirm it. With nothing focused, this is a plain first-match-from-start search.
		const collection = getCollection();
		if (collection) {
			typeaheadCollection(collection, search);
		} else {
			// APG: the search starts AFTER the currently focused item and wraps around, so
			// typeahead cycles through matches instead of sticking on the first one. The current
			// item stays in the candidate list as the LAST entry, so a growing multi-character
			// buffer can still confirm it. With nothing focused, this is a plain
			// first-match-from-start search.
			const currentIdx = getCurrentIndex();
			const ordered =
				currentIdx === -1
					? items
					: [...items.slice(currentIdx + 1), ...items.slice(0, currentIdx + 1)];

			const match = ordered.find((el) => {
				// Prefer an explicit text value (e.g. Menu.Item's `textValue` exposed as
				// `data-text-value`) over the rendered text content.
				const text = (el.dataset.textValue ?? el.textContent)?.trim().toLowerCase() || '';
				return text.startsWith(search);
			});

			if (match) {
				focusItem(match);
			}
		}

		typeaheadTimeout = setTimeout(() => {
			typeaheadBuffer = '';
		}, 500);
	}

	function handleKeydown(event: KeyboardEvent) {
		// Bail when focus is on nested/interactive content so it keeps its native key behaviour.
		if (!isNavigableTarget(event.target)) return;

		const { key, ctrlKey, metaKey } = event;

		const orientation = getOrientation();

		// The left and right arrows are places on the screen. Right to left, the next item is at
		// the left.
		const [forward, back] =
			orientation !== 'vertical' && isRtl(container)
				? ['ArrowLeft', 'ArrowRight']
				: ['ArrowRight', 'ArrowLeft'];

		const nextKeys =
			orientation === 'horizontal'
				? [forward]
				: orientation === 'vertical'
					? ['ArrowDown']
					: ['ArrowDown', forward];

		const prevKeys =
			orientation === 'horizontal'
				? [back]
				: orientation === 'vertical'
					? ['ArrowUp']
					: ['ArrowUp', back];

		// Shift turns a move into an extension of the selection from the anchor — the
		// multi-select listbox pattern. The move itself is unchanged; only consumers that
		// read the intent do anything extra with it.
		const intent: NavigationIntent | undefined = event.shiftKey ? { extend: true } : undefined;

		if (nextKeys.includes(key)) {
			event.preventDefault();
			focusNext(intent);
			return;
		}

		if (prevKeys.includes(key)) {
			event.preventDefault();
			focusPrevious(intent);
			return;
		}

		// NOTE: key repeat is only suppressed for keys this handler actually consumes
		// (Enter/Space, below). A blanket `preventDefault` on every repeating key blocked a
		// held Tab from leaving the widget (a mini keyboard trap) and disabled Home/End repeat.

		// Home/End (repeat allowed — they're idempotent jumps)
		if (homeEndKeys) {
			if (key === 'Home') {
				event.preventDefault();
				focusFirst(intent);
				return;
			}

			if (key === 'End') {
				event.preventDefault();
				focusLast(intent);
				return;
			}
		}

		// Selection — consume the key (prevent page scroll on Space) but only act on the
		// initial press, so holding Enter/Space doesn't re-trigger the selection.
		if (key === 'Enter' || key === ' ') {
			event.preventDefault();
			if (event.repeat) return;

			const active = document.activeElement as HTMLElement;
			items = getItems();

			if (active && items.includes(active)) {
				const id = getItemId(active);
				if (id !== null) {
					onSelect?.(id, active);
				}
			}
			return;
		}

		// Select all (Ctrl+A / Cmd+A)
		if ((ctrlKey || metaKey) && (key === 'a' || key === 'A')) {
			if (onSelectAll) {
				event.preventDefault();
				onSelectAll();
				return;
			}
		}

		// Typeahead (single printable character)
		if (getTypeahead() && key.length === 1 && !ctrlKey && !metaKey) {
			handleTypeahead(key);
		}
	}

	function action(node: HTMLElement) {
		container = node;
		navigationContainers.add(node);
		updateItems();

		node.addEventListener('keydown', handleKeydown);

		// Handle focus on container
		function handleContainerFocus(event: FocusEvent) {
			// If focusing container directly (not an item), focus first item
			if (event.target === node) {
				if (holdContainerFocus) return;
				// Focus moving backwards out of an item (Shift+Tab) lands on the
				// container; re-capturing it trapped keyboard users inside the
				// widget — let the browser continue past it instead.
				const related = event.relatedTarget as Node | null;
				if (related && node.contains(related)) return;
				items = getItems();
				if (items.length > 0) {
					// Focus the item with tabIndex 0 or first item
					const tabbable = items.find((el) => el.tabIndex === 0) || items[0];
					focusItem(tabbable);
				}
			}
		}

		node.addEventListener('focus', handleContainerFocus, true);

		return {
			destroy() {
				node.removeEventListener('keydown', handleKeydown);
				node.removeEventListener('focus', handleContainerFocus, true);
				navigationContainers.delete(node);
				container = null;
				if (typeaheadTimeout) {
					clearTimeout(typeaheadTimeout);
				}
			}
		};
	}

	function focusContainer() {
		if (!container) return;
		focusItem(null);
		holdContainerFocus = true;
		try {
			container.focus({ preventScroll: true });
		} finally {
			holdContainerFocus = false;
		}
	}

	return {
		state: {
			focusedId,
			focusedElement
		},
		action,
		focusNext,
		focusPrevious,
		focusFirst,
		focusLast,
		focusById,
		setCurrentId,
		focusContainer,
		updateItems,
		typeahead: handleTypeahead
	};
}

/**
 * Simple Svelte action for roving tabindex without state management.
 * Use this for simpler cases where you don't need programmatic control.
 */
export function rovingTabindex(
	container: HTMLElement,
	options: Pick<KeyboardNavigationOptions, 'orientation' | 'loop' | 'itemSelector'> = {}
) {
	if (typeof document === 'undefined') {
		return {
			update: (
				_newOptions: Pick<KeyboardNavigationOptions, 'orientation' | 'loop' | 'itemSelector'> = {}
			) => {},
			destroy: () => {}
		};
	}

	// Every option is routed through a getter reading the LATEST options object, so
	// `update` (called by Svelte when the action's parameter changes) makes post-mount
	// orientation/loop/itemSelector changes effective instead of silently dropping them.
	let currentOptions = options;

	const { action, updateItems } = createKeyboardNavigation({
		orientation: () => {
			const value = currentOptions.orientation;
			return (typeof value === 'function' ? value() : value) ?? 'vertical';
		},
		loop: () => {
			const value = currentOptions.loop;
			return (typeof value === 'function' ? value() : value) ?? false;
		},
		itemSelector: () => {
			const value = currentOptions.itemSelector;
			return (typeof value === 'function' ? value() : value) ?? DEFAULT_ITEM_SELECTOR;
		}
	});
	const cleanup = action(container);

	return {
		update(
			newOptions: Pick<KeyboardNavigationOptions, 'orientation' | 'loop' | 'itemSelector'> = {}
		) {
			currentOptions = newOptions;
			updateItems();
		},
		destroy: cleanup.destroy
	};
}
