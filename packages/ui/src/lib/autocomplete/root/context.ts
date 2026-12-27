import type { FieldControl } from '../../primitives/field-context.js';
import { setContext, getContext } from 'svelte';
import { foldForSearch } from '../../primitives/text.js';
import type { ListBoxContext } from '../../listbox/root/context.js';

/**
 * Filter predicate used to decide whether an item is visible for a given query.
 * Return `true` to keep the item, `false` to hide it.
 */
export type AutocompleteFilter = (textValue: string, inputValue: string) => boolean;

/**
 * Default local filter: a "contains" match that ignores the letter case and the accents.
 */
export function defaultAutocompleteFilter(textValue: string, inputValue: string): boolean {
	return foldForSearch(textValue).includes(foldForSearch(inputValue.trim()));
}

/**
 * Context shared between Autocomplete and its children.
 *
 * Note: the Autocomplete does NOT own selection state. Selection lives in the
 * inner ListBox (exposed via `Autocomplete.List`). The context only manages the
 * search query, local filtering and virtual focus (aria-activedescendant).
 */
export type AutocompleteContext = {
	/** Stable instance ID used to build internal ARIA ids. */
	instanceId: string;
	/** The `Field.Root` around the control. */
	field: FieldControl | undefined;
	/** Current search query (drives filtering). */
	inputValue: string;
	/** Whether the autocomplete is disabled. */
	isDisabled: boolean;
	/** Whether the autocomplete is read-only. */
	isReadOnly: boolean;
	/** Whether focus should currently be presented as keyboard-visible. */
	isFocusVisible: boolean;
	/** Local filter function. `null` disables local filtering (e.g. async/external). */
	filter: AutocompleteFilter | null;
	/** Currently virtually-focused item id (aria-activedescendant target). */
	focusedItemId: string | number | null;
	/** Registered navigable (enabled) item ids. */
	itemIds: (string | number)[];
	/**
	 * Number of currently visible items after filtering, including
	 * disabled-but-visible items. Used by Empty/Status so they reflect what is
	 * actually on screen (navigation registration only tracks enabled items).
	 */
	visibleCount: number;
	/** The `items` of the root, for a virtualized list. */
	items: readonly object[] | undefined;
	/** The items that pass the filter, in order. Empty without `items`. */
	filteredItems: readonly object[];
	/** The keys of `filteredItems`. */
	filteredItemIds: (string | number)[];
	/** Whether the list renders only the rows near its viewport. */
	isVirtualized: boolean;
	/** Reads the key of an item from `items`. */
	getItemKey: (item: object) => string | number | undefined;
	/** Set by `Autocomplete.List` when it virtualizes. */
	setVirtualized: (virtualized: boolean) => void;
	/** Reference to the input element. */
	inputRef: HTMLElement | null;
	/** Reference to the inner ListBox context (for selecting the focused item). */
	listboxCtx: ListBoxContext | null;
	/** Reference to the inner ListBox DOM element (for scoped queries). */
	listboxRef: HTMLElement | null;

	// Methods
	/** Update the search query. */
	setInputValue: (value: string) => void;
	/** Update root-level focus-visible state. */
	setFocusVisible: (visible: boolean) => void;
	/** Set the virtually-focused item id. */
	setFocusedItemId: (id: string | number | null) => void;
	/** Register an enabled, visible item for navigation. */
	registerItem: (id: string | number, label: string) => void;
	/** Unregister an item (e.g. when filtered out or destroyed). */
	unregisterItem: (id: string | number) => void;
	/** Register a visible item (independent of disabled state) for counting. */
	registerVisibleItem: (id: string | number) => void;
	/** Unregister a visible item. */
	unregisterVisibleItem: (id: string | number) => void;
	/** Set the input element ref. */
	setInputRef: (el: HTMLElement | null) => void;
	/** Return DOM focus to the input. Guarantees the virtual-focus invariant. */
	focusInput: () => void;
	/** Wire the inner ListBox context. */
	setListboxCtx: (ctx: ListBoxContext) => void;
	/** Wire the inner ListBox DOM element. */
	setListboxRef: (el: HTMLElement | null) => void;
	/** Handle keyboard events originating from the input. */
	handleKeydown: (event: KeyboardEvent) => void;
};

const AUTOCOMPLETE_KEY = Symbol('autocomplete');

export function setAutocompleteContext(ctx: AutocompleteContext) {
	setContext(AUTOCOMPLETE_KEY, ctx);
}

export function getAutocompleteContext(): AutocompleteContext | undefined {
	return getContext<AutocompleteContext>(AUTOCOMPLETE_KEY);
}

export function useAutocompleteContext(): AutocompleteContext {
	const ctx = getAutocompleteContext();
	if (!ctx) {
		throw new Error('Autocomplete components must be used within an Autocomplete.Root');
	}
	return ctx;
}
