<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		setTableCellContext,
		useTableColumnContext,
		useTableContext,
		useTableRowContext
	} from '../root/context.svelte.js';
	import type { TableColumnHeaderCellProps } from '../types.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';

	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { getActiveElement, getFocusedDescendant } from '../../internal/element-focus.js';
	import { isRtl } from '../../internal/rtl.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	let { children, class: className = '', ...restProps }: TableColumnHeaderCellProps = $props();

	const table = useTableContext();
	const column = useTableColumnContext();
	const row = useTableRowContext();
	const key = table.createInstanceToken('header-cell');

	let element = $state<HTMLElement | undefined>(undefined);
	let focusDelegate = $state<(() => HTMLElement | undefined) | undefined>(undefined);
	let isElementFocused = $state(false);
	let isElementFocusVisible = $state(false);
	let isFocusWithin = $state(false);
	let isFocusVisibleWithin = $state(false);
	row.registerCellToken(key, () => element);
	function syncHeaderCellRegistration() {
		table.registerCell({
			key,
			rowToken: row.rowToken,
			section: 'header',
			columnToken: column.token,
			element,
			focusDelegate
		});
	}

	function registerFocusDelegate(getElement: () => HTMLElement | undefined) {
		focusDelegate = getElement;
	}

	function unregisterFocusDelegate() {
		focusDelegate = undefined;
	}

	function notifyResizerPresent() {
		// No-op. Header cells now always provide the positioning context that
		// column resizers need so the handle is available in SSR HTML too.
	}

	function notifyResizerRemoved() {
		// No-op. See notifyResizerPresent().
	}

	setTableCellContext({
		cellKey: key,
		registerFocusDelegate,
		unregisterFocusDelegate,
		notifyResizerPresent,
		notifyResizerRemoved
	});

	syncHeaderCellRegistration();

	$effect(() => {
		syncHeaderCellRegistration();
	});

	onDestroy(() => {
		row.unregisterCellToken(key);
		table.unregisterCell(key);
	});

	// Focus and sort state are fine-grained `$state` in the context; width and
	// layout reads stay epoch-mediated because they resolve through plain
	// caches (measured widths, ordered column tokens, trigger registries).
	const isFocused = $derived(table.isCellFocused(key) && isElementFocused);
	const isFocusVisible = $derived(isFocused && isElementFocusVisible);
	// Only the sorted column has `aria-sort`, as WAI-ARIA advises. The server knows the sort
	// but not which columns are sortable: a cell's attributes are written before its
	// `SortTrigger` registers. A `none` on the others came only with hydration.
	const sortDirection = $derived(table.getSortDirection(column.id));
	const isHidden = $derived(column.isHidden);
	const columnWidthStyle = $derived.by(() => {
		void table.widthEpoch;
		// An `fr` column also follows the widths that the other columns declare.
		void table.layoutEpoch;
		return table.getColumnWidthStyle(column.id);
	});
	// The server cannot set the table's fixed layout: its columns register after the `<table>`
	// tag is written. This mark lets a style rule in `Table.Root` do it, before hydration.
	const hasAuthoredWidth = $derived.by(() => {
		void table.widthEpoch;
		return !isHidden && table.hasAuthoredColumnWidthSpec(column.id);
	});
	// An `fr` column's width is a `calc()` of the table's width. The server's table has no
	// width of its own, so this mark lets a rule in `Table.Root` make it fill its box.
	const fillsTable = $derived(!isHidden && columnWidthStyle?.startsWith('calc(') === true);
	const columnMinWidth = $derived.by(() => {
		void table.widthEpoch;
		return table.getColumnMinWidth(column.id);
	});
	const columnMaxWidth = $derived.by(() => {
		void table.widthEpoch;
		return table.getColumnMaxWidth(column.id);
	});
	const visibleColumnIndex = $derived.by(() => {
		void table.layoutEpoch;
		return table.getVisibleColumnIndexByToken(column.token);
	});
	const isSortable = $derived.by(() => {
		void table.layoutEpoch;
		return table.isColumnSortable(column.id);
	});
	const headerTabIndex = $derived.by(() => {
		if (isHidden || focusDelegate) return undefined;
		// The focus does not move the tab stop of the header (focusing a non-default header must
		// not steal the grid's Tab stop) — see the sort-trigger tab-stop test. It moves when the
		// first column hides or comes back.
		return table.isDefaultTabStop(key) ? 0 : -1;
	});
	// A pinned header cell stays put while the rest scroll under it. Its z-index (3)
	// sits above the column resizers (z-index 2) so their handles slide underneath
	// instead of floating over the frozen column.
	const pinState = $derived.by(() => {
		void table.layoutEpoch;
		void table.widthEpoch;
		return table.getColumnPinState(column.id);
	});

	function focusResizerInHeader(target: HTMLElement | undefined) {
		const resizer = target?.querySelector<HTMLElement>('[data-table-column-resizer="true"]');
		if (!resizer) return false;
		resizer.focus();
		return getActiveElement(resizer) === resizer;
	}

	function getSiblingHeaderCell(direction: 'left' | 'right') {
		const headerRow = element?.closest('tr');
		if (!headerRow || !element) return null;

		const headerCells = Array.from(
			headerRow.querySelectorAll<HTMLElement>('th[role="columnheader"]:not([aria-hidden])')
		);
		const currentIndex = headerCells.indexOf(element);
		if (currentIndex < 0) return null;

		return headerCells[currentIndex + (direction === 'left' ? -1 : 1)] ?? null;
	}

	function moveFocusIntoResizeHandle(direction: 'left' | 'right') {
		if (direction === 'right') {
			return focusResizerInHeader(element);
		}

		return focusResizerInHeader(getSiblingHeaderCell('left') ?? undefined);
	}

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		isElementFocused = true;
		isElementFocusVisible = shouldShowFocusVisible(element ?? null);
		table.setFocusedCell(key);
		table.setFocusVisible(isElementFocusVisible);
	}

	function handleBlur(event: FocusEvent) {
		if (consumerPrevents(restProps.onblur, event)) return;
		isElementFocused = false;
		isElementFocusVisible = false;
	}

	function handleFocusIn(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusin, event)) return;
		if (event.target === element) {
			isFocusWithin = false;
			isFocusVisibleWithin = false;
			return;
		}
		// The arrow keys that the control does not use go on from this cell.
		table.setFocusedCell(key);
		isFocusWithin = true;
		isFocusVisibleWithin = shouldShowFocusVisible(event.target as HTMLElement | null);
	}

	function handleFocusOut(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		const nextFocused = event.relatedTarget;
		if (nextFocused instanceof Node && element?.contains(nextFocused)) return;
		isFocusWithin = false;
		isFocusVisibleWithin = false;
	}

	watchFocusVisible({
		isFocused: () => isElementFocused,
		element: () => element ?? null,
		set: (visible) => {
			isElementFocusVisible = visible;
			table.setFocusVisible(visible);
		}
	});

	watchFocusVisible({
		isFocused: () => isFocusWithin,
		element: () => getFocusedDescendant(element),
		set: (visible) => (isFocusVisibleWithin = visible)
	});

	function handleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.onclick, event)) return;
		// A drag-resize that just ended emits a residual click on the header;
		// consume the one-shot suppression flag BEFORE focusing the cell.
		if (table.consumeHeaderClickSuppression()) return;
		// A control of the consumer that took the focus with the press keeps it.
		if (getFocusedDescendant(element)?.contains(event.target as Node)) return;
		table.focusCellByKey(key);
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, element ?? null);
		isElementFocusVisible = false;
		isFocusVisibleWithin = false;
		table.setFocusVisible(false);
	}

	/** A key for a control of the consumer in the cell: a field, or a control that used the key. */
	function isForControl(event: KeyboardEvent) {
		const target = event.target as Element;
		if (target === element) return false;
		return (
			event.defaultPrevented ||
			target.matches(
				'input:not([type="checkbox"], [type="button"]), textarea, select, [contenteditable]'
			)
		);
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (isForControl(event)) return;
		trackInteractionModality(event, element ?? null);

		if ((event.ctrlKey || event.metaKey) && event.key === 'Home') {
			event.preventDefault();
			table.moveToGridStart();
			return;
		}

		if ((event.ctrlKey || event.metaKey) && event.key === 'End') {
			event.preventDefault();
			table.moveToGridEnd();
			return;
		}

		switch (event.key) {
			case 'ArrowUp':
				event.preventDefault();
				table.moveFocus('up');
				return;
			case 'ArrowDown':
				event.preventDefault();
				table.moveFocus('down');
				return;
			case 'ArrowLeft':
				event.preventDefault();
				// Resize handles live in logical column order; in RTL layouts the
				// physical arrows are inverted so the hop follows the visual
				// direction. `table.moveFocus` receives the physical direction and
				// applies the same inversion internally.
				if (moveFocusIntoResizeHandle(isRtl(element) ? 'right' : 'left')) return;
				table.moveFocus('left');
				return;
			case 'ArrowRight':
				event.preventDefault();
				if (moveFocusIntoResizeHandle(isRtl(element) ? 'left' : 'right')) return;
				table.moveFocus('right');
				return;
			case 'Home':
				event.preventDefault();
				table.moveToRowStart();
				return;
			case 'End':
				event.preventDefault();
				table.moveToRowEnd();
				return;
		}
	}
