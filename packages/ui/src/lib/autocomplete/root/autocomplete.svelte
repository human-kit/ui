<script lang="ts" generics="T extends object = object">
	import { takeField } from '../../primitives/field-context.js';
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { VersionedSet } from '../../primitives/versioned-collections.svelte.js';
	import {
		setAutocompleteContext,
		defaultAutocompleteFilter,
		type AutocompleteContext,
		type AutocompleteFilter
	} from './context.js';
	import type { ListBoxContext } from '../../listbox/root/context.js';
	import { useVirtualFocus } from '../../hooks/use-virtual-focus.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { useOlderRows } from '../../primitives/older-rows.svelte.js';
	import { isComposingKey } from '../../internal/composition.js';
	import { moveHighlight } from '../../internal/list-keys.js';

	type AutocompleteProps = {
		/** A stable id, from which the component makes its internal ARIA ids. Give one on a server. */
		id?: string;
		disabled?: boolean;
		/**
		 * The state while you get data. With `filter={null}`, a row of an older text is not active
		 * while it is `true`: the keys do not use it. Set it in `onInputChange`, before a pause of
		 * your own.
		 */
		pending?: boolean;
		readonly?: boolean;
		/** The search text. You can bind it with `bind:inputValue`. */
		inputValue?: string;
		/** The search text at the start, for when the component controls the state. */
		defaultInputValue?: string;
		/**
		 * The local filter function. The default ignores the letter case and the accents. Set it
		 * to `null` to stop the local filter, for example when a server sends the filtered results.
		 */
		filter?: AutocompleteFilter | null;
		/** Highlights the first item that agrees with the search text, each time that text changes. */
		autoHighlight?: boolean;
		/**
		 * The items, for a list that `Autocomplete.List` virtualizes. The root filters this array
		 * itself, because an item that is not rendered cannot filter itself, and the keyboard walks
		 * the filtered array. A list that is not virtualized does not need it.
		 */
		items?: T[];
		/** Reads the key of an item from `items`. By default its `id`, else its `value`. */
		getItemKey?: (item: T) => string | number;
		/**
		 * Reads the text of an item from `items`, which the filter compares with. By default its
		 * `textValue`, `label` or `name`.
		 */
		getItemText?: (item: T) => string;
		/** The component calls it when the search text changes. */
		onInputChange?: (value: string) => void;
		children?: Snippet;
		class?: string;
		'aria-label'?: string;
		'aria-labelledby'?: string;
	};

	let {
		id: rootId,
		disabled: disabledProp = false,
		pending = false,
		readonly = false,
		inputValue: inputValueProp = $bindable(),
		defaultInputValue = '',
		filter = defaultAutocompleteFilter,
		autoHighlight = true,
		items,
		getItemKey: getItemKeyProp,
		getItemText: getItemTextProp,
		onInputChange,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		element = $bindable(),
		...rest
	}: AutocompleteProps & { element?: HTMLElement } = $props();

	const keptInputValue = keptProp(
		() => [rest.valueOf(), rest],
		'inputValue',
		() => inputValueProp,
		(next) => (inputValueProp = next)
	);

	const generatedInstanceId = $props.id();
	const instanceId = untrack(() => rootId) ?? generatedInstanceId;
	const field = takeField();
	const disabled = $derived(disabledProp || !!field?.disabled);

	let rootElement = $state<HTMLElement>();
	$effect(() => {
		element = rootElement;
	});

	// Query state (controlled when `inputValue` is provided, else uncontrolled).
	let internalValue = $state(untrack(() => defaultInputValue));
	const initialValue = untrack(() => keptInputValue.value ?? defaultInputValue);
	const currentValue = $derived(keptInputValue.value ?? internalValue);

	function setInputValue(value: string) {
		// The rows on screen are the ones of the text before.
		if (filter === null && value !== untrack(() => currentValue)) older.hold();
		internalValue = value;
		if (keptInputValue.value !== undefined) keptInputValue.value = value;
		onInputChange?.(value);
	}

	function reset() {
		if (currentValue !== initialValue) setInputValue(initialValue);
		listboxCtxRef?.resetSelection();
	}

	function bindRoot(node: HTMLElement | undefined) {
		rootElement = node;
		if (node) onFormReset(node, reset);
	}

	let focusVisible = $state(false);
	let inputRef = $state<HTMLElement | null>(null);
	let listboxCtxRef = $state<ListBoxContext | null>(null);
	let listboxRef = $state<HTMLElement | null>(null);

	// Set by Autocomplete.List when it virtualizes. Only then is the DOM an incomplete picture
	// of the list, so only then do the filter and the navigation move to the item array.
	let isListVirtualized = $state(false);

	function readItemKey(item: T): string | number | undefined {
		if (getItemKeyProp) return getItemKeyProp(item);
		const record = item as Record<string, unknown>;
		for (const field of ['id', 'value']) {
			const key = record[field];
			if (typeof key === 'string' || typeof key === 'number') return key;
		}
		return undefined;
	}

	function readItemText(item: T): string {
		if (getItemTextProp) return getItemTextProp(item);
		const record = item as Record<string, unknown>;
		for (const field of ['textValue', 'label', 'name']) {
			const text = record[field];
			if (typeof text === 'string') return text;
		}
		return String(readItemKey(item) ?? '');
	}

	/**
	 * The items that pass the filter, in order — for a virtualized list.
	 *
	 * Without a virtualizer each `Autocomplete.Item` hides itself. That cannot work when most
	 * of the items are not in the DOM, so a virtualized list renders this array instead: the
	 * same predicate, applied once to every item.
	 */
	const filteredItems = $derived.by(() => {
		if (!items) return [];
		const query = currentValue;
		if (!query.trim() || filter === null) return items;
		return items.filter((item) => filter(readItemText(item), query));
	});

	const filteredItemIds = $derived(
		filteredItems
			.map((item) => readItemKey(item))
			.filter((key): key is string | number => key !== undefined)
	);

	/** The keys the keyboard can land on: the filtered array less the disabled keys. */
	const navigableIds = $derived(
		filteredItemIds.filter((key) => !(listboxCtxRef?.disabledKeys.has(key) ?? false))
	);

	const virtualized = $derived(isListVirtualized && items !== undefined);

	// Virtual focus / aria-activedescendant navigation, scoped to the listbox. A virtualized
	// list gives the order from the array: the DOM holds only the rows near the viewport.
	const nav = useVirtualFocus({
		instanceId,
		itemPrefix: 'autocomplete-item',
		containerRef: () => listboxRef,
		orderedIds: () => (virtualized ? navigableIds : undefined),
		skips: (id) => older.isOld(id)
	});

	const rowElement = (id: string | number) =>
		document.getElementById(`autocomplete-item-${instanceId}-${id}`);

	const older = useOlderRows(
		() => pending,
		() => [nav.itemIds, virtualized ? navigableIds : []],
		nav.itemLabels,
		rowElement
	);

	// The highlighted row, which a row of an older query is not. The keys and what renders read
	// this one value, thus `Enter` takes the row that `aria-activedescendant` names.
	const activeId = $derived.by(() => {
		const id = nav.focusedId;
		return id === null || older.isOld(id) ? null : id;
	});

	// Visible items (including disabled-but-visible ones). Kept separately from
	// the navigation registration, which only tracks enabled items, so Empty and
	// Status reflect what is actually rendered on screen.
	const visibleItemIds = new VersionedSet<string | number>();

	// Auto-highlight the first match (and keep the highlight valid) as items filter.
	$effect(() => {
		if (!autoHighlight) return;
		// The rows a virtualized list mounts change on every scroll: the array is what says
		// whether the highlight is still a result.
		const ids = virtualized ? navigableIds : nav.itemIds;
		// Re-run when the query changes, and for an answer with the same rows.
		void currentValue;
		void older.waiting;
		untrack(() => {
			if (ids.length === 0) {
				if (nav.focusedId !== null) nav.setFocused(null);
			} else if (activeId === null || !ids.includes(nav.focusedId!)) {
				nav.setFocused(null);
				// With old rows on screen there is no first match: a new row there is more a
				// "Create …" than a result.
				if (!older.blocked) nav.first();
			}
		});
	});

	function handleKeydown(event: KeyboardEvent) {
		// Ignore keystrokes that are part of an IME composition (e.g. CJK input)
		// so Enter/arrows don't select items or navigate mid-composition.
		if (isComposingKey(event)) return;
		// `Home` and `End` are for the text: the list is always in view, thus they have nothing
		// to open. `moveHighlight` also leaves the keys that select text, such as `Shift+ArrowUp`.
		if (event.key === 'Home' || event.key === 'End') return;
		if (moveHighlight(event, nav)) {
			focusVisible = true;
			return;
		}
		switch (event.key) {
			case 'Enter': {
				// One press does one thing: a held key must not select again, or submit a form.
				if (event.repeat) {
					event.preventDefault();
					break;
				}
				if (readonly) break;
				// A virtualized list keeps the highlight on a row that becomes disabled: ask the row.
				const focusedId =
					activeId !== null && rowElement(activeId)?.getAttribute('aria-disabled') !== 'true'
						? activeId
						: null;
				// While the results are on their way, a form around the field must not take the key.
				if (older.waiting && focusedId === null) event.preventDefault();
				else if (focusedId !== null && listboxCtxRef && !listboxCtxRef.isDisabled(focusedId)) {
					event.preventDefault();
					listboxCtxRef.select(focusedId);
				}
				break;
			}
			case 'Escape':
				if (currentValue) {
					event.preventDefault();
					// Escape is consumed to clear the query: stop propagation so an
					// enclosing Dialog doesn't also close (mirrors ComboBox).
					event.stopPropagation();
					setInputValue('');
				}
				break;
		}
	}

	const ctx: AutocompleteContext = {
		instanceId,
		field,
		get inputValue() {
			return currentValue;
		},
		get isDisabled() {
			return disabled;
		},
		get isReadOnly() {
			return readonly;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		get filter() {
			return filter;
		},
		get focusedItemId() {
			// The effect that marks the first item does not run on the server.
			if (!browser && autoHighlight) return this.itemIds[0] ?? null;
			return activeId;
		},
		get itemIds() {
			return virtualized ? navigableIds : nav.itemIds;
		},
		get visibleCount() {
			return virtualized ? filteredItems.length : visibleItemIds.size;
		},
		get items() {
			return items;
		},
		get filteredItems() {
			return filteredItems;
		},
		get filteredItemIds() {
			return filteredItemIds;
		},
		get isVirtualized() {
			return virtualized;
		},
		getItemKey: (item: object) => readItemKey(item as T),
		setVirtualized: (next: boolean) => {
			isListVirtualized = next;
		},
		get inputRef() {
			return inputRef;
		},
		get listboxCtx() {
			return listboxCtxRef;
		},
		get listboxRef() {
			return listboxRef;
		},
		setInputValue,
		setFocusVisible: (visible: boolean) => {
			focusVisible = visible;
		},
		setFocusedItemId: (id: string | number | null) => older.point(id, nav.setFocused),
		registerItem: (id: string | number, label: string) => {
			older.relabel(id, label);
			nav.register(id, label);
		},
		unregisterItem: (id: string | number) => {
			nav.unregister(id);
		},
		registerVisibleItem: (id: string | number) => {
			visibleItemIds.add(id);
		},
		unregisterVisibleItem: (id: string | number) => {
			visibleItemIds.delete(id);
		},
		setInputRef: (el: HTMLElement | null) => {
			inputRef = el;
		},
		focusInput: () => {
			inputRef?.focus({ preventScroll: true });
		},
		setListboxCtx: (lbCtx: ListBoxContext) => {
			listboxCtxRef = lbCtx;
		},
		setListboxRef: (el: HTMLElement | null) => {
			listboxRef = el;
		},
		handleKeydown
	};

	setAutocompleteContext(ctx);
	field?.track(() => currentValue);

	// Clear the virtual focus when DOM focus leaves the autocomplete entirely,
	// so no option keeps a stale focus ring and the input drops its stale
	// aria-activedescendant. The check is deferred to a microtask because
	// focusout fires before the next element receives focus. Clicking an option
	// never reaches this path: the option's mousedown is prevented, so the input
	// keeps DOM focus and no focusout is emitted.
	function handleFocusOut() {
		queueMicrotask(() => {
			const active = document.activeElement;
			const stillInside =
				(!!active && (rootElement?.contains(active) ?? false)) ||
				(!!active && (listboxRef?.contains(active) ?? false));
			if (!stillInside) {
				if (nav.focusedId !== null) nav.setFocused(null);
				focusVisible = false;
			}
		});
	}
</script>

<div
	bind:this={() => rootElement, bindRoot}
	role={ariaLabel || ariaLabelledby ? 'group' : undefined}
	class={className}
	data-disabled={disabled || undefined}
	data-pending={pending || undefined}
	aria-busy={pending || undefined}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	onfocusout={handleFocusOut}
>
	{#if children}
		{@render children()}
	{/if}
</div>
