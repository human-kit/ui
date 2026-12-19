<script lang="ts" generics="T">
	import { tick, untrack } from 'svelte';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import {
		setSortableListContext,
		useSortableRootContext,
		type SortableItemInfo,
		type SortableItemPart,
		type SortableItemRegistration,
		type SortableKey,
		type SortableListContext,
		type SortableListPart,
		type SortableRootPart
	} from '../root/context.js';
	import { compareDocumentOrder, defaultGetItemKey } from '../root/sortable-utils.js';
	import type { SortableListProps } from '../types.js';

	/**
	 * Sortable.List — one list of items: the place a drag starts from and the place it ends in.
	 *
	 * The items keep the order of the document, thus the list reads their order from the DOM and
	 * not from a copy of your data. Each list is one tab stop, and the arrows move the focus
	 * between its items.
	 */
	let {
		id,
		items = $bindable(),
		getItemKey = defaultGetItemKey as (item: T) => SortableKey,
		orientation = 'vertical',
		accepts,
		maxItems,
		disabled = false,
		label,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: SortableListProps<T> = $props();

	const root = useSortableRootContext('Sortable.List') as SortableRootPart;

	let listRef: HTMLDivElement | null = $state(null);
	// Not reactive: the list writes the tab stop on the two items that change, and `count` is
	// the reactive part. A reactive map made each item read a state that all the items share.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see above.
	const registered = new Map<SortableKey, SortableItemPart>();
	let count = $state(0);
	/** The item the user was on. */
	let activeItemId: SortableKey | null = null;
	let tabStopId: SortableKey | null = $state(null);
	let tabStop: SortableItemPart | null = null;

	$effect(() => {
		element = listRef;
	});

	function getItems(): SortableItemRegistration[] {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup for this call only.
		const byNode = new Map<Element, SortableItemRegistration>();
		for (const item of registered.values()) {
			const node = item.element();
			if (node) byNode.set(node, item);
		}
		// One query gives the items in the order of the document, where a sort compares them by
		// pairs. An item outside the element of the list falls back to the sort.
		const ordered: SortableItemRegistration[] = [];
		if (listRef) {
			for (const node of listRef.querySelectorAll('[data-sortable-item]')) {
				const item = byNode.get(node);
				if (item) ordered.push(item);
			}
		}
		if (ordered.length === byNode.size) return ordered;
		const mounted = Array.from(byNode, ([node, item]) => ({ item, node }));
		mounted.sort((a, b) => compareDocumentOrder(a.node, b.node));
		return mounted.map((entry) => entry.item);
	}

	function acceptsItem(item: SortableItemInfo): boolean {
		if (!accepts) return true;
		if (typeof accepts === 'function') return accepts(item);
		return item.type !== undefined && accepts.includes(item.type);
	}

	function listLabel(): string {
		if (label) return label;
		if (ariaLabelledBy && listRef) {
			const doc = listRef.ownerDocument;
			const text = ariaLabelledBy
				.split(/\s+/)
				.map((ref) => doc.getElementById(ref)?.textContent?.trim() ?? '')
				.filter(Boolean)
				.join(' ');
			if (text) return text;
		}
		return ariaLabel ?? '';
	}

	function setActiveItem(itemId: SortableKey) {
		activeItemId = itemId;
		syncTabStop();
	}

	/** The tab stop: the item the user was on, or the first item. */
	function syncTabStop() {
		let next = activeItemId !== null && registered.has(activeItemId) ? activeItemId : null;
		if (next === null) {
			for (const key of registered.keys()) {
				next = key;
				break;
			}
		}
		const item = next === null ? null : (registered.get(next) ?? null);
		tabStopId = next;
		if (item === tabStop) return;
		tabStop?.setTabStop(false);
		item?.setTabStop(true);
		tabStop = item;
	}

	// What the last item was, for the guess of the next one.
	let lastItem: SortableItemPart | null = null;
	let lastWasSource = true;

	const registration: SortableListPart = {
		get id() {
			return id;
		},
		element: () => listRef,
		get orientation() {
			return orientation;
		},
		get disabled() {
			return disabled;
		},
		get maxItems() {
			return maxItems;
		},
		accepts: acceptsItem,
		label: listLabel,
		getItems,
		getItem: (itemId) => registered.get(itemId),
		parts: () => registered.values(),
		get hasItems() {
			return Array.isArray(items);
		},
		takeItem(itemId) {
			if (!Array.isArray(items)) return undefined;
			const index = items.findIndex((entry) => getItemKey(entry) === itemId);
			if (index === -1) return undefined;
			const value = items[index];
			const next = items.slice();
			next.splice(index, 1);
			items = next;
			return { value };
		},
		insertItem(value, index) {
			if (!Array.isArray(items)) return;
			const at = Math.max(0, Math.min(index, items.length));
			const next = items.slice();
			next.splice(at, 0, value as T);
			items = next;
		},
		setActiveItem
	};

	registerAtSetup(
		() => root.registerList(registration),
		() => id
	);

	// The bound items changed: the item that waits for the focus can be in the document now.
	$effect(() => {
		void items;
		if (untrack(() => root.pendingFocusId) === null) return;
		void tick().then(root.restoreFocus);
	});

	const listContext: SortableListContext = {
		get id() {
			return id;
		},
		get orientation() {
			return orientation;
		},
		get isDisabled() {
			return disabled;
		},
		get activeItemId() {
			return tabStopId;
		},
		registerItem(item) {
			registered.set(item.id, item);
			count = registered.size;
			syncTabStop();
			root.syncItem(item);
			return () => {
				if (lastItem === item) {
					lastWasSource = item.isSource();
					lastItem = null;
				}
				if (registered.get(item.id) !== item) return;
				registered.delete(item.id);
				count = registered.size;
				syncTabStop();
			};
		},
		guessSource(item) {
			if (lastItem) lastWasSource = lastItem.isSource();
			lastItem = item;
			return lastWasSource;
		},
		setActiveItem
	};

	setSortableListContext(listContext);

	const drag = $derived(root.drag);
	const isOver = $derived(drag !== null && drag.overListId === id);
	const isDropTarget = $derived(drag !== null && drag.target?.listId === id);
	// Written as `0px` too: a custom property inherits, thus a list of a Sortable in this list
	// would take its shift.
	const shift = $derived(drag ? root.getListShift(id) : 0);
	const labelledBy = $derived(ariaLabelledBy || undefined);
</script>

<div
	{...restProps}
	bind:this={listRef}
	role="list"
	aria-label={labelledBy ? undefined : (label ?? ariaLabel)}
	aria-labelledby={labelledBy}
	class={className}
	data-sortable-list="true"
	data-orientation={orientation}
	data-disabled={disabled || undefined}
	data-dragging={drag !== null || undefined}
	data-over={isOver || undefined}
	data-drop-target={isDropTarget || undefined}
	data-empty={count === 0 || undefined}
	data-full={(maxItems !== undefined && count >= maxItems) || undefined}
	style:--sortable-list-shift="{shift}px"
>
	{@render children?.()}
</div>