</script>

<th
	bind:this={element}
	role="columnheader"
	class={className}
	tabindex={headerTabIndex}
	aria-colindex={!isHidden && visibleColumnIndex >= 0 ? visibleColumnIndex + 1 : undefined}
	aria-hidden={isHidden ? true : undefined}
	aria-sort={sortDirection}
	data-focused={isFocused ? 'true' : undefined}
	data-focus-visible={isFocusVisible ? 'true' : undefined}
	data-focus-within={isFocusWithin ? 'true' : undefined}
	data-focus-visible-within={isFocusVisibleWithin ? 'true' : undefined}
	data-sortable={isSortable || undefined}
	data-sort-direction={sortDirection}
	data-column-index={visibleColumnIndex >= 0 ? visibleColumnIndex : undefined}
	data-pinned={pinState?.side}
	data-pin-edge={pinState?.isEdge ? 'true' : undefined}
	data-table-column-width={hasAuthoredWidth ? 'true' : undefined}
	data-table-column-fill={fillsTable ? 'true' : undefined}
	style:box-sizing="border-box"
	style:position={pinState ? 'sticky' : 'relative'}
	style:inset-inline-start={pinState?.side === 'left' ? `${pinState.offset}px` : undefined}
	style:inset-inline-end={pinState?.side === 'right' ? `${pinState.offset}px` : undefined}
	style:z-index={pinState ? 3 : undefined}
	style:overflow="visible"
	style:width={columnWidthStyle}
	style:min-width={columnMinWidth !== undefined ? `${columnMinWidth}px` : undefined}
	style:max-width={columnMaxWidth !== undefined ? `${columnMaxWidth}px` : undefined}
	style:display={isHidden ? 'none' : 'table-cell'}
	{...restProps}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onfocus={handleFocus}
	onblur={handleBlur}
	onclick={handleClick}
	onmousedown={handleMouseDown}
	onkeydown={handleKeyDown}
>
	{#if children}
		{@render children()}
	{/if}
</th>
