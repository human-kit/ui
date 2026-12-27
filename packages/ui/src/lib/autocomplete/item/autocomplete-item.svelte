<script lang="ts" module>
	export const AUTOCOMPLETE_ITEM_CONTEXT_KEY = Symbol.for('autocomplete-item');

	export type AutocompleteItemContext = {
		id: string | number;
	};
</script>

<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { onDestroy, setContext, untrack } from 'svelte';
	import ListBoxItem from '../../listbox/item/listbox-item.svelte';
	import { useAutocompleteContext } from '../root/context.js';
	import { useDrawnText } from '../../primitives/older-rows.svelte.js';

	/**
	 * Autocomplete.Item wraps ListBox.Item and adds Autocomplete behavior:
	 * - Local filtering based on the search query (hidden items are removed).
	 * - Virtual focus (aria-activedescendant pattern) driven by the root.
	 * - Unique ID scoped by instanceId for multiple autocompletes on a page.
	 */
	type AutocompleteItemProps = Omit<
		ComponentProps<typeof ListBoxItem>,
		// Internal override props controlled by Autocomplete.Item
		| 'customId'
		| 'disableFocusHandling'
		| 'isFocusedOverride'
		| 'isFocusVisibleOverride'
		| 'onItemSelect'
		| 'onResolvedTextValue'
		| 'onItemHoverStart'
		| 'scrollOnFocus'
		| 'isParentDisabled'
		| 'forwardedProps'
	>;

	// The props of the inner item go to it by name, and the others (attributes, handlers) through
	// `forwardedProps`: a spread would make each read of a prop of the item go through the merged
	// object, on every item of the list.
	let {
		id,
		textValue,
		disabled,
		class: className,
		pressed,
		children,
		...props
	}: AutocompleteItemProps = $props();

	const ctx = useAutocompleteContext();

	// Provide item context for child components like ItemIndicator.
	setContext<AutocompleteItemContext>(AUTOCOMPLETE_ITEM_CONTEXT_KEY, {
		get id() {
			return id;
		}
	});

	// Text value for filtering/display: the prop, else the one read from the rendered content.
	// Seeded with the prop, so that the report of the mounted item writes the same value and
	// invalidates nothing.
	let resolvedTextValue = $state<string | null>(untrack(() => textValue ?? null));
	const effectiveTextValue = () => textValue || resolvedTextValue || '';

	const forgetDrawnText = untrack(() => (textValue ? undefined : useDrawnText(id)));

	// Plain functions rather than deriveds: each is cheap, and a derived per value per item is
	// memory and mount time for a list that mounts every item at once.
	// `disabledKeys` of the list disables an item that has no `disabled` of its own.
	const isDisabled = () =>
		Boolean(disabled) || ctx.isDisabled || (ctx.listboxCtx?.disabledKeys.has(id) ?? false);

	// Visible when there is no query, filtering is disabled, the text value hasn't
	// resolved yet (keep visible until mount resolves it), or the filter matches.
	// A virtualized list renders only the rows that passed the root's filter.
	const isVisible = $derived(
		ctx.isVirtualized ||
			!ctx.inputValue.trim() ||
			!effectiveTextValue() ||
			ctx.filter === null ||
			ctx.filter(effectiveTextValue(), ctx.inputValue)
	);

	// A derived, for all that it costs a signal per item: without it each change of the highlighted
	// row runs the effects of every item.
	const isFocused = $derived(ctx.focusedItemId === id);

	// The props of the inner item, read through getters: Svelte keeps a derived for each prop of a
	// component that is an expression, which is three signals per item.
	const view = {
		get customId() {
			return `autocomplete-item-${ctx.instanceId}-${id}`;
		},
		get focused() {
			return isFocused;
		},
		get focusVisible() {
			return isFocused && ctx.isFocusVisible;
		}
	};

	// Not reactive: only the registration below reads them.
	let isRegistered = false;
	let isVisibleRegistered = false;

	// Register for navigation only while visible and enabled. Visible-item
	// tracking additionally includes disabled items so Empty/Status match what
	// is actually rendered on screen.
	function syncRegistration(
		visible: boolean,
		disabled: boolean,
		label: string,
		itemId: string | number
	) {
		untrack(() => {
			if (visible && !isVisibleRegistered) {
				ctx.registerVisibleItem(itemId);
				isVisibleRegistered = true;
			} else if (!visible && isVisibleRegistered) {
				ctx.unregisterVisibleItem(itemId);
				isVisibleRegistered = false;
			}

			if (visible && !disabled) {
				// register() is idempotent for the id and refreshes the label map,
				// so re-running it keeps the navigation label in sync when a
				// dynamic `textValue` changes while the item stays registered.
				ctx.registerItem(itemId, label);
				isRegistered = true;
			} else if ((!visible || disabled) && isRegistered) {
				ctx.unregisterItem(itemId);
				isRegistered = false;
			}
		});
	}

	// The first registration runs during setup, not in the effect: a state write from an
	// effect during the mount flush makes Svelte re-run the blocks that read it (Empty,
	// Status) eagerly, once per item, which cost more than the items themselves. The effect
	// then finds everything registered and only follows later changes.
	untrack(() => syncRegistration(isVisible, isDisabled(), effectiveTextValue() || String(id), id));

	$effect(() => {
		syncRegistration(isVisible, isDisabled(), effectiveTextValue() || String(id), id);
	});

	function handleResolvedTextValue(label: string) {
		if (!label) return;
		resolvedTextValue = label;
		if (isRegistered) ctx.registerItem(id, label);
	}

	onDestroy(() => {
		forgetDrawnText?.();
		if (isRegistered) ctx.unregisterItem(id);
		if (isVisibleRegistered) ctx.unregisterVisibleItem(id);
	});

	function handleHoverStart(itemId: string | number) {
		// The pointer takes the virtual focus, the same as in a ComboBox. Without
		// this the keys move one row and the pointer marks another, and both read
		// as the current one at the same time — which the item cannot correct on
		// its own, because it only sees its own attributes.
		ctx.setFocusVisible(false);
		ctx.setFocusedItemId(itemId);
	}

	function handleSelect(itemId: string | number) {
		if (ctx.isReadOnly) return;
		// Selection here is pointer-driven (click); clear the keyboard focus ring.
		ctx.setFocusVisible(false);
		ctx.setFocusedItemId(itemId);
		ctx.listboxCtx?.select(itemId);
		// Virtual-focus invariant: DOM focus must live on the input. If focus was lost
		// (e.g. the user clicked away and then picked an option), return it to the input
		// so keyboard navigation and typing keep working.
		ctx.focusInput();
	}
</script>

{#if isVisible}
	<ListBoxItem
		{id}
		{textValue}
		{disabled}
		class={className}
		{pressed}
		{children}
		forwardedProps={props}
		customId={view.customId}
		disableFocusHandling={true}
		isFocusedOverride={view.focused}
		isFocusVisibleOverride={view.focusVisible}
		onItemSelect={handleSelect}
		onResolvedTextValue={handleResolvedTextValue}
		onItemHoverStart={handleHoverStart}
		scrollOnFocus={true}
		isParentDisabled={ctx.isDisabled}
	/>
{/if}
