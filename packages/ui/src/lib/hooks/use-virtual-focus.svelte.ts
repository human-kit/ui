/**
 * useVirtualFocus - A reusable hook for virtual focus navigation.
 *
 * Implements the aria-activedescendant pattern for keyboard navigation
 * in composite widgets like ComboBox, Menu, Select, TreeView, etc.
 *
 * Features:
 * - Virtual focus state (focusedId)
 * - Item registration/unregistration
 * - Navigation (next, previous, first, last, pageUp, pageDown)
 * - DOM order caching for performance
 * - Scoped queries via containerRef
 *
 * @example
 * ```svelte
 * <script>
 *   import { useVirtualFocus } from '$lib/hooks/use-virtual-focus.svelte';
 *
 *   const nav = useVirtualFocus({
 *     instanceId: 'my-list',
 *     containerRef: () => listboxElement
 *   });
 *
 *   // Use nav.focusedId, nav.next(), nav.register(), etc.
 *   // PageSize is calculated automatically based on item count
 * </script>
 * ```
 */

import { untrack } from 'svelte';
import { VersionedMap, VersionedSet } from '../primitives/versioned-collections.svelte.js';

export type VirtualFocusOptions = {
	/** Unique ID prefix for item identification */
	instanceId: string;
	/** Prefix for item IDs in the DOM (default: 'combobox-item') */
	itemPrefix?: string;
	/** Reference to container element for scoped DOM queries */
	containerRef?: () => HTMLElement | null;
	/**
	 * The authoritative item order, when the caller has one.
	 *
	 * Navigation otherwise reads the order off the DOM, which is only the same thing while
	 * every item is mounted. A virtualized list mounts a window of rows, so without this
	 * `last()` would land on the last *rendered* item and `next()` would stop at the edge of
	 * that window. Return `undefined` to fall back to the DOM order.
	 */
	orderedIds?: () => (string | number)[] | undefined;
	/** The items that the keys and a pending direction go past. */
	skips?: (id: string | number) => boolean;
};

export type VirtualFocusReturn = {
	// State (getters)
	readonly focusedId: string | number | null;
	readonly itemIds: (string | number)[];
	readonly itemLabels: Map<string | number, string>;
	readonly pendingFocusDirection: 'first' | 'last' | null;

	// Navigation
	next: () => void;
	previous: () => void;
	/** Focuses the first item, or the first one that `accepts` returns true for. */
	first: (accepts?: (id: string | number) => boolean) => void;
	last: () => void;
	pageUp: () => void;
	pageDown: () => void;

	// Registration
	register: (id: string | number, label: string) => void;
	unregister: (id: string | number) => void;

	// Control
	setFocused: (id: string | number | null) => void;
	setPendingDirection: (direction: 'first' | 'last' | null) => void;
	reset: () => void;
	invalidateCache: () => void;
};

