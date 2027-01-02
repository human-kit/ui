<script
	lang="ts"
	generics="T extends Record<string, unknown> & { id: string | number } = Record<string, unknown> & { id: string | number }"
>
	import { browser } from '../../internal/environment.js';
	import { flushSync, tick, type Snippet } from 'svelte';
	import { getScrollers, readRowViewport, watchRowViewport } from '../../internal/row-viewport.js';
	import { setTableSectionContext, useTableContext } from '../root/context.svelte.js';
	import type { TableBodyProps } from '../types.js';

	let {
		items,
		virtualizer,
		isSectionItem,
		children,
		empty,
		class: className = '',
		...restProps
	}: TableBodyProps<T> = $props();
	setTableSectionContext({ section: 'body' });
	const table = useTableContext();
	let bodyElement = $state<HTMLTableSectionElement | undefined>(undefined);
	/** The top of the viewport, from the top of the rows. */
	let scrollTop = $state(0);
	let viewportHeight = $state(0);

	$effect(() => {
		table.markBodyRowsInitialized();
	});

	$effect(() => {
		table.setLogicalBodyRows(items?.map((item) => item.id));
	});

	$effect(() => {
		table.setSectionRowKeys(
			isSectionItem && items
				? items.filter((item) => isSectionItem(item)).map((item) => item.id)
				: undefined
		);
	});

	// Apart from the two effects above: a change of a cell gives new items with the same keys, and
	// to forget the keys first made the table work out all its rows again.
	$effect(() => () => {
		table.setLogicalBodyRows(undefined);
		table.setSectionRowKeys(undefined);
	});

	const itemList = $derived(items ?? []);
	const isItemsMode = $derived(items !== undefined);
	const virtualizerEnabled = $derived(Boolean(virtualizer && itemList.length > 0));
	const bodyColumnCount = $derived.by(() => {
		void table.layoutEpoch;
		return Math.max(table.getVisibleColumnCount(), 1);
	});
	const effectiveViewportHeight = $derived.by(() => {
		if (!virtualizer) return 0;
		if (viewportHeight > 0) return viewportHeight;
		return Math.min(itemList.length, 12) * virtualizer.rowHeight;
	});
	const visibleCount = $derived.by(() => {
		if (!virtualizer || !virtualizerEnabled || itemList.length === 0) return 0;
		return Math.max(1, Math.ceil(effectiveViewportHeight / virtualizer.rowHeight));
	});
	/**
	 * Rows rendered beyond each edge of the viewport.
	 *
	 * This is a buffer against how long a row takes to render: while the main
	 * thread is busy building rows, the compositor keeps scrolling the layer, and
	 * anything past the last rendered row shows as blank.
	 *
	 * Lowering it makes every frame measurably cheaper (18 -> 8 cut resize p50 by
	 * 41% and fast-scroll p50 by 30%) — but that is the buffer being spent, not
	 * the cost being fixed, and fast scrolling then shows the blank band the
	 * buffer existed to hide. Do NOT lower this to buy frame time; make row
	 * rendering cheaper instead.
	 */
	const overscan = $derived.by(() => {
		if (!virtualizer || !virtualizerEnabled) return 0;

		// Resizing rewrites a column width every drag frame, and each rewrite
		// relayouts the whole table — a cost proportional to how many rows are
		// mounted. The buffer exists to absorb *scrolling*, and the pointer cannot
		// scroll while dragging a resizer, so during a drag those extra rows are
		// laid out repeatedly for nothing. Measured against a control that keeps
		// the buffer (5000 rows x 8 resizable columns, prod, 4x CPU throttle):
		// resize p50 87.7ms -> 48.5ms, p95 109.5ms -> 70.3ms. The rows come back
		// as soon as the drag ends.
		if (table.resizingColumnId !== null) return 0;

		if (virtualizer.overscan !== undefined) return Math.max(0, virtualizer.overscan);
		return 18;
	});

	/**
	 * Top offset of each item (and, last, the total height) when section rows
	 * have a height of their own. `undefined` keeps the uniform path, where the
	 * offsets are plain multiples of `rowHeight`.
	 */
	const rowOffsets = $derived.by(() => {
		if (!virtualizer || !virtualizerEnabled || !isSectionItem) return undefined;
		const { rowHeight, sectionRowHeight } = virtualizer;
		if (sectionRowHeight === undefined || sectionRowHeight === rowHeight) return undefined;
		const sectionHeight =
			typeof sectionRowHeight === 'function' ? sectionRowHeight : () => sectionRowHeight;

		const offsets = new Float64Array(itemList.length + 1);
		for (let index = 0; index < itemList.length; index += 1) {
			const item = itemList[index];
			const height = isSectionItem(item) ? sectionHeight(item) : rowHeight;
			offsets[index + 1] = offsets[index] + height;
		}
		return offsets;
	});

	/** Index of the item whose box contains `offset` (the last one past the end). */
	function findItemIndexAt(offsets: Float64Array, offset: number) {
		let low = 0;
		let high = offsets.length - 2;
		while (low < high) {
			const middle = Math.ceil((low + high) / 2);
			if (offsets[middle] <= offset) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}
		return low;
	}

	// Plain (non-reactive) memo of the last window, used only to keep the derived
	// value's identity stable across recomputations that produce the same window.
	let lastVisibleRange: { from: number; to: number } | undefined;

	const visibleRange = $derived.by(() => {
		if (!virtualizer || !virtualizerEnabled || itemList.length === 0) {
			return { from: 0, to: Math.max(itemList.length - 1, 0) };
		}

		const rowHeight = virtualizer.rowHeight;
		const rowCount = itemList.length;
		const offsets = rowOffsets;
		const viewportTop = Math.max(0, scrollTop);
		const startIndex = offsets
			? findItemIndexAt(offsets, viewportTop)
			: Math.min(rowCount - 1, Math.floor(viewportTop / rowHeight));
		const endIndex = offsets
			? findItemIndexAt(offsets, viewportTop + effectiveViewportHeight)
			: Math.min(
					rowCount - 1,
					Math.max(startIndex, Math.ceil((viewportTop + effectiveViewportHeight) / rowHeight) - 1)
				);

		// Snap the window edges to a block boundary so scrolling *within* a block
		// leaves the rendered set identical.
		//
		// Inserting or removing a <tr> forces the browser to lay out the whole
		// table, and that relayout — not the new rows themselves — is the dominant
		// cost of scrolling: ~1.16ms per mounted row, ~62% of a frame that changes
		// the window. Re-slicing on every single row wastes the overscan buffer,
		// which exists precisely so the window need not track the scroll offset
		// exactly. Quantizing spends that buffer on skipping relayouts instead.
		//
		// Safe by construction: `from` only ever rounds *down* and `to` only ever
		// rounds *up*, so the retained margin never drops below `overscan` and this
		// cannot expose a blank band the unquantized window would have covered.
		//
		// Block size swept against a `block = 1` control (which reproduces the
		// unquantized behaviour) within one build, 5000 rows x 8 resizable columns,
		// prod, 4x CPU throttle:
		//
		//   block | scroll-fast p50 | scroll-smooth p95 | scroll-wheel p95
		//       1 |        125.0 ms |          128.5 ms |         324.7 ms
		//       5 |         26.5 ms |           61.8 ms |         280.5 ms
		//       9 |         22.8 ms |           46.3 ms |         348.3 ms
		//
		// Bigger blocks skip more relayouts but mount more rows, making each
		// structural change costlier. A wheel flick crosses a block almost every
		// notch, so it pays that cost without collecting the benefit — at
		// overscan/2 its p95 regresses. overscan/4 improves all three.
		const block = Math.max(1, Math.round(overscan / 4));
		const rawFrom = Math.max(0, startIndex - overscan);
		const rawTo = Math.min(rowCount - 1, endIndex + overscan);
		const from = Math.max(0, Math.floor(rawFrom / block) * block);
		// With `recycle` the window keeps one length and moves by whole blocks. Its two edges then move
		// in the same step, so the rows that leave one edge are the rows that enter the other. With
		// edges that snap apart, the window grew at one edge and shrank at the other at different
		// steps, and each growth built a row that the next shrink destroyed.
		const length = visibleCount + 2 * overscan + block + 2;
		const to =
			virtualizer.recycle === true
				? Math.min(rowCount - 1, from + length - 1)
				: Math.max(from, Math.min(rowCount - 1, Math.ceil((rawTo + 1) / block) * block - 1));

		// Return the *same object* when nothing about the window changed. Scrolling
		// within a block recomputes this on every scroll event, and a fresh object
		// would invalidate `renderedItems`, allocate a new slice and make the keyed
		// each re-diff every mounted row — all to arrive at the identical DOM.
		// Preserving identity makes those frames genuinely free.
		if (
			lastVisibleRange !== undefined &&
			lastVisibleRange.from === from &&
			lastVisibleRange.to === to
		) {
			return lastVisibleRange;
		}

		lastVisibleRange = { from, to };
		return lastVisibleRange;
	});
	// The row with the focus, when it is out of the window: it stays in the page. Without it, a wheel
	// scroll took away the focus, or a field that the user edits in a cell. `-1`: there is no such row.
	const keptIndex = $derived.by(() => {
		const id = table.focusedBodyRowId;
		if (!virtualizerEnabled || id === undefined) return -1;
		let index = table.getLogicalBodyRowIndex(id);
		// The table gets new items a moment after the body.
		if (itemList[index]?.id !== id) index = itemList.findIndex((item) => item.id === id);
		return index < visibleRange.from || index > visibleRange.to ? index : -1;
	});
	// The space between the window and the row above. An item of the list, so that the row stays in
	// the same `each` when the window leaves it and comes back.
	const gap = { id: Symbol('gap') } as unknown as T;
	const renderedItems = $derived.by(() => {
		if (!virtualizerEnabled) return itemList;
		const rendered = itemList.slice(visibleRange.from, visibleRange.to + 1);
		if (keptIndex >= 0) {
			const kept = itemList[keptIndex];
			if (keptIndex < visibleRange.from) rendered.unshift(kept, gap);
			else rendered.push(gap, kept);
		}
		return rendered;
	});
	/** The heights of the rows that are not in the page: above, below and in the gap. */
	const spacers = $derived.by(() => {
		if (!virtualizer || !virtualizerEnabled) return { top: 0, gap: 0, bottom: 0 };
		const { from, to } = visibleRange;
		const topOf = (index: number) =>
			rowOffsets ? rowOffsets[index] : index * virtualizer.rowHeight;
		const isAbove = keptIndex >= 0 && keptIndex < from;
		const isBelow = keptIndex > to;
		return {
			top: topOf(isAbove ? keptIndex : from),
			gap: isAbove
				? topOf(from) - topOf(keptIndex + 1)
				: isBelow
					? topOf(keptIndex) - topOf(to + 1)
					: 0,
			bottom: topOf(itemList.length) - topOf((isBelow ? keptIndex : to) + 1)
		};
	});

	// With `virtualizer.recycle`, each rendered item is drawn by a numbered row slot. An item that
	// is already drawn keeps its slot. An item that enters takes the slot of an item that left, so
	// the keyed `each` updates that row to the new item and does not destroy one row and build
	// another. This is plain bookkeeping and not state: it answers only for the items it gets, and
	// it gives the same answer when asked twice for the same items.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not state, see above
	const slotOf = new Map<string | number, number>();
	const freeSlots: number[] = [];
	let slotCount = 0;
	const slotKeys = $derived.by(() => {
		if (!virtualizerEnabled || virtualizer?.recycle !== true) return undefined;
		const present = new Set(renderedItems.map((item) => item.id));
		for (const [id, slot] of slotOf) {
			if (present.has(id)) continue;
			slotOf.delete(id);
			freeSlots.push(slot);
		}
		return renderedItems.map((item) => {
			let slot = slotOf.get(item.id);
			if (slot === undefined) {
				slot = freeSlots.pop() ?? slotCount++;
				slotOf.set(item.id, slot);
			}
			return slot;
		});
	});

	const isEmpty = $derived.by(() => {
		// On the server, the rows register after this element: only the items tell.
		if (!browser) return items?.length === 0;
		void table.layoutEpoch;
		return table.getLogicalBodyRowCount() === 0;
	});

	let scrollers: HTMLElement[] = [];

	function setMetrics() {
		const view = readRowViewport(bodyElement!, scrollers);
		viewportHeight = view.height;
		scrollTop = view.top;
		return view;
	}

	$effect(() => {
		if (!bodyElement || !virtualizerEnabled) return;

		scrollers = getScrollers(bodyElement);

		// Scrolls and resizes flush at once so the window of rows moves in the same frame.
		// Not `flushSync(setMetrics)`: before Svelte 5.33.19, a `flushSync` whose function changes
		// nothing stops all later updates of the page. A horizontal scroll changes nothing here.
		const updateMetrics = () => {
			setMetrics();
			flushSync();
		};

		// The first measure is a plain write: `flushSync` is forbidden inside an effect, and
		// outside async mode it doesn't throw — it flushes the batch this effect runs in, and
		// the effects after it in the same pass run without one (`schedule` of null).
		setMetrics();

		return watchRowViewport(scrollers, updateMetrics);
	});
	/** The height of a header that stays on top of the scroller while the rows pass under it. */
	function stickyHeaderHeight(container: HTMLElement) {
		const head = bodyElement?.closest('table')?.tHead;
		if (!head || !container.contains(head)) return 0;
		const cell = head.querySelector('th, td');
		const sticky = [head, cell].some(
			(element) => element && getComputedStyle(element).position === 'sticky'
		);
		return sticky ? head.getBoundingClientRect().height : 0;
	}

	/**
	 * Scrolls a row into the viewport by its key, and waits for the window to mount it. The
	 * table calls it for a key that moves past the rows in the DOM: `End`, `PageDown`.
	 */
	async function scrollToRow(id: string | number) {
		if (!virtualizer || !virtualizerEnabled || !bodyElement) return;
		const index = itemList.findIndex((item) => item.id === id);
		if (index < 0) return;

		const offsets = rowOffsets;
		const rowTop = offsets ? offsets[index] : index * virtualizer.rowHeight;
		const rowBottom = offsets ? offsets[index + 1] : rowTop + virtualizer.rowHeight;
		const view = readRowViewport(bodyElement, scrollers);
		const header = stickyHeaderHeight(view.scroller);

		let distance = 0;
		if (rowTop < view.top + header) distance = rowTop - header - view.top;
		else if (rowBottom > view.top + view.height) distance = rowBottom - view.height - view.top;
		// At once, also with a smooth `scroll-behavior`: the row must be there to take the focus.
		if (distance) view.scroller.scrollBy({ top: distance, behavior: 'instant' });

		// The scroll event comes a frame later; the window is moved now, so the row is there
		// when the table looks for it.
		setMetrics();
		await tick();
	}

	function getPageSize() {
		if (!bodyElement) return 10;
		const view = readRowViewport(bodyElement, getScrollers(bodyElement));
		const height = view.height - stickyHeaderHeight(view.scroller);
		const rowHeight =
			virtualizer?.rowHeight ??
			bodyElement.querySelector<HTMLElement>('tr:not([data-virtual-spacer])')?.offsetHeight ??
			0;
		if (rowHeight <= 0) return 10;
		// One row less than a screenful, so the row the focus left stays in sight.
		return Math.max(1, Math.floor(height / rowHeight) - 1);
	}

	$effect(() => {
		if (bodyElement) return table.observeRowChildren(bodyElement, table.notifyBodyRowsMoved);
	});

	$effect(() => {
		table.setBodyScroller({ scrollToRow, getPageSize });
		return () => table.setBodyScroller(null);
	});
</script>

{#snippet spacer(place: string, height: number)}
	<tr aria-hidden="true" data-virtual-spacer={place}>
		<td colspan={bodyColumnCount} style="padding:0;border:0;height:0;">
			<div aria-hidden="true" style={`height:${height}px;`}></div>
		</td>
	</tr>
{/snippet}

{#snippet gapRow()}
	{@render spacer('gap', spacers.gap)}
{/snippet}

<tbody
	bind:this={bodyElement}
	class={className}
	data-table-body
	data-empty={isEmpty || undefined}
	{...restProps}
>
	{#if isItemsMode}
		{#if spacers.top > 0}
			{@render spacer('top', spacers.top)}
		{/if}

		{#each renderedItems as item, index (slotKeys ? slotKeys[index] : item.id)}
			{@render (item === gap ? gapRow : (children as Snippet<[T]> | undefined))?.(item)}
		{/each}

		{#if spacers.bottom > 0}
			{@render spacer('bottom', spacers.bottom)}
		{/if}

		{#if empty && isEmpty}
			{@render (empty as Snippet)()}
		{/if}
	{:else if children}
		{@render (children as Snippet)()}
	{/if}
</tbody>
