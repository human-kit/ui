<script lang="ts" generics="T extends object = object">
	import { TAG_REMOVED, localize } from '../../internal/localized-strings.js';
	import { announcePolite } from '../../primitives/live-announcer.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { takeField } from '../../primitives/field-context.js';
	import { tick, untrack, type Snippet } from 'svelte';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { VersionedMap, VersionedSet } from '../../primitives/versioned-collections.svelte.js';
	import { dev } from '../../internal/environment.js';
	import { isRtl } from '../../internal/rtl.js';
	import { isArrowToTags, markAfterRemoval, markedTagAction } from '../../internal/tag-keys.js';
	import { isShortcut } from '../../internal/shortcut.js';
	import { foldForSearch } from '../../primitives/text.js';
	import {
		setComboBoxContext,
		type ComboBoxContext,
		type ComboBoxFilter,
		type ComboBoxItemActionRegistration,
		type ComboBoxItemActionSource
	} from './context.js';
	import type { ListBoxContext } from '../../listbox/root/context.js';
	import { useVirtualFocus } from '../../hooks/use-virtual-focus.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';
	import { useOlderRows } from '../../primitives/older-rows.svelte.js';
	import { isComposingKey } from '../../internal/composition.js';
	import { isTextKey, moveHighlight } from '../../internal/list-keys.js';

	type ComboBoxProps<T> = {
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
		/**
		 * The selected value or values: one value in the single mode, and an array in the multiple mode.
		 * You can bind it with `bind:value`.
		 */
		value?: string | number | null | (string | number)[];
		defaultValue?: string | number | null | (string | number)[];
		/**
		 * Give your own code full control of the selection. The component stops to write back to
		 * `value`, and it reports only through `onChange`. Thus the parent can refuse a change: the
		 * parent does not send the new value down. The default is off, because `bind:value` is the usual
		 * case and it needs the write-back.
		 */
		controlledValue?: boolean;
		/**
		 * The text in the input. You can bind it with `bind:inputValue`. After a selection it is the
		 * name of the selected item, thus do not filter your items with it: the component filters
		 * them already.
		 */
		inputValue?: string;
		defaultInputValue?: string;
		/** Give your own code full control of the input text. Read `controlledValue`. */
		controlledInputValue?: boolean;
		selectionBehavior?: 'toggle' | 'replace';
		selectionMode?: 'single' | 'multiple';
		/**
		 * Closes the popover after a selection. The default is true in the single mode, and false in the
		 * multiple mode.
		 */
		closeOnSelect?: boolean;
		/** The open state of the popover. You can bind it with `bind:open`. */
		open?: boolean;
		/** Give your own code full control of the open state. Read `controlledValue`. */
		controlledOpen?: boolean;
		/** What opens the popover: 'focus', 'input', or 'press'. The default is 'press'. */
		trigger?: 'focus' | 'input' | 'press';
		/** The function that filters the items locally. Set it to null to stop the local filter. */
		filter?: ComboBoxFilter | null;
		/** Puts the items that have an `onAction` function into the local filter. */
		filterActionItems?: boolean;
		/**
		 * Highlights the first enabled item that agrees with the search text, each time that text
		 * changes. Thus the `Enter` key selects that item. The default is false.
		 */
		autoHighlight?: boolean;
		onInputChange?: (value: string) => void;
		onOpenChange?: (open: boolean) => void;
		onChange?: (value: string | number | null | (string | number)[]) => void;
		/**
		 * The array of the items. The component uses it to find the names of the selected values before
		 * the options go into the DOM.
		 */
		items?: T[];
		children?: Snippet;
		class?: string;
		/** The accessible name of the combobox group. */
		'aria-label'?: string;
		/** The id of the element that gives this combobox group its name. */
		'aria-labelledby'?: string;
	};

	const generatedInstanceId = $props.id();

	let {
		id: rootId,
		disabled: disabledProp = false,
		pending = false,
		readonly = false,
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue = false,
		inputValue: inputValueProp = $bindable(),
		defaultInputValue = '',
		controlledInputValue = false,
		selectionBehavior,
		selectionMode = 'single',
		closeOnSelect,
		open: openProp = $bindable(),
		controlledOpen = false,
		trigger = 'press',
		filter = defaultComboBoxFilter,
		filterActionItems = true,
		autoHighlight = false,
		onInputChange,
		onOpenChange,
		onChange,
		items,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		...rest
	}: ComboBoxProps<T> = $props();

	// Without a `LocaleProvider` there is no store, and `$localeStore` is `undefined`.
	const localeStore = useLocaleContextOptional()?.locale;

	const keptValue = keptProp(
		() => [rest.valueOf(), rest],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		sameContent
	);
	const keptInputValue = keptProp(
		() => [rest.valueOf(), rest],
		'inputValue',
		() => inputValueProp,
		(next) => (inputValueProp = next)
	);
	const keptOpen = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	/**
	 * Substring match, blind to case *and* to accents: typing `tulua` finds `TULUÁ` and
	 * `medellin` finds `MEDELLÍN`.
	 *
	 * Folding the diacritics is not a nicety in a language that has them — a list of Colombian
	 * municipalities is unusable when the user has to reproduce every accent to find a row,
	 * and nobody types them into a search box.
	 */
	function defaultComboBoxFilter(textValue: string, inputValue: string) {
		return foldForSearch(textValue).includes(foldForSearch(inputValue.trim()));
	}

	const instanceId = untrack(() => rootId) ?? generatedInstanceId;
	const field = takeField();
	const disabled = $derived(disabledProp || !!field?.disabled);

	// Track if selectionBehavior was explicitly passed (for dev warning)
	const selectionBehaviorExplicit = $derived(selectionBehavior !== undefined);
	// Apply default if not provided
	const effectiveSelectionBehavior = $derived(selectionBehavior ?? 'toggle');
	// Default closeOnSelect based on selectionMode
	const effectiveCloseOnSelect = $derived(closeOnSelect ?? selectionMode === 'single');

	let wrapperRef: HTMLElement | null = $state(null);
	let inputRef: HTMLElement | null = $state(null);
	let triggerRef: HTMLElement | null = $state(null);
	let listboxCtxRef: ListBoxContext | null = $state(null);
	let listboxRef: HTMLElement | null = $state(null);

	let isOpenInternal = $state(false);
	// Set by ComboBox.List when it virtualizes. Only then is the DOM an incomplete picture of
	// the list, so only then does navigation switch to the item array.
	let isListVirtualized = $state(false);

	// Use virtual focus hook for navigation.
	//
	// `orderedIds` matters for a virtualized list: without it the hook reads the order off
	// the DOM, and a virtualized listbox only has the rows near the viewport mounted — so
	// End would land on the last *rendered* option and ArrowDown would stop at the edge of
	// the window. When `items` is given, the array is the authority on order and length,
	// mounted or not.
	const navigation = useVirtualFocus({
		instanceId,
		containerRef: () => listboxRef,
		orderedIds: () => (isListVirtualized && items ? filteredItemIds : undefined),
		skips: (id) => older.isOld(id)
	});

	// The rows that have been actions. Not state: an id stays one after its row is gone.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing renders from it
	const actionIds = new Set<string | number>();

	const rowElement = (id: string | number) =>
		document.getElementById(`combobox-item-${instanceId}-${id}`);

	const older = useOlderRows(
		() => pending,
		() => [navigation.itemIds, isListVirtualized ? filteredItemIds : []],
		navigation.itemLabels,
		rowElement,
		actionIds
	);

	// The highlighted row, which a row of an older query is not. The keys and what renders read
	// this one value, thus `Enter` takes the row that `aria-activedescendant` names.
	const activeId = $derived.by(() => {
		const id = navigation.focusedId;
		return id === null || older.isOld(id) ? null : id;
	});

	// Persistent label of the selected item (for restore on blur/escape)
	let selectedLabel: string = $state('');

	// The text of each option that was in the DOM, for the tags: a closed or filtered list has no
	// option to ask. `itemName` is what `items` called it then, thus a new name there replaces it.
	const optionTexts = new VersionedMap<string | number, { text: string; itemName?: string }>();

	// Virtual focus for tag navigation in multiple mode
	let focusedTagId: string | number | null = $state(null);
	let focusWithin = $state(false);
	let focusVisible = $state(false);
	// A removed tag speaks alone: `ComboBox.Status` waits for the next change of the user.
	let statusQuiet = $state(false);
	let popoverPointerDownPending = $state(false);
	let shouldCloseOnEscapeState = $state(true);
	let shouldCloseOnBlurState = $state(true);
	// How many `ComboBox.Empty` parts are mounted in the list.
	let emptyPartCount = $state(0);
	const itemActions = new VersionedMap<string | number, ComboBoxItemActionRegistration>();

	// Visible items (including disabled-but-visible ones). Kept separately from
	// the navigation registration, which only tracks enabled items, so that
	// ComboBox.Status reflects what is actually on screen.
	const visibleItemIds = new VersionedSet<string | number>();

	// Flag to control whether inputValue should be used for filtering
	// When false, all items are shown regardless of inputValue
	let shouldFilter: boolean = $state(true);

	// Read one time: the component writes the value back, thus a check that follows the value
	// would report the echo of its own write.
	if (dev && untrack(() => keptValue.value !== undefined && defaultValue !== undefined)) {
		console.warn(
			'[ComboBox]: Both "value" and "defaultValue" are provided. ' +
				'Use "value" for controlled mode or "defaultValue" for uncontrolled mode, not both.'
		);
	}

	// Dev-mode prop validation warnings
	if (dev) {
		$effect(() => {
			// Only warn if user explicitly passed selectionBehavior="toggle"
			if (
				selectionBehaviorExplicit &&
				effectiveSelectionBehavior === 'toggle' &&
				selectionMode === 'single'
			) {
				console.warn(
					'[ComboBox]: selectionBehavior="toggle" has no effect with selectionMode="single". ' +
						'Toggle behavior is only meaningful for multiple selection.'
				);
			}
		});
	}

	$effect(() => {
		if (selectionMode === 'single' && keptValue.value === undefined && defaultValue === undefined) {
			keptValue.value = null;
		}
	});

	function parseSelection(
		val: string | number | null | (string | number)[] | undefined
	): Set<string | number> {
		if (val == null) return new Set();
		if (Array.isArray(val)) return new Set(val);
		return new Set([val]);
	}

	// Convert internal Set back to external value based on selectionMode
	function toExternalValue(
		internalSet: Set<string | number>
	): string | number | null | (string | number)[] {
		if (selectionMode === 'single') {
			const arr = Array.from(internalSet);
			return arr.length > 0 ? arr[0] : null;
		}
		return Array.from(internalSet);
	}

	function isItemRecord(item: unknown): item is Record<string, unknown> {
		return typeof item === 'object' && item !== null;
	}

	function getInternalItemValue(item: T) {
		if (!isItemRecord(item)) return undefined;

		const id = item.id;
		if (typeof id === 'string' || typeof id === 'number') return id;

		const value = item.value;
		if (typeof value === 'string' || typeof value === 'number') return value;

		return undefined;
	}

	function getInternalItemTextValue(item: T) {
		if (!isItemRecord(item)) return undefined;

		const textValue = item.textValue;
		if (typeof textValue === 'string') return textValue;

		const name = item.name;
		if (typeof name === 'string') return name;

		const label = item.label;
		if (typeof label === 'string') return label;

		const value = getInternalItemValue(item);
		return value === undefined ? undefined : String(value);
	}

	function getItemLabelByValue(selectedId: string | number) {
		const selectedItem = items?.find((item) => getInternalItemValue(item) === selectedId);
		return selectedItem ? getInternalItemTextValue(selectedItem) : undefined;
	}

	function getInitialSelection() {
		return parseSelection(keptValue.value !== undefined ? keptValue.value : defaultValue);
	}

	function getInitialInputValue() {
		if (defaultInputValue) return defaultInputValue;
		if (selectionMode !== 'single') return '';

		const selectedId = Array.from(getInitialSelection())[0];
		return selectedId === undefined ? '' : (getItemLabelByValue(selectedId) ?? '');
	}

	// Use functions to capture initial values only (not reactive).
	let inputValueInternal = $state(getInitialInputValue());
	let selectedInternal = $state<Set<string | number>>((() => parseSelection(defaultValue))());

	const initialSelection = getInitialSelection();
	const initialText = untrack(() => keptInputValue.value) ?? getInitialInputValue();

	// Controlled-ness is opt-in per prop, not inferred from the prop being defined:
	// `bind:value` and `value={...}` are indistinguishable at runtime. These used to be
	// inferred, and every write below ignored the result anyway — so a controlled parent
	// could not reject anything; the combobox moved regardless of what `onChange` decided.
	const isOpenControlled = $derived(controlledOpen);
	const isInputControlled = $derived(controlledInputValue);
	const isSelectionControlled = $derived(controlledValue);

	// The prop wins whenever it is supplied — that covers both `bind:` and a plain
	// value — and the internal state only carries the fully uncontrolled case.
	const currentIsOpen = $derived(
		isOpenControlled ? Boolean(keptOpen.value) : (keptOpen.value ?? isOpenInternal)
	);
	const currentInputValue = $derived(
		isInputControlled ? keptInputValue.value! : (keptInputValue.value ?? inputValueInternal)
	);
	const currentSelection = $derived(
		isSelectionControlled || keptValue.value !== undefined
			? parseSelection(keptValue.value)
			: selectedInternal
	);

	/** The names that `items` gives the selected values, for the tags. */
	const itemNames = $derived.by(() => {
		// A plain map: it is made here, and nothing changes it after.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const names = new Map<string | number, string>();
		if (selectionMode === 'single' || !currentSelection.size) return names;
		for (const item of items ?? []) {
			const id = getInternalItemValue(item);
			if (id === undefined || !currentSelection.has(id) || names.has(id)) continue;
			names.set(id, getInternalItemTextValue(item)!);
		}
		return names;
	});

	// The results of a server replace `items`, and then a selected value can have no item.
	$effect(() => {
		for (const [id, name] of itemNames) {
			if (untrack(() => optionTexts.get(id)?.itemName) !== name) keepText(id, name);
		}
	});

	// Input value used for filtering - empty when shouldFilter is false
	const filterValue = $derived(shouldFilter ? currentInputValue : '');

	/**
	 * The items that pass the local filter, in order.
	 *
	 * Filtering normally happens per item (each `ComboBox.Item` hides itself), which cannot
	 * work when the list is virtualized: an item that was never rendered can neither hide nor
	 * count itself. Resolving it here — the same predicate, applied to the array — gives the
	 * listbox something to slice and the navigation something to walk.
	 */
	const filteredItems = $derived.by(() => {
		if (!items) return [];

		const search = filterValue.trim();
		if (!search || filter === null) return items;

		return items.filter((item) => {
			const textValue = getInternalItemTextValue(item);
			return textValue === undefined ? true : filter(textValue, filterValue);
		});
	});

	const filteredItemIds = $derived(
		filteredItems
			.map((item) => getInternalItemValue(item))
			.filter((id): id is string | number => id !== undefined)
	);

	/** The item that `autoHighlight` highlighted last. Not state: only the effect reads it. */
	let autoHighlightedId: string | number | null = null;

	function isMatch(id: string | number) {
		// `disabledKeys` of the list, and a disabled row that a virtualized list has mounted.
		if (listboxCtxRef?.isDisabled(id)) return false;
		// While the results are on their way, an action is not the first match. With old rows on
		// screen there is none: a new row there is more a "Create …" than a result.
		if (older.blocked || (older.waiting && itemActions.has(id))) return false;
		if (visibleItemIds.has(id) && !navigation.itemIds.includes(id)) return false;
		// An action row that the filter does not touch, such as "Create …", is not a match.
		return filterActionItems || !itemActions.has(id);
	}

	// Without a search text there is no match, and a list that opens stays as it was.
	$effect(() => {
		if (!autoHighlight || !currentIsOpen || !filterValue.trim()) {
			autoHighlightedId = null;
			return;
		}
		const virtualized = isListVirtualized && items;
		const ids = virtualized ? filteredItemIds : navigation.itemIds;
		// A row of a virtualized list says that it is disabled only after it mounts.
		if (virtualized) void visibleItemIds.has(ids[0]);
		// An answer with the same rows changes no id.
		void older.waiting;
		untrack(() => {
			const focusedId = navigation.focusedId;
			// A highlight that the user moved stays, while its item is in the list. The one that
			// this effect made follows the first match, for example when a server sends new results.
			if (focusedId !== null && focusedId !== autoHighlightedId && ids.includes(focusedId)) return;
			navigation.setFocused(null);
			navigation.first(isMatch);
			autoHighlightedId = navigation.focusedId;
		});
	});

	function setIsOpen(open: boolean) {
		// No-op guard: prevents duplicate onOpenChange notifications when close
		// is requested twice (e.g. Escape closing and then blur handling).
		if (open === currentIsOpen) return;
		statusQuiet = false;
		if (!isOpenControlled) {
			isOpenInternal = open;
			keptOpen.value = open; // Update bindable prop
		}
		onOpenChange?.(open);
		// Reset focus and pending when closing
		if (!open) {
			navigation.setFocused(null);
			navigation.setPendingDirection(null);
		}
	}

	function setInputValueHandler(val: string) {
		statusQuiet = false;
		// Clear tag virtual focus when typing
		focusedTagId = null;
		// The rows that mount with the list that this text opens are old too.
		if (filter === null && !untrack(() => currentIsOpen)) void tick().then(older.hold);
		changeInputValue(val);
		// Reset focus when filter changes (user typing)
		navigation.setFocused(null);

		// Re-enable filtering when user starts typing/editing
		if (!shouldFilter) {
			shouldFilter = true;
		}

		// Instant deselection when input is cleared (single mode only)
		// In multiple mode, selections are managed via tags, not input
		if (selectionMode === 'single' && val.trim() === '' && currentSelection.size > 0) {
			commitSelection(new Set());
			selectedLabel = '';
		}
	}

	/** A change of the text that the consumer hears of. */
	function changeInputValue(val: string, write = !isInputControlled) {
		// The rows on screen are the ones of the text before.
		if (filter === null && val !== untrack(() => currentInputValue)) older.hold();
		if (write) {
			inputValueInternal = val;
			keptInputValue.value = val; // Update bindable prop
		}
		onInputChange?.(val);
	}

	function syncInputValue(val: string, options?: { notifyInputChange?: boolean }) {
		if (options?.notifyInputChange ?? true) changeInputValue(val);
		else if (!isInputControlled) {
			inputValueInternal = val;
			keptInputValue.value = val;
		}
	}

	function getSelectedItemLabel(selectedId: string | number) {
		const registeredLabel = navigation.itemLabels.get(selectedId);
		if (registeredLabel) return registeredLabel;

		return getItemLabelByValue(selectedId);
	}

	$effect(() => {
		if (selectionMode !== 'single') return;

		const selectedId = Array.from(currentSelection)[0];
		if (selectedId === undefined) {
			const previousSelectedLabel = selectedLabel;
			selectedLabel = '';

			if (
				!isInputControlled &&
				previousSelectedLabel &&
				currentInputValue === previousSelectedLabel
			) {
				syncInputValue('', { notifyInputChange: false });
			}

			return;
		}

		const label = getSelectedItemLabel(selectedId);
		if (!label) return;

		const previousSelectedLabel = selectedLabel;
		const shouldSyncInput =
			!isInputControlled &&
			(currentInputValue === '' || currentInputValue === previousSelectedLabel);

		selectedLabel = label;

		if (shouldSyncInput) {
			shouldFilter = false;
			if (currentInputValue !== label) {
				syncInputValue(label, { notifyInputChange: false });
			}
		}
	});

	/** Takes a new selection, unless the parent controls it, and reports it. */
	function commitSelection(next: Set<string | number>) {
		if (!isSelectionControlled) {
			selectedInternal = next;
			keptValue.value = toExternalValue(next);
		}
		onChange?.(toExternalValue(next));
	}

	function selectItem(id: string | number, label: string) {
		let newSelection: Set<string | number>;
		statusQuiet = false;

		if (selectionMode === 'single') {
			newSelection = new Set([id]);
			shouldFilter = false;
			// Save the label persistently for restore on blur/escape
			selectedLabel = label;
			// Keep the selected label visible in the input without re-triggering
			// external filtering during the popover close animation.
			syncInputValue(label, { notifyInputChange: false });
			if (effectiveCloseOnSelect) {
				closePopover(true); // Close and keep focus on input
			}
		} else {
			const isTogglingOff = effectiveSelectionBehavior === 'toggle' && currentSelection.has(id);

			if (isTogglingOff) {
				newSelection = new Set(
					Array.from(currentSelection).filter((selectedId) => selectedId !== id)
				);
			} else {
				newSelection = new Set([...currentSelection, id]);
				keepText(id, label, getItemLabelByValue(id));
			}
			// Clear input after selection in multiple mode (to continue searching)
			changeInputValue('', true);
			if (effectiveCloseOnSelect) {
				closePopover(true); // Close and keep focus on input
			}
		}

		commitSelection(newSelection);
	}

	function keepText(id: string | number, text: string, itemName = itemNames.get(id)) {
		optionTexts.set(id, { text, itemName });
	}

	/** The text of a tag. */
	function tagLabel(id: string | number) {
		const kept = optionTexts.get(id);
		const name = itemNames.get(id) ?? kept?.itemName;
		return (kept?.itemName === name ? kept?.text : name) ?? String(id);
	}

	function removeItem(id: string | number) {
		// If removing the focused tag, clear virtual focus
		if (focusedTagId === id) {
			focusedTagId = null;
		}
		const newSelection = new Set(
			Array.from(currentSelection).filter((selectedId) => selectedId !== id)
		);
		commitSelection(newSelection);

		// The parent can refuse the removal: the tag then stays, with its label, and nothing is said.
		if (!currentSelection.has(id)) {
			const tag = tagLabel(id);
			announcePolite(localize($localeStore, TAG_REMOVED, { tag }), inputRef?.ownerDocument);
			statusQuiet = true;
		}

		// Clear selectedLabel if we removed the last item
		if (newSelection.size === 0) {
			selectedLabel = '';
		}
	}

	function clearSelection() {
		commitSelection(new Set());
		selectedLabel = '';

		// Also clear the input
		changeInputValue('');
	}

	function reset() {
		closePopover();
		focusedTagId = null;
		const isSame =
			currentSelection.size === initialSelection.size &&
			Array.from(initialSelection).every((id) => currentSelection.has(id));
		if (!isSame) commitSelection(initialSelection);
		// Without a label, an empty text takes the one of the selection (see the effect above).
		selectedLabel = '';
		if (currentInputValue !== initialText) syncInputValue(initialText);
	}

	function openPopover(options?: { reason?: 'input' | 'manual' }) {
		if (!disabled && !readonly) {
			// Don't open if triggerRef is not set yet (prevents race condition with focus trap)
			if (!triggerRef) {
				return;
			}
			// When the open is caused by typing, the user is actively filtering:
			// keep the filter they just started and don't move focus to the
			// previous selection.
			const openedByTyping = options?.reason === 'input';
			// If opening with a selection, disable filtering to show all options
			if (!openedByTyping) {
				if (currentSelection.size > 0 && selectionMode === 'single') {
					shouldFilter = false;
				} else {
					shouldFilter = true;
				}
			}
			setIsOpen(true);
			// Auto-focus the selected item when opening with a selection
			// This way the first arrow key press will navigate from the selection
			if (!openedByTyping && currentSelection.size > 0 && selectionMode === 'single') {
				const selectedId = Array.from(currentSelection)[0];
				navigation.setFocused(selectedId);
			}
		}
	}

	function closePopover(refocusInput = false) {
		// setIsOpen(false) already clears the virtual focus and any pending
		// direction. Item registration follows the item mount cycle (items stay
		// mounted through the exit animation and unregister on destroy), so we
		// must not wipe itemIds here or a quick reopen would leave navigation
		// without registered items.
		setIsOpen(false);
		// Only refocus input when explicitly requested (e.g., after selection)
		// Never refocus in focus mode to prevent re-opening
		if (refocusInput && trigger !== 'focus') {
			inputRef?.focus();
		}
	}

	function togglePopover() {
		if (currentIsOpen) {
			closePopover();
		} else {
			openPopover();
		}
	}

	function syncFocusWithin() {
		focusWithin =
			!!wrapperRef && !!document.activeElement && wrapperRef.contains(document.activeElement);
		if (!focusWithin) {
			focusVisible = false;
			// Clean up stale data-focused/data-focus-visible that Popover.Root's
			// focus-state module may have set imperatively on the wrapper (the
			// wrapper is briefly used as triggerRef before the input overrides it).
			if (wrapperRef) {
				delete wrapperRef.dataset.focused;
				delete wrapperRef.dataset.focusVisible;
			}
		}
	}

	function handleFocusIn(event: FocusEvent) {
		focusWithin = true;
		focusVisible = shouldShowFocusVisible(event.target as HTMLElement | null);
	}

	function handleFocusOut() {
		queueMicrotask(syncFocusWithin);
	}

	function setFocusVisibleState(visible: boolean) {
		focusVisible = visible && focusWithin;
	}

	// Use navigation hook methods for keyboard navigation
	function selectFocusedItem() {
		const id = activeId;
		if (id === null || listboxCtxRef?.isDisabled(id)) return;
		// A virtualized list keeps the highlight on a row that becomes disabled: ask the row.
		if (rowElement(id)?.getAttribute('aria-disabled') === 'true') return;
		if (activateItemAction(id, 'keyboard')) return;
		selectItem(id, navigation.itemLabels.get(id) ?? String(id));
	}

	function registerItemAction(id: string | number, registration: ComboBoxItemActionRegistration) {
		actionIds.add(id);
		itemActions.set(id, registration);
	}

	function unregisterItemAction(id: string | number) {
		itemActions.delete(id);
	}

	function activateItemAction(id: string | number, source: ComboBoxItemActionSource) {
		if (disabled) return false;

		const action = itemActions.get(id);
		if (!action) return false;

		const details = {
			id,
			textValue: action.textValue,
			inputValue: currentInputValue,
			source
		};

		if (action.closeOnAction) {
			closePopover(true);
		}

		action.onAction(details);
		return true;
	}

	/**
	 * Handle input blur or escape - restore selection label or clear if no selection
	 */
	function consumePopoverPointerDown() {
		if (!popoverPointerDownPending) return false;
		popoverPointerDownPending = false;
		return true;
	}

	function handleInputBlur(event?: FocusEvent) {
		// Clear tag virtual focus
		focusedTagId = null;

		const nextFocusedElement = event?.relatedTarget;
		const isMovingFocusWithinCombobox =
			nextFocusedElement instanceof Node &&
			((wrapperRef?.contains(nextFocusedElement) ?? false) ||
				(listboxRef?.contains(nextFocusedElement) ?? false));

		if (isMovingFocusWithinCombobox || consumePopoverPointerDown()) {
			return;
		}

		if (!shouldCloseOnBlurState) {
			return;
		}
		// Close popover first to prevent flash of options when clearing input
		closePopover();

		// In multiple mode, always clear the input on blur
		if (selectionMode === 'multiple') {
			if (currentInputValue.trim() !== '') changeInputValue('', true);
			return;
		}

		// Single mode: If there's no selection and input has content, clear it
		if (currentSelection.size === 0) {
			if (currentInputValue.trim() !== '') changeInputValue('', true);
			return;
		}

		// If there's a selection, restore its label (using persistent selectedLabel)
		if (currentSelection.size > 0 && selectedLabel) {
			if (selectedLabel !== currentInputValue) {
				// Restore the selected label
				syncInputValue(selectedLabel, { notifyInputChange: false });
			}
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (disabled) return;
		// Ignore keystrokes that are part of an IME composition (e.g. CJK input)
		// so Enter/arrows don't select items or navigate mid-composition.
		if (isComposingKey(event)) return;
		trackInteractionModality(event, event.target as HTMLElement | null);

		// The keys of the marked tag, in multiple mode
		if (
			focusedTagId !== null &&
			selectionMode === 'multiple' &&
			currentSelection.has(focusedTagId)
		) {
			const selectedIds = Array.from(currentSelection);
			const index = selectedIds.indexOf(focusedTagId);
			const action = markedTagAction(event, index, selectedIds.length, isRtl(inputRef));

			if (action !== null) {
				if (typeof action === 'number') focusedTagId = selectedIds[action];
				else if (action === 'leave') focusedTagId = null;
				else if (!readonly) {
					removeItem(focusedTagId);
					const next = markAfterRemoval(index, selectedIds.length);
					selectedIds.splice(index, 1);
					focusedTagId = next === null ? null : selectedIds[next];
				}
				event.preventDefault();
				return;
			}

			switch (event.key) {
				case 'ArrowUp': {
					focusedTagId = null;
					if (!currentIsOpen) {
						openPopover();
						navigation.setPendingDirection('last');
					} else {
						navigation.previous();
					}
					event.preventDefault();
					return;
				}
				case 'ArrowDown': {
					focusedTagId = null;
					if (!currentIsOpen) {
						openPopover();
						navigation.setPendingDirection('first');
					} else {
						navigation.next();
					}
					event.preventDefault();
					return;
				}
				case 'Escape': {
					focusedTagId = null;
					// This key is done here: a dialog around the field stays open. An open list
					// closes below.
					event.preventDefault();
					event.stopPropagation();
					break;
				}
				default: {
					// Character keys: clear tag focus, let character go to input
					if (event.key.length === 1 && !isShortcut(event)) {
						focusedTagId = null;
						// Don't prevent default - character will be typed in input
						return;
					}
					break;
				}
			}
		}

		// From the start of the text to the last tag, which closes the list.
		if (
			selectionMode === 'multiple' &&
			currentSelection.size > 0 &&
			isArrowToTags(event, event.target as HTMLInputElement)
		) {
			closePopover();
			focusedTagId = Array.from(currentSelection).pop()!;
			event.preventDefault();
			return;
		}

		// `Shift+Home` or `Alt+ArrowLeft` are for the text. `Alt+ArrowDown` also opens a closed list.
		if (isTextKey(event) && !(event.altKey && event.key === 'ArrowDown' && !currentIsOpen)) return;
		if (currentIsOpen && moveHighlight(event, navigation)) return;

		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowUp':
				// The list is closed: an open one took the key above.
				openPopover();
				// With a selection, `openPopover` already focused it.
				if (currentSelection.size === 0 || selectionMode !== 'single') {
					navigation.setPendingDirection(event.key === 'ArrowDown' ? 'first' : 'last');
				}
				event.preventDefault();
				break;
			case 'ArrowLeft':
			case 'ArrowRight':
				if (currentIsOpen) {
					// Reset focus when using horizontal arrows, but allow cursor movement
					navigation.setFocused(null);
					// Don't prevent default - let the cursor move in the input
				}
				break;
			case 'Enter':
				event.preventDefault();
				// One press does one thing: a held key must not open the list and then select.
				if (event.repeat) break;
				if (!currentIsOpen) {
					openPopover();
					if (currentSelection.size === 0 || selectionMode !== 'single') {
						navigation.setPendingDirection('first');
					}
					break;
				}
				selectFocusedItem();
				break;
			case 'Escape':
				if (currentIsOpen && shouldCloseOnEscapeState) {
					closePopover(true); // Keep focus on input after Escape
					// Stop propagation so parent dialogs don't also close
					event.stopPropagation();
					event.stopImmediatePropagation();
					handleInputBlur();
					// Escape is a keyboard-only path, so focus-visible remains enabled for the input.
					focusVisible = true;
					event.preventDefault();
				}
				break;
			case 'Backspace':
				// Some browsers go to the last page for `Backspace` in a read-only field.
				if (readonly) event.preventDefault();
				// In multiple mode, remove last tag when input is empty. A held key empties the text
				// only, and a shortcut is not for the tags.
				else if (
					selectionMode === 'multiple' &&
					currentInputValue === '' &&
					currentSelection.size > 0 &&
					!event.repeat &&
					!isShortcut(event)
				) {
					removeItem(Array.from(currentSelection).pop()!);
				}
				// Don't prevent default - let backspace work normally in input
				break;
		}
	}

	function bindWrapper(node: HTMLElement | null) {
		wrapperRef = node;
		if (!node) return;
		triggerRef = node;
		onFormReset(node, reset);
	}

	const ctx: ComboBoxContext<T> = {
		get instanceId() {
			return instanceId;
		},
		field,
		get inputValue() {
			return filterValue; // Returns empty string when shouldFilter is false
		},
		get displayValue() {
			return currentInputValue; // Always returns the actual input value
		},
		get isOpen() {
			return currentIsOpen;
		},
		get inputRef() {
			return inputRef;
		},
		get triggerRef() {
			return triggerRef;
		},
		get selectedValue() {
			return currentSelection;
		},
		get isDisabled() {
			return disabled;
		},
		get isPending() {
			return pending;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		get shouldCloseOnEscape() {
			return shouldCloseOnEscapeState;
		},
		get shouldCloseOnBlur() {
			return shouldCloseOnBlurState;
		},
		get isReadOnly() {
			return readonly;
		},
		get selectionMode() {
			return selectionMode;
		},
		get trigger() {
			return trigger;
		},
		get shouldFilter() {
			return shouldFilter;
		},
		get filter() {
			return filter;
		},
		get filterActionItems() {
			return filterActionItems;
		},
		get focusedItemId() {
			return activeId;
		},
		get itemIds() {
			return navigation.itemIds;
		},
		get visibleCount() {
			return visibleItemIds.size;
		},
		get itemLabels() {
			return navigation.itemLabels;
		},
		tagLabel,
		get isStatusQuiet() {
			return statusQuiet;
		},
		get pendingFocusDirection() {
			return navigation.pendingFocusDirection;
		},
		get listboxCtx() {
			return listboxCtxRef;
		},
		get listboxRef() {
			return listboxRef;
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
		get hasEmptyPart() {
			return emptyPartCount > 0;
		},
		registerEmptyPart: () => {
			emptyPartCount += 1;
			return () => {
				emptyPartCount -= 1;
			};
		},
		setVirtualized: (virtualized) => {
			isListVirtualized = virtualized;
		},
		setInputRef: (el) => {
			inputRef = el;
		},
		setTriggerRef: (el) => {
			triggerRef = el;
		},
		setListboxCtx: (ctx) => {
			listboxCtxRef = ctx;
		},
		setListboxRef: (el) => {
			listboxRef = el;
		},
		setInputValue: setInputValueHandler,
		open: openPopover,
		close: closePopover,
		toggle: togglePopover,
		select: selectItem,
		removeItem,
		clearSelection,
		onOpenChange: setIsOpen,
		setFocusedItemId: (id) => older.point(id, navigation.setFocused),
		registerItem: (id, label) => {
			older.relabel(id, label);
			navigation.register(id, label);
		},
		unregisterItem: (id) => {
			navigation.unregister(id);
			unregisterItemAction(id);
		},
		registerVisibleItem: (id, label) => {
			visibleItemIds.add(id);
			if (label !== undefined && selectionMode === 'multiple') keepText(id, label);
		},
		unregisterVisibleItem: (id) => {
			visibleItemIds.delete(id);
		},
		registerItemAction,
		unregisterItemAction,
		activateItemAction,
		handleKeydown,
		handleInputBlur,
		setFocusVisible: setFocusVisibleState,
		get focusedTagId() {
			return focusedTagId;
		},
		setFocusedTagId: (id: string | number | null) => {
			focusedTagId = id;
		},
		markPopoverPointerDown: () => {
			popoverPointerDownPending = true;
			// The marker only needs to survive the mousedown -> blur window.
			// Clear it on the next mouseup so item clicks that prevent the blur
			// (preventDefault) don't leave a stale flag that would swallow a
			// later, unrelated blur (e.g. Tab-out after the click). Not on
			// pointerup: on a touch screen it comes before the mousedown.
			window.addEventListener(
				'mouseup',
				() => {
					popoverPointerDownPending = false;
				},
				{ once: true, capture: true }
			);
		},
		consumePopoverPointerDown,
		setShouldCloseOnEscape: (value: boolean) => {
			shouldCloseOnEscapeState = value;
		},
		setShouldCloseOnBlur: (value: boolean) => {
			shouldCloseOnBlurState = value;
		}
	};

	setComboBoxContext(ctx);
	// The input holds the text of the option, thus the field submits the keys.
	field?.track(() => toExternalValue(currentSelection), true);
</script>

<div
	bind:this={() => wrapperRef, bindWrapper}
	role="group"
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	aria-busy={pending ? 'true' : undefined}
	class={className}
	data-combobox
	data-focused={focusWithin || undefined}
	data-disabled={disabled || undefined}
	data-pending={pending || undefined}
	data-readonly={readonly || undefined}
	data-focus-within={focusWithin || undefined}
	data-focus-visible={focusVisible || undefined}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
>
	{#if children}
		{@render children()}
	{/if}
</div>