export function useVirtualFocus(options: VirtualFocusOptions): VirtualFocusReturn {
	const {
		instanceId,
		itemPrefix = 'combobox-item',
		containerRef,
		orderedIds: getOrderedIds,
		skips
	} = options;

	// Internal state
	let focusedId: string | number | null = $state(null);
	// A set, and the array of it that a reader gets: a list of thousands registers and unregisters
	// each item on its own, and a copy of the array for each one is quadratic.
	const registered = new VersionedSet<string | number>();
	let registeredIds: (string | number)[] | null = null;
	const itemLabels = new VersionedMap<string | number, string>();
	let pendingFocusDirection: 'first' | 'last' | null = $state(null);
	let cachedItemOrder: (string | number)[] | null = $state.raw(null);
	// Tracks the scheduled consumption of a pending direction (see register).
	let consumptionScheduled = false;

	/** The registered ids, in the order of the registration: the same array until one changes. */
	function getItemIds(): (string | number)[] {
		// Also with the array there: this read is what tracks the set.
		void registered.size;
		return (registeredIds ??= [...registered]);
	}

	/**
	 * Smart page size calculation based on number of registered items.
	 * Ensures PageUp/PageDown jump a reasonable amount regardless of list size.
	 */
	const pageSize = $derived(
		registered.size === 0 ? 10 : Math.max(5, Math.min(10, Math.ceil(registered.size / 3)))
	);

	/** The ids that the keys can go to, in order. */
	function getItemIdsInOrder(): (string | number)[] {
		const ids = getAllItemIdsInOrder();
		return skips ? ids.filter((id) => !skips(id)) : ids;
	}

	/**
	 * Get item IDs in DOM order.
	 * Uses cache when available, queries DOM otherwise.
	 */
	function getAllItemIdsInOrder(): (string | number)[] {
		// Given order wins over the DOM, and is never cached: it is derived from the caller's
		// own list, which already changes exactly when the order does.
		const given = getOrderedIds?.();
		if (given !== undefined) {
			return given;
		}

		if (cachedItemOrder !== null) {
			return cachedItemOrder;
		}

		const selector = `[id^="${itemPrefix}-${instanceId}-"]`;
		const queryRoot = containerRef?.() ?? document;
		const itemElements = queryRoot.querySelectorAll(selector);

		if (itemElements.length === 0) {
			cachedItemOrder = getItemIds();
			return cachedItemOrder;
		}

		const orderedIds: (string | number)[] = [];
		const prefix = `${itemPrefix}-${instanceId}-`;
		// One lookup table rather than a search of `itemIds` for each element: a combobox that
		// highlights its first match reads the order again on each key.
		// A plain map: it is made, read and dropped in this call.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const idsByText = new Map<string, string | number>();
		for (const id of registered) {
			if (!idsByText.has(String(id))) idsByText.set(String(id), id);
		}

		itemElements.forEach((el) => {
			const fullId = el.getAttribute('id');
			if (fullId && fullId.startsWith(prefix)) {
				const rawId = fullId.substring(prefix.length);
				const registeredId = idsByText.get(rawId);
				if (registeredId !== undefined) {
					orderedIds.push(registeredId);
				}
			}
		});

		cachedItemOrder = orderedIds;
		return cachedItemOrder;
	}

	// Navigation functions
	function next() {
		const orderedIds = getItemIdsInOrder();
		if (orderedIds.length === 0) return;

		if (focusedId === null) {
			focusedId = orderedIds[0];
			return;
		}

		const currentIndex = orderedIds.indexOf(focusedId);
		if (currentIndex === -1) {
			focusedId = orderedIds[0];
		} else if (currentIndex < orderedIds.length - 1) {
			focusedId = orderedIds[currentIndex + 1];
		}
	}

	function previous() {
		const orderedIds = getItemIdsInOrder();
		if (orderedIds.length === 0) return;

		if (focusedId === null) {
			focusedId = orderedIds[orderedIds.length - 1];
			return;
		}

		const currentIndex = orderedIds.indexOf(focusedId);
		if (currentIndex === -1) {
			focusedId = orderedIds[orderedIds.length - 1];
		} else if (currentIndex > 0) {
			focusedId = orderedIds[currentIndex - 1];
		}
	}

	function first(accepts?: (id: string | number) => boolean) {
		const orderedIds = getItemIdsInOrder();
		const id = accepts ? orderedIds.find(accepts) : orderedIds[0];
		if (id !== undefined) focusedId = id;
	}

	function last() {
		const orderedIds = getItemIdsInOrder();
		if (orderedIds.length > 0) {
			focusedId = orderedIds[orderedIds.length - 1];
		}
	}

	function pageUp() {
		const orderedIds = getItemIdsInOrder();
		if (orderedIds.length === 0) return;

		const currentIndex = focusedId !== null ? orderedIds.indexOf(focusedId) : orderedIds.length - 1;
		const newIndex = Math.max(0, currentIndex - pageSize);
		focusedId = orderedIds[newIndex];
	}

	function pageDown() {
		const orderedIds = getItemIdsInOrder();
		if (orderedIds.length === 0) return;

		const currentIndex = focusedId !== null ? orderedIds.indexOf(focusedId) : 0;
		const newIndex = Math.min(orderedIds.length - 1, currentIndex + pageSize);
		focusedId = orderedIds[newIndex];
	}

	// Registration functions
	function register(id: string | number, label: string) {
		if (!registered.has(id)) {
			registered.add(id);
			registeredIds = null;
			cachedItemOrder = null; // Invalidate cache
		}
		itemLabels.set(id, label);

		// Apply pending focus if this is the target item
		if (pendingFocusDirection !== null) {
			// A direction that meets a skipped item is dropped with this batch: it must not
			// move the focus when other items come later.
			const skipped = untrack(() => skips?.(id));
			if (!skipped && pendingFocusDirection === 'first' && getItemIds()[0] === id) {
				focusedId = id;
				pendingFocusDirection = null;
			} else if (!skipped && pendingFocusDirection === 'last') {
				focusedId = id;
				consumeAfterBatch();
			} else if (skipped) {
				consumeAfterBatch();
			}
		}
	}

	// 'last' can't be consumed synchronously (later registrations in this batch may still
	// arrive), so consume it once the current registration batch has flushed. Otherwise it
	// would keep stealing focus on every future registration (e.g. while filtering).
	function consumeAfterBatch() {
		if (consumptionScheduled) return;
		consumptionScheduled = true;
		queueMicrotask(() => {
			consumptionScheduled = false;
			pendingFocusDirection = null;
		});
	}

	function unregister(id: string | number) {
		if (registered.delete(id)) registeredIds = null;
		itemLabels.delete(id);
		cachedItemOrder = null; // Invalidate cache
		// A virtualized list unmounts a row whenever it scrolls out of the window, and the item
		// is still in the list: dropping the focus there sent a list that reopened on its
		// selection back to the top, as soon as the window moved off the row it had opened on.
		if (focusedId === id && !getOrderedIds?.()?.includes(id)) {
			focusedId = null;
		}
	}

	// Control functions
	function setFocused(id: string | number | null) {
		focusedId = id;
		// External focus control supersedes any pending direction, so consume it
		// to prevent it from stealing focus back on a later registration.
		pendingFocusDirection = null;
	}

	function setPendingDirection(direction: 'first' | 'last' | null) {
		// If items are already registered (e.g. reopening while they are still
		// mounted during the exit animation), no new registration will consume
		// the direction, so apply it immediately.
		if (direction !== null && registered.size > 0) {
			if (direction === 'first') {
				first();
			} else {
				last();
			}
			return;
		}
		pendingFocusDirection = direction;
	}

	function reset() {
		focusedId = null;
		registered.clear();
		registeredIds = null;
		itemLabels.clear();
		cachedItemOrder = null;
		pendingFocusDirection = null;
	}

	function invalidateCache() {
		cachedItemOrder = null;
	}

	return {
		get focusedId() {
			return focusedId;
		},
		get itemIds() {
			return getItemIds();
		},
		get itemLabels() {
			return itemLabels;
		},
		get pendingFocusDirection() {
			return pendingFocusDirection;
		},
		next,
		previous,
		first,
		last,
		pageUp,
		pageDown,
		register,
		unregister,
		setFocused,
		setPendingDirection,
		reset,
		invalidateCache
	};
}
