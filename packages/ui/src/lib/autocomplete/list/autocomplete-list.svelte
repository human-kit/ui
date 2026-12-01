<script lang="ts" generics="T extends object = object">
	import { untrack, type ComponentProps, type Snippet } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { useAutocompleteContext } from '../root/context.js';
	import { ListBoxRoot as ListBox, type ListBoxContext } from '../../listbox/index.js';

	/**
	 * Autocomplete.List - The always-visible, filterable listbox.
	 *
	 * Wraps ListBox and owns selection: pass `selectionMode`, `value`,
	 * `defaultValue` and `onChange` here. Focus is handled virtually by the
	 * Autocomplete (the input keeps DOM focus), so `disableFocusHandling` is forced.
	 */
	type AutocompleteListProps = Omit<
		ComponentProps<typeof ListBox>,
		// Controlled internally by Autocomplete. The empty state is owned by
		// `Autocomplete.Empty`, so the ListBox's built-in placeholder is suppressed.
		| 'context'
		| 'element'
		| 'disableFocusHandling'
		| 'id'
		| 'items'
		| 'children'
		| 'emptyPlaceholder'
		| 'virtualizer'
	> & {
		/** The items, for a list that the component makes from an array. */
		items?: Iterable<T>;
		/** The content of the list. From an array of items, it receives one item. */
		children?: Snippet<[T]> | Snippet;
		/**
		 * Makes only the options near the viewport. It needs the items on the root —
		 * `<Autocomplete.Root items={...}>` — which filters them itself: an item that is not
		 * rendered cannot hide itself. The `virtualizer` prop of `ListBox` gives the other two
		 * conditions: every row has the same height, and the list is the element that scrolls.
		 */
		virtualizer?: { rowHeight?: number; overscan?: number };
		/**
		 * What the list shows when no item agrees with the search text, for a virtualized list:
		 * there, `children` draws one row and has no place for `Autocomplete.Empty`.
		 */
		empty?: Snippet;
	};

	let {
		'aria-label': ariaLabel = 'Options',
		children,
		items,
		virtualizer,
		empty,
		...props
	}: AutocompleteListProps = $props();

	// Render nothing for the ListBox's built-in empty UI; `Autocomplete.Empty` is
	// the query-aware empty state. Cast to string so the value reads as a non-empty,
	// non-string placeholder (a snippet) that renders no content.
	const suppressEmptyPlaceholder = blankPlaceholder as unknown as string;

	const ctx = useAutocompleteContext();
	let listboxCtx: ListBoxContext | undefined = $state();
	let listboxElement: HTMLElement | undefined = $state();

	// A virtualized list always renders the root's filtered items, never a copy passed here.
	const virtualItems = $derived(
		virtualizer && ctx.items !== undefined ? (ctx.filteredItems as T[]) : undefined
	);
	const renderedItems = $derived(virtualItems ?? items);

	// At init as well as in the effect: effects do not run on the server, and the server
	// render has to agree with the first client render on which rows the list shows.
	untrack(() => ctx.setVirtualized(Boolean(virtualizer)));

	$effect(() => {
		ctx.setVirtualized(Boolean(virtualizer));
		return () => ctx.setVirtualized(false);
	});

	if (dev) {
		$effect(() => {
			if (virtualizer && ctx.items === undefined) {
				console.warn(
					'[Autocomplete.List]: `virtualizer` needs the list on the root — ' +
						'<Autocomplete.Root items={...}> — since the filter and the navigation are ' +
						'resolved there. Without it the list is not virtualized.'
				);
			}
		});
	}

	// Wire the inner ListBox context + element to the Autocomplete context so the
	// root can select the virtually-focused item and scope DOM queries.
	$effect(() => {
		if (listboxCtx) ctx.setListboxCtx(listboxCtx);
	});

	$effect(() => {
		ctx.setListboxRef(listboxElement ?? null);
	});

	// A new search makes a new list, and the scroll of the last one pointed into the middle of
	// it. It goes back to the top, where the first result is.
	let lastQuery: string | undefined;
	$effect(() => {
		const query = ctx.inputValue;
		if (!virtualItems) return;
		untrack(() => {
			const changed = lastQuery !== undefined && lastQuery !== query;
			lastQuery = query;
			if (changed && listboxElement && listboxElement.scrollTop !== 0) {
				listboxElement.scrollTop = 0;
				listboxElement.dispatchEvent(new Event('scroll'));
			}
		});
	});

	/** Bumped by each scroll, so an older one that is still retrying gives up. */
	let scrollRequest = 0;

	// The DOM focus stays in the input (aria-activedescendant), thus moving it can land on a
	// row the window has not rendered. The list scrolls there before the input points at it;
	// the first attempts can come before the list measured its rows, and they retry.
	async function scrollToFocused(list: ListBoxContext, id: string | number, index: number) {
		const request = ++scrollRequest;
		for (let attempt = 0; attempt < 30; attempt += 1) {
			const applied = await list.scrollIndexIntoView(index, { align: 'nearest' });
			if (request !== scrollRequest || applied) return;
			await new Promise((resolve) => requestAnimationFrame(resolve));
			if (request !== scrollRequest || ctx.focusedItemId !== id) return;
		}
	}

	$effect(() => {
		const focusedId = ctx.focusedItemId;
		if (!virtualItems || focusedId === null || !listboxCtx) return;
		const index = ctx.filteredItemIds.indexOf(focusedId);
		if (index < 0) return;
		const list = listboxCtx;
		untrack(() => void scrollToFocused(list, focusedId, index));
	});
</script>

<!-- Suppress ListBox's built-in empty UI; Autocomplete.Empty owns the empty state. -->
{#snippet blankPlaceholder()}{/snippet}

<ListBox
	{...props}
	bind:context={listboxCtx}
	bind:element={listboxElement}
	id={`autocomplete-listbox-${ctx.instanceId}`}
	items={renderedItems}
	virtualizer={virtualItems ? virtualizer : undefined}
	getItemKey={virtualItems
		? (item: T) => ctx.getItemKey(item) ?? String(item)
		: (props.getItemKey as ((item: T) => string | number) | undefined)}
	{children}
	emptyPlaceholder={virtualItems && empty ? (empty as unknown as string) : suppressEmptyPlaceholder}
	aria-label={ariaLabel}
	disableFocusHandling={true}
/>
