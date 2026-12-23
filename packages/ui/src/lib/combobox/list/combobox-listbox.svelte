<script lang="ts" generics="T extends object = object">
	import { untrack, type ComponentProps, type Snippet } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { useComboBoxContext } from '../root/context.js';
	import { ListBoxRoot as ListBox, type ListBoxContext } from '../../listbox/index.js';

	/**
	 * ComboBox.ListBox - The list wrapper with selection management.
	 * Extends ListBox props, controlling selection internally.
	 * Supports both static children and dynamic items rendering.
	 */
	type ComboBoxListBoxProps = Omit<
		ComponentProps<typeof ListBox>,
		// Props controlled internally by ComboBox
		| 'selectionMode'
		| 'selectionBehavior'
		| 'value'
		| 'defaultValue'
		| 'onChange'
		| 'context'
		| 'element'
		| 'children'
		| 'items'
		| 'id'
	> & {
		/**
		 * The items, for a list that the component makes from an array. They replace the items of the
		 * ComboBox context.
		 */
		items?: Iterable<T>;
		/** The content of the listbox. From an array of items, it receives one item. */
		children?: Snippet<[T]> | Snippet;
		/**
		 * Makes only the options near the viewport. The `virtualizer` prop of `ListBox` gives the two
		 * conditions: all of the rows have the same height, and the list is the element that scrolls.
		 *
		 * Without its own `items`, it uses the filtered items of the ComboBox. A list without a
		 * virtualizer filters one item at a time, and that cannot work when most of the items are not in
		 * the DOM.
		 */
		virtualizer?: { rowHeight?: number; overscan?: number };
		/** The rows in the listbox above the options, for example a "Create …" action. */
		header?: Snippet;
	};

	let {
		'aria-label': ariaLabel = 'Options',
		children,
		items,
		virtualizer,
		header,
		emptyPlaceholder,
		...props
	}: ComboBoxListBoxProps = $props();

	const ctx = useComboBoxContext();
	let listboxCtx: ListBoxContext | undefined = $state();
	let listboxElement: HTMLElement | undefined = $state();
	const listboxSelection = $derived(Array.from(ctx.selectedValue));

	// Virtualizing means slicing, and only the ComboBox knows which items survived the filter
	// and in what order — so a virtualized list always renders *its* items, not a copy passed
	// down here. Anything else would filter with a predicate applied to rows that were never
	// rendered.
	const virtualItems = $derived(virtualizer ? (ctx.filteredItems as T[]) : undefined);

	// The root navigates by DOM order unless told otherwise; only a virtualized list needs
	// the item array instead, and saying so here keeps every other list — including one with
	// an action row in its header — navigating exactly as before.
	$effect(() => {
		ctx.setVirtualized(Boolean(virtualizer));
		return () => ctx.setVirtualized(false);
	});
	const renderedItems = $derived(virtualItems ?? items);

	if (dev) {
		$effect(() => {
			if (virtualizer && ctx.items === undefined) {
				console.warn(
					'[ComboBox.List]: `virtualizer` needs the list on the ComboBox itself — ' +
						'<ComboBox.Root items={...}> — since filtering and navigation are resolved ' +
						'there. Without it nothing is rendered.'
				);
			}
		});
	}

	// Whether the list has been open since the last time this ran, to tell "the list just
	// opened on its selection" from "the user is walking it with the arrows". Not `$state`:
	// both are read and written inside the effect below and nothing renders from them.
	let wasOpen = false;
	// Latched until the *selected* row is the one being scrolled to. Opening moves the focus
	// more than once — it lands on the first row before it lands on the selection — so a flag
	// consumed by the first scroll spent the centring on row zero and left the selection
	// pinned to the bottom edge.
	let openPendingScroll = false;

	// A new filter makes a new list, and the scroll of the last one pointed into the middle of
	// it: past the end of a list that now holds three rows, or at a row the user never asked
	// for. It goes back to the top, which is the first match.
	let lastFilteredItems: unknown = undefined;
	$effect(() => {
		const current = ctx.filteredItems;
		if (!virtualItems) return;
		untrack(() => {
			const changed = lastFilteredItems !== undefined && lastFilteredItems !== current;
			lastFilteredItems = current;
			// Typing clears the focused row. A list that opens on its selection also changes
			// its items (the filter is off while it shows the selection), and that one scrolls
			// to the selection instead.
			const typed = ctx.focusedItemId === null;
			if (changed && typed && listboxElement && listboxElement.scrollTop !== 0) {
				listboxElement.scrollTop = 0;
				listboxElement.dispatchEvent(new Event('scroll'));
			}
		});
	});

	/** Bumped by each scroll, so an older one that is still retrying gives up. */
	let scrollRequest = 0;

	/**
	 * Scrolls the list to the focused row, again on each frame until the scroll lands.
	 *
	 * The first attempts after an open happen while the list is still sizing itself, and they
	 * are clamped away or refused. They retry here rather than by an effect that tracks the
	 * scroll position: that effect pulled the list back to the focused row on every wheel tick.
	 */
	async function scrollToFocused(
		list: ListBoxContext,
		id: string | number,
		index: number,
		centre: boolean
	) {
		const request = ++scrollRequest;
		for (let attempt = 0; attempt < 30; attempt += 1) {
			const applied = await list.scrollIndexIntoView(index, {
				align: centre ? 'center' : 'nearest',
				settle: centre
			});
			if (request !== scrollRequest) return;
			if (applied) {
				// The latch is released by the scroll *landing*, not by asking for it: giving up
				// on a clamped first attempt left the selection wherever a later "nearest" put it.
				if (centre) openPendingScroll = false;
				return;
			}
			await new Promise((resolve) => requestAnimationFrame(resolve));
			if (request !== scrollRequest || ctx.focusedItemId !== id || !ctx.isOpen) return;
		}
	}

	// Keyboard focus lives on the ComboBox's input (aria-activedescendant), so moving it can
	// land on a row the window hasn't rendered. Ask the listbox for that index before the
	// input points at it — otherwise `aria-activedescendant` names an element that isn't
	// there and nothing scrolls.
	$effect(() => {
		const focusedId = ctx.focusedItemId;

		if (ctx.isOpen && !wasOpen) {
			openPendingScroll = true;
		}
		wasOpen = ctx.isOpen;

		if (!virtualItems || focusedId === null || !listboxCtx) return;

		// Over the filtered list, not `ctx.itemIds`: that one is built from item *registration*,
		// so in a virtualized list it only knows the rows that happen to be mounted.
		const index = ctx.filteredItemIds.indexOf(focusedId);

		if (index >= 0) {
			// Centred when opening lands on the selection: the user has to *find* it, and a row
			// flush against an edge reads as the end of the list. Everything else is nearest, so
			// the arrows move the list as little as possible.
			const [selectedId] = ctx.selectedValue;
			const isSelectedRow = selectedId !== undefined && focusedId === selectedId;
			const centre = openPendingScroll && isSelectedRow;
			const list = listboxCtx;

			untrack(() => void scrollToFocused(list, focusedId, index, centre));
		}
	});

	// Wire listbox context to combobox context when available
	$effect(() => {
		if (listboxCtx) {
			ctx.setListboxCtx(listboxCtx);
		}
	});

	// Wire listbox element ref to combobox context
	$effect(() => {
		if (listboxElement) {
			ctx.setListboxRef(listboxElement);
		}
	});

	// Defensive path: ComboBox items intercept selection through `onItemSelect`
	// and call `ctx.select` directly, so the inner ListBox rarely emits changes
	// on its own (e.g. only a future select-all could). The previous
	// implementation took `[0]` of the emitted set, which in multiple mode
	// re-toggled an already-selected id instead of applying the new one. Diff
	// against the current selection so only the actually-changed ids are applied.
	function handleSelectionChange(selection: Set<string | number>) {
		const current = new Set(ctx.selectedValue);

		for (const id of selection) {
			if (!current.has(id)) {
				const label = ctx.itemLabels.get(id) ?? String(id);
				ctx.select(id, label);
			}
		}

		for (const id of current) {
			// Re-read the live selection: in single mode, `ctx.select` above
			// already replaced the previous id, so removing it again would emit
			// a duplicate onChange.
			if (!selection.has(id) && ctx.selectedValue.has(id)) {
				ctx.removeItem(id);
			}
		}
	}
</script>

<!-- `ComboBox.Empty` is the empty state of a list that has one, thus the default text goes. -->
{#snippet blankPlaceholder()}{/snippet}

<ListBox
	{...props}
	emptyPlaceholder={emptyPlaceholder ?? (ctx.hasEmptyPart ? blankPlaceholder : undefined)}
	bind:context={listboxCtx}
	bind:element={listboxElement}
	id={`combobox-listbox-${ctx.instanceId}`}
	items={renderedItems}
	{virtualizer}
	{header}
	{children}
	selectionMode={ctx.selectionMode}
	value={listboxSelection}
	onChange={handleSelectionChange}
	aria-label={ariaLabel}
	disableFocusHandling={true}
/>
