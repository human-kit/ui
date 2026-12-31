<script lang="ts" module>
	// The attributes that the list renders itself. A prop of the same name replaces one, as the
	// spread after them did (see `syncOver`).
	const OWN_PROPS: ReadonlySet<string> = new Set([
		'role',
		'aria-multiselectable',
		'tabindex',
		'data-focus-within'
	]);
</script>

<script lang="ts" generics="T extends object = object">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { tick, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { stopRest, syncOver, type OverOwner } from '../../primitives/rest-props.svelte.js';
	import { createListBoxContext, type ListBoxContext, type ScrollIndexOptions } from './context.js';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { holdHover } from '../../primitives/pointer-hover.js';
	import { computeListWindow, scrollTopForIndex } from '../../primitives/list-virtualizer.js';
	import type { NavigationIntent } from '../../primitives/keyboard-navigation.js';
	import { getSelectionHost } from '../../primitives/selection-host.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';

	/**
	 * Props for the ListBox component.
	 * @template T - The type of items when using dynamic rendering with the `items` prop.
	 */
	type ListBoxProps = {
		/**
		 * The behavior of the selection: 'toggle' lets the user remove a selection, and 'replace' always
		 * selects.
		 */
		selectionBehavior?: 'toggle' | 'replace';
		/** The content while the list is empty. It can be a string or a Snippet. */
		emptyPlaceholder?: string | Snippet;
		/**
		 * The items, for a list that the component makes from an array. Use it with a snippet that
		 * receives one item.
		 */
		items?: Iterable<T>;
		/**
		 * Reads the key of an item. This is the same value as the `id` of `ListBox.Item`.
		 *
		 * You need it only with `virtualizer`. Without it, a Shift range is measured over the options in
		 * the DOM. In a virtualized list, those are only the rows near the viewport, thus the range
		 * stops at the scroll position of the user.
		 */
		getItemKey?: (item: T) => string | number;
		/**
		 * Reads the text of an item, for the typeahead of a virtualized list. The typeahead searches
		 * the whole array there, and most of the rows are not in the DOM to read their text from.
		 *
		 * Without it, the component reads `textValue`, `label` or `name` from the item, in that order.
		 */
		getItemText?: (item: T) => string;
		/** The keys of the items that must be disabled. The user cannot select them. */
		disabledKeys?: Iterable<string | number>;
		/** The selection mode: 'single' permits one selection, and 'multiple' permits more than one. */
		selectionMode?: 'single' | 'multiple';
		/** The selected keys. By default it goes in the two directions: use `bind:value`. */
		value?: Iterable<string | number>;
		/** The selection at the start, for when you give no `value`. */
		defaultValue?: Iterable<string | number>;
		/**
		 * Give your own code full control of the selection. The component stops to write back to
		 * `value`, and it reports only through `onChange`. Thus the parent can refuse a change: the
		 * parent does not send the new selection down. The default is off, because `bind:value` is the
		 * usual case and it needs the write-back.
		 */
		controlledValue?: boolean;
		/** The content of the listbox. It can be static children, or a snippet that receives one item. */
		children?: Snippet | Snippet<[T]>;
		/**
		 * The rows in the listbox above the items, for example an action row such as "Create …". They
		 * are not in `children`, because from an array of items the component calls that snippet one
		 * time for each item.
		 *
		 * In a virtualized list, the keyboard does not go into these rows. There, the keys move through
		 * the array of the items, and these rows are not in it.
		 */
		header?: Snippet;
		/** The CSS class names of the listbox container. */
		class?: string;
		/** The id of the listbox element. */
		id?: string;
		/** The accessible name of the listbox. A screen reader announces it. */
		'aria-label'?: string;
		/**
		 * The id of an element that the user sees, and that gives the listbox its name. Use it in place
		 * of `aria-label` when the list already has a heading.
		 */
		'aria-labelledby'?: string;
		/** The component calls it when the selection changes. */
		onChange?: (value: Set<string | number>) => void;
		/**
		 * Closes the menu around the list when the user picks an option. It applies only to a list in
		 * a `Menu.Content`, where the list takes the place of the menu items. The default for a single
		 * selection is the `closeOnSelect` value of the menu, which is `true`. A multiple selection
		 * keeps the menu open by default, so the user can pick more than one option.
		 */
		closeOnSelect?: boolean;
		/** Stops the DOM focus control on the root container, for a composition with a virtual focus. */
		disableFocusHandling?: boolean;
		/**
		 * At the last item, the arrow keys move the focus to the first item, and at the first item, to
		 * the last one.
		 */
		loop?: boolean;
		/**
		 * When the user types a character, the focus moves to the option whose text agrees with it.
		 *
		 * The default is `true`. With `disableFocusHandling`, the default is `false`, because the
		 * characters go to the element that has the focus, for example a combobox input.
		 */
		typeahead?: boolean;
		/**
		 * Makes only the rows near the viewport, and not all of the rows.
		 *
		 * The component obeys it only with `items`. The listbox must control the loop to cut it, thus a
		 * list written as static children is never virtualized.
		 *
		 * All of the rows must have the same height. This is what lets the component calculate the
		 * scrollbar without a measurement of each row. The component measures the height from the first
		 * row, but `rowHeight` replaces that measurement. Thus a list with your own styles needs no
		 * fixed number.
		 *
		 * The listbox element is the element that scrolls. Give it a maximum height and `overflow-y:
		 * auto`. A long list without a virtualizer needs the same.
		 */
		virtualizer?: { rowHeight?: number; overscan?: number };
	} & Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'role' | 'id' | 'aria-label' | 'aria-labelledby' | 'onchange'
	>;

	let {
		selectionBehavior = 'toggle',
		emptyPlaceholder = 'No items selected',
		items,
		getItemKey,
		getItemText,
		disabledKeys,
		selectionMode = 'single',
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue = false,
		children,
		header,
		class: className = '',
		id,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		onChange,
		closeOnSelect,
		disableFocusHandling = false,
		loop = false,
		typeahead,
		virtualizer,
		context = $bindable(),
		element = $bindable(),
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		onfocusin: onFocusInExternal,
		onfocusout: onFocusOutExternal,
		onscroll: onScrollExternal,
		...restProps
	}: ListBoxProps & { context?: ListBoxContext; element?: HTMLElement } = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		sameContent
	);

	let listboxElement: HTMLElement;

	// Expose the element through the bindable prop, and apply the props of the consumer to it by
	// hand instead of with a spread (see `syncOver`): once the element is bound, and then last in
	// the template effect, after the attributes that a prop replaces.
	const rest: OverOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (listboxElement) syncOver(rest, listboxElement, restProps, OWN_PROPS);
			return undefined;
		}
	};
	$effect(() => {
		element = listboxElement;
		void rest.sync;
	});

	// The setter of `bind:this`: an element that goes away takes what was applied with it.
	function bindList(node: HTMLElement | null) {
		listboxElement = node as HTMLElement;
		if (node) holdHover();
		else stopRest(rest);
	}

	function parseSelection(val: Iterable<string | number> | undefined): Set<string | number> {
		if (val === undefined) return new Set();
		return new Set(val);
	}

	// In controlled mode the parent owns the selection: `select` only emits `onChange`
	// and the sync effect below applies whatever the parent passes down. Controlled-ness
	// is NOT inferred from `value` being defined: `bind:value={keys}` and `value={keys}`
	// are indistinguishable at runtime, so inferring it silently broke every `bind:value`.
	// It is opt-in via `controlledValue` instead.
	const isControlled = untrack(() => controlledValue);

	// The menu that the list is in, if any. A pick closes it as a menu item does.
	const selectionHost = getSelectionHost();

	const ctx = createListBoxContext({
		get selectionMode() {
			return selectionMode;
		},
		get selectionBehavior() {
			return selectionBehavior;
		},
		get disabledKeys() {
			return disabledKeys;
		},
		get loop() {
			return loop;
		},
		get typeahead() {
			// On by default, as the APG recommends; a virtual-focus host types into its own input.
			return typeahead ?? !disableFocusHandling;
		},
		// Use function to capture initial value only (not reactive)
		initialSelection: (() => parseSelection(keptValue.value ?? defaultValue))(),
		isControlled,
		onSelectionChange: (newSelection) => {
			if (!isControlled) {
				// Uncontrolled mode: keep `bind:value` in sync with the selection.
				keptValue.value = Array.from(newSelection);
			}
			onChange?.(newSelection);
			// Only a pick of the user comes here: a new `value` from the parent does not.
			if (
				selectionHost &&
				(closeOnSelect ?? (selectionMode === 'single' && selectionHost.closeOnSelect))
			) {
				selectionHost.close();
			}
		}
	});

	// Expose context via bindable prop
	context = ctx;

	const { action: keyboardAction } = ctx.keyboardNav;

	$effect(() => {
		if (keptValue.value !== undefined) {
			const newSelection = parseSelection(keptValue.value);
			ctx.setSelection(newSelection);
		}
	});

	$effect(() => {
		const keys = disabledKeys ? Array.from(disabledKeys) : [];
		// `ctx.disabledKeys` is a reactive set; mutate inside `untrack` so this
		// effect only re-runs when the `disabledKeys` prop changes.
		untrack(() => {
			ctx.disabledKeys.clear();
			for (const id of keys) {
				ctx.disabledKeys.add(id);
			}
		});
	});

	// The count for the empty state. Subscribed during setup, not in an effect: the items
	// register while they set up, before the empty block reads the count, so the block is right
	// the first time. A write from a mount effect made Svelte re-run that block once per list.
	// No unsubscribe: the context is this component's own and goes away with it.
	let itemCount = $state(0);
	untrack(() =>
		ctx.subscribeToItemCount((count) => {
			itemCount = count;
		})
	);

	const itemsArray = $derived(items ? Array.from(items) : []);
	const hasDynamicItems = $derived(items !== undefined);

	// --- Virtualization -----------------------------------------------------
	// Only the rows near the viewport are rendered; the rest is two numbers — a spacer that
	// holds the scrollbar at the height of the full list, and an offset that puts the
	// rendered block where those rows would have been.
	const isVirtual = $derived(Boolean(virtualizer) && hasDynamicItems);

	let scrollTop = $state(0);
	let viewportHeight = $state(0);
	/**
	 * The distance from one row's top edge to the next one's, measured off two rendered rows.
	 *
	 * Measured rather than declared because the row's height comes from the consumer's own
	 * styles — and measured as a *distance*, not as height + `row-gap`, because that sum was
	 * wrong by about a pixel and the error is cumulative: the offset of row N is N times it,
	 * so a thousand rows down the window was placed a thousand pixels away from where the
	 * scrollbar said it was and the list rendered blank.
	 */
	let measuredPitch = $state(0);
	/** The row's own height, for deciding when a row is fully inside the viewport. */
	let measuredRowHeight = $state(0);
	/**
	 * The listbox's own `row-gap`, applied to the rendered window so the rows keep the
	 * spacing the consumer styled them with.
	 *
	 * Read from the style rather than derived from the pitch on purpose: deriving it would
	 * close a circle — the gap would come from a distance the gap itself produces — and the
	 * list would settle on whatever it measured first, gap and all.
	 */
	let measuredGap = $state(0);
	/** The scroller's own top padding, which sits between `scrollTop` and the first row. */
	let measuredPadding = $state(0);

	const rowHeight = $derived(virtualizer?.rowHeight ?? measuredRowHeight);
	const pitch = $derived(
		virtualizer?.rowHeight !== undefined ? virtualizer.rowHeight + measuredGap : measuredPitch
	);
	// What the maths needs is the distance between rows; expressing it as height + gap keeps
	// `computeListWindow`'s signature honest about what a row occupies.
	const gap = $derived(Math.max(0, pitch - rowHeight));
	/**
	 * Rows rendered on the very first pass, before anything has been measured.
	 *
	 * Without it the list would deadlock: the window needs a row height, the height comes
	 * from measuring rendered rows, and nothing is rendered until there's a window. A
	 * viewport's worth is enough to measure and to fill the first paint.
	 */
	const BOOTSTRAP_ROWS = 20;

	/**
	 * The viewport to size the window against, never taller than the screen.
	 *
	 * `clientHeight` is the height of the scroller, which is only meaningful once something
	 * constrains it. A popover applies its max height *after* it opens, so on the first pass
	 * the list is as tall as its own content — and a "viewport" of 28.000px asks for a
	 * window of every row there is. That is how opening a 1122-row list mounted 1122 rows
	 * (~7s) before shrinking back to 19: virtualized in the end, but only after paying for
	 * the whole list.
	 *
	 * A list can legitimately be as tall as the screen, never taller, so the screen is the
	 * cap. The ResizeObserver corrects the number the moment the real constraint lands.
	 */
	const effectiveViewportHeight = $derived(
		typeof window === 'undefined' ? viewportHeight : Math.min(viewportHeight, window.innerHeight)
	);

	const listWindow = $derived(
		// `measuredPitch` also with a declared `rowHeight`: the gap still comes from a measurement.
		isVirtual && measuredPitch > 0 && rowHeight > 0
			? computeListWindow({
					count: itemsArray.length,
					itemHeight: rowHeight,
					gap,
					viewportHeight: effectiveViewportHeight,
					scrollTop,
					overscan: virtualizer?.overscan ?? 8,
					padding: measuredPadding
				})
			: undefined
	);
	/**
	 * The styles of the spacer and of the window. Before the first measurement (the server HTML)
	 * only CSS can know the height of a row: rows of `1fr` are all as tall as the tallest one, also
	 * the empty ones, thus the list already fills its box and hydration moves nothing. 1000 rows are
	 * more than any box shows, and the browsers limit the rows of a grid.
	 */
	const spacerStyle = $derived(
		listWindow ? `height: ${listWindow.contentHeight}px` : 'gap: inherit'
	);
	const windowStyle = $derived(
		listWindow
			? `position: absolute; top: ${listWindow.offset}px; left: 0; right: 0; display: flex; flex-direction: column; gap: ${measuredGap}px`
			: `display: grid; grid-template: repeat(${Math.min(itemsArray.length, 1000)}, 1fr) / minmax(0, 1fr); gap: inherit`
	);
	const visibleItems = $derived.by(() => {
		if (listWindow) {
			return itemsArray.slice(listWindow.from, listWindow.to + 1);
		}

		return isVirtual ? itemsArray.slice(0, BOOTSTRAP_ROWS) : itemsArray;
	});

	/** Below this a re-measurement is noise, not a correction worth re-rendering for. */
	const MEASUREMENT_EPSILON = 0.5;

	/**
	 * Reads the row geometry off what is actually on screen.
	 *
	 * Only ever *writes* the measurements — reading them here would close a loop with the
	 * window that renders the rows it measures (an effect that reads and writes the same
	 * state re-runs until Svelte gives up).
	 */
	function measureRows() {
		if (!listboxElement || !isVirtual) return;

		const rows = listboxElement.querySelectorAll<HTMLElement>('[data-listbox-window] > *');
		const first = rows[0]?.getBoundingClientRect();
		if (!first || first.height <= 0) return;

		// Two rows give the pitch exactly, gap included. With only one, fall back to its
		// height plus the declared gap — the same guess as before, but now it is the
		// exception rather than the rule.
		const second = rows[1]?.getBoundingClientRect();
		const style = getComputedStyle(listboxElement);
		const declaredGap = Number.parseFloat(style.rowGap);
		const declaredPadding = Number.parseFloat(style.paddingTop);
		const nextPitch = second
			? second.top - first.top
			: first.height + (Number.isFinite(declaredGap) ? declaredGap : 0);

		const nextGap = Number.isFinite(declaredGap) ? declaredGap : 0;
		const nextPadding = Number.isFinite(declaredPadding) ? declaredPadding : 0;

		untrack(() => {
			if (Math.abs(first.height - measuredRowHeight) > MEASUREMENT_EPSILON) {
				measuredRowHeight = first.height;
			}
			if (nextPitch > 0 && Math.abs(nextPitch - measuredPitch) > MEASUREMENT_EPSILON) {
				measuredPitch = nextPitch;
			}
			if (Math.abs(nextGap - measuredGap) > MEASUREMENT_EPSILON) {
				measuredGap = nextGap;
			}
			if (Math.abs(nextPadding - measuredPadding) > MEASUREMENT_EPSILON) {
				measuredPadding = nextPadding;
			}
		});
	}

	/**
	 * Tells assistive technology how big the list really is.
	 *
	 * A virtualized listbox holds a handful of options, so the position and count a browser
	 * computes from the DOM describe the window rather than the collection — a screen reader
	 * announces "1 of 8" for a list of two thousand. ARIA has `aria-setsize` /
	 * `aria-posinset` for exactly this case, and only the list knows the real numbers.
	 *
	 * Written onto the rendered rows rather than passed down because the rows come from the
	 * consumer's snippet; it is the same set of nodes the measurement above already reads,
	 * and it re-runs whenever the window moves or the collection changes.
	 */
	function labelPositions() {
		if (!listboxElement || !isVirtual) return;
		const rows = listboxElement.querySelectorAll<HTMLElement>('[data-listbox-window] > *');
		const setSize = String(itemsArray.length);
		const from = listWindow?.from ?? 0;
		rows.forEach((row, offset) => {
			row.setAttribute('aria-setsize', setSize);
			row.setAttribute('aria-posinset', String(from + offset + 1));
		});
	}

	$effect(() => {
		if (!isVirtual || !listboxElement) return;

		// Re-measure whenever the rendered set changes — a list that was filtered, a window
		// that moved — so a first measurement taken mid-animation gets corrected instead of
		// misplacing every row after it. Reads nothing it writes.
		void itemsArray.length;
		void listWindow?.from;

		const element = listboxElement;

		measureRows();
		labelPositions();

		const observer = new ResizeObserver(() => {
			untrack(() => {
				if (element.clientHeight !== viewportHeight) {
					viewportHeight = element.clientHeight;
				}
			});
			measureRows();
			labelPositions();
		});

		observer.observe(element);
		viewportHeight = element.clientHeight;
		// The user can scroll the server HTML before the list hydrates.
		scrollTop = element.scrollTop;

		return () => observer.disconnect();
	});

	// The user's own hand on the list ends a settle: from then on the scroll is theirs.
	$effect(() => {
		const element = listboxElement;
		if (!element || !isVirtual) return;
		const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
		for (const type of events) element.addEventListener(type, cancelSettle, { passive: true });
		return () => {
			for (const type of events) element.removeEventListener(type, cancelSettle);
		};
	});

	function handleScroll() {
		if (isVirtual && listboxElement) {
			scrollTop = listboxElement.scrollTop;
		}
	}

	/**
	 * Brings a row into view by index, mounting it if the window didn't reach it.
	 *
	 * This is what makes keyboard navigation work over rows that aren't rendered: the caller
	 * moves its focus by index over the whole list and asks for the row, and by the time the
	 * promise resolves the element exists and can be pointed at with `aria-activedescendant`.
	 */
	/** Bumped by every scroll that is not a settle, and by the user's own input. */
	let settleToken = 0;

	function cancelSettle() {
		settleToken += 1;
	}

	/**
	 * Holds a row in view for a few frames after a scroll that landed: see
	 * {@link ScrollIndexOptions.settle}. It only scrolls again when the row left the viewport,
	 * thus it never fights a list that stayed where it was put.
	 */
	async function settleIndexInView(index: number, align: 'nearest' | 'center' | undefined) {
		const token = ++settleToken;
		for (let frame = 0; frame < 20; frame += 1) {
			await new Promise((resolve) => requestAnimationFrame(resolve));
			if (token !== settleToken || !listboxElement || !isVirtual) return;
			if (index >= itemsArray.length || rowHeight <= 0 || effectiveViewportHeight <= 0) continue;
			const actual = listboxElement.scrollTop;
			const away = scrollTopForIndex({
				index,
				count: itemsArray.length,
				itemHeight: rowHeight,
				gap,
				viewportHeight: effectiveViewportHeight,
				scrollTop: actual,
				padding: measuredPadding,
				align: 'nearest'
			});
			if (away !== null) {
				await scrollTo(index, align);
				if (token !== settleToken) return;
			}
		}
	}

	async function scrollIndexIntoView(
		index: number,
		options?: ScrollIndexOptions
	): Promise<boolean> {
		cancelSettle();
		const landed = await scrollTo(index, options?.align);
		if (landed && options?.settle) void settleIndexInView(index, options.align);
		return landed;
	}

	async function scrollTo(
		index: number,
		align: 'nearest' | 'center' | undefined
	): Promise<boolean> {
		// Nothing to compute before the first measurement: a zero row height or an unmeasured
		// viewport would send the list to an offset with no rows in it, which is what a blank
		// list is.
		if (!isVirtual || !listboxElement || rowHeight <= 0 || effectiveViewportHeight <= 0) {
			return false;
		}
		// An index past the end is a list that has not caught up with its items yet (a
		// combobox that reopens swaps its filtered rows for all of them). It is not "already
		// in view", which is what the `null` below would have made of it.
		if (index < 0 || index >= itemsArray.length) {
			return false;
		}

		const next = scrollTopForIndex({
			index,
			count: itemsArray.length,
			itemHeight: rowHeight,
			gap,
			viewportHeight: effectiveViewportHeight,
			scrollTop,
			padding: measuredPadding,
			align
		});

		if (next === null) {
			// Already where it should be.
			await tick();
			return true;
		}

		listboxElement.scrollTop = next;
		// Read it back instead of trusting the assignment: the browser clamps to the real
		// scroll range, and a state that disagrees with the element renders a window the
		// viewport isn't looking at.
		scrollTop = listboxElement.scrollTop;

		// The window is derived from `scrollTop`, so the row exists only after the update.
		await tick();

		// Whether it actually landed. A scroll asked for before the list has its final
		// height gets clamped to a range that doesn't exist yet, and the caller needs to
		// know so it can ask again rather than assume the row is where it wanted it.
		return Math.abs(scrollTop - next) < 1;
	}

	// Published on the context so a composite widget (a ComboBox, whose keyboard focus lives
	// on its input) can reach a row the window hasn't rendered yet.
	ctx.setScrollIndexIntoView(scrollIndexIntoView);
	ctx.setVirtualized(() => isVirtual);

	// Only for a virtualized list: an unvirtualized one has every row on the page, and DOM
	// order is the more truthful source there — it survives a keyed reorder that the items
	// array has not caught up with.
	$effect(() => {
		const read = getItemKey;
		if (!isVirtual || !read) return;
		ctx.setOrderedKeys(() => itemsArray.map(read));
		return () => ctx.setOrderedKeys(null);
	});

	function readItemText(item: T, key: string | number): string {
		if (getItemText) return getItemText(item);
		const record = item as Record<string, unknown>;
		for (const field of ['textValue', 'label', 'name']) {
			const text = record[field];
			if (typeof text === 'string') return text;
		}
		return ctx.items.get(key)?.textValue ?? String(key);
	}

	function findOption(key: string | number): HTMLElement | undefined {
		if (!listboxElement) return undefined;
		return Array.from(
			listboxElement.querySelectorAll<HTMLElement>('[role="option"][data-item-id]')
		).find((option) => option.dataset.itemId === String(key));
	}

	/** Index of every key, for a virtualized list. Derived lazily: only the keyboard reads it. */
	const indexByKey = $derived.by(() => {
		const read = getItemKey;
		if (!isVirtual || !read) return null;
		return new Map(itemsArray.map((item, index) => [read(item), index]));
	});

	/** Bumped by every call, so a slow scroll cannot focus a row after a newer key won. */
	let focusRequest = 0;

	/**
	 * Focuses a key of the whole collection: scrolls its row into the window, waits for it to
	 * mount, and then focuses it. It retries over a few frames, because the first scroll of a
	 * list that just opened can come before the list has measured its rows.
	 */
	async function focusKey(
		key: string | number,
		options?: { intent?: NavigationIntent } & ScrollIndexOptions
	): Promise<boolean> {
		const request = ++focusRequest;
		if (!indexByKey) {
			ctx.keyboardNav.focusById(key, options?.intent);
			return findOption(key) !== undefined;
		}
		const index = indexByKey?.get(key) ?? -1;
		if (index === -1) return false;

		for (let attempt = 0; attempt < 6; attempt += 1) {
			const landed = await scrollIndexIntoView(index, {
				align: options?.align,
				settle: options?.settle
			});
			if (request !== focusRequest) return false;
			if (findOption(key)) {
				ctx.keyboardNav.focusById(key, options?.intent);
				if (landed) return true;
			}
			await new Promise((resolve) => requestAnimationFrame(resolve));
			if (request !== focusRequest) return false;
		}
		return findOption(key) !== undefined;
	}

	ctx.setFocusKey(focusKey);

	// `Home`, `End` and the typeahead of a virtualized list search the array, not the window.
	// It needs the keys of the rows that are not mounted, thus only with `getItemKey`.
	$effect(() => {
		const read = getItemKey;
		if (!isVirtual || !read) return;
		ctx.setCollection({
			keys: () => itemsArray.map(read),
			isDisabled: (key) => ctx.isDisabled(key),
			getText: (key) => {
				const index = indexByKey?.get(key);
				return index === undefined ? String(key) : readItemText(itemsArray[index], key);
			},
			focusKey: (key, intent) => focusKey(key, { intent })
		});
		return () => ctx.setCollection(null);
	});

	let focusWithin = $state(false);

	function syncFocusWithin() {
		focusWithin =
			!!listboxElement &&
			!!document.activeElement &&
			listboxElement.contains(document.activeElement);
	}

	function handleFocusIn() {
		focusWithin = true;
	}

	function handleFocusOut() {
		queueMicrotask(syncFocusWithin);
	}

	function handleMouseDown(event: MouseEvent) {
		trackInteractionModality(event, event.target as HTMLElement | null);
		ctx.setFocusVisible(false);
		if (disableFocusHandling) {
			event.preventDefault();
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, event.target as HTMLElement | null);
		if (focusWithin) {
			ctx.setFocusVisible(true);
		}
	}

	/**
	 * Runs the listbox's own handler and then the consumer's.
	 *
	 * The rest props are spread last so a consumer can reach the element, but that also
	 * means an `onkeydown` of theirs would replace the one driving focus modality and
	 * keyboard navigation. Composing keeps both, with the consumer able to opt out of the
	 * rest by calling `stopImmediatePropagation`.
	 */
	function compose<E extends Event>(
		internal: (event: E) => void,
		external: ((event: E) => void) | null | undefined
	) {
		return (event: E) => {
			internal(event);
			external?.(event);
		};
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? listClient : listServer;
</script>

{#snippet listClient()}
	<div
		bind:this={() => listboxElement, bindList}
		role="listbox"
		{id}
		aria-multiselectable={selectionMode === 'multiple'}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledBy}
		class={className}
		tabindex={disableFocusHandling ? undefined : focusWithin ? -1 : 0}
		data-focus-within={rest.sync ?? (focusWithin || undefined)}
		use:keyboardAction
		onfocusin={compose(handleFocusIn, onFocusInExternal)}
		onfocusout={compose(handleFocusOut, onFocusOutExternal)}
		onmousedown={compose(handleMouseDown, onMouseDownExternal)}
		onkeydown={compose(handleKeyDown, onKeyDownExternal)}
		onscroll={compose(handleScroll, onScrollExternal)}
	>
		{@render content()}
	</div>
{/snippet}

{#snippet listServer()}
	<div
		role="listbox"
		{id}
		aria-multiselectable={selectionMode === 'multiple'}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledBy}
		class={className}
		tabindex={disableFocusHandling ? undefined : focusWithin ? -1 : 0}
		data-focus-within={focusWithin || undefined}
		{...restProps}
	>
		{@render content()}
	</div>
{/snippet}

<!-- The rows and the placeholder, in the element of the client or of the server. -->
{#snippet content()}
	{#if header}
		{@render header()}
	{/if}

	{#if items && children && isVirtual}
		<!-- The spacer carries the height of the whole list so the scrollbar matches it; the
			window is placed at the offset the first rendered row would have had. It repeats the
			listbox's own gap so rows sit exactly where the maths says they do. -->
		<!-- `flex: 0 0 auto` because the listbox is usually a flex column: without it the
			spacer is shrunk to the viewport height and there is nothing left to scroll. -->
		<div data-listbox-spacer style="position: relative; flex: 0 0 auto; {spacerStyle}">
			<div data-listbox-window style={windowStyle}>
				{#each visibleItems as item (item)}
					{@render (children as Snippet<[T]>)(item)}
				{/each}
			</div>
		</div>
	{:else if items && children}
		{#each itemsArray as item (item)}
			{@render (children as Snippet<[T]>)(item)}
		{/each}
	{:else if children}
		{@render (children as Snippet)()}
	{/if}

	<!-- Not a `$derived`: a server of Svelte before 5.52 computes it before the items register. -->
	{#if hasDynamicItems ? itemsArray.length === 0 : !children || itemCount === 0}
		{#if typeof emptyPlaceholder === 'string'}
			<div role="option" aria-selected="false" aria-disabled="true" data-empty-placeholder>
				{emptyPlaceholder}
			</div>
		{:else if emptyPlaceholder}
			{@render emptyPlaceholder()}
		{/if}
	{/if}
{/snippet}

{@render render()}
