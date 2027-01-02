<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import {
		setTableCellContext,
		useTableContext,
		useTableRowContext,
		type TableSelectionKey
	} from '../root/context.svelte.js';
	import type { TableCellProps } from '../types.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { handleTableBodyKeydown } from '../utils/handle-body-keydown.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	let { children, class: className = '', columnIndex, ...restProps }: TableCellProps = $props();

	const table = useTableContext();
	const row = useTableRowContext();
	const key = table.createInstanceToken('cell');

	let element = $state<HTMLElement | undefined>(undefined);
	let focusDelegate = $state<(() => HTMLElement | undefined) | undefined>(undefined);
	// Not tracked: a `bind:this` that changes the index changes the tag of the cell with it, and for
	// each such write Svelte goes through all the writes of the mount again.
	row.registerCellToken(key, () => untrack(() => element));
	// `columnIndex` is for a row that does not draw every cell, for example one that uses a
	// `colspan` filler for the columns far from the screen. Counting the cells of such a row gives
	// the wrong columns. It also skips the scan of the row that each cell would do.
	const cellIndex = $derived.by(() => {
		if (columnIndex !== undefined) return columnIndex;
		void row.cellOrderEpoch;
		return row.getCellIndex(key);
	});
	// Only `'grid'` navigation makes a body cell a focus target. In the other
	// modes it skips the focus registry and the focus-derived state below, which
	// a virtualizer would otherwise pay per cell on every scroll block.
	const isFocusTarget = $derived(row.section === 'body' && table.keyboardNavigation === 'grid');

	function syncCellRegistration() {
		if (row.section !== 'body') return;
		table.registerCell({
			key,
			rowToken: row.rowToken,
			section: 'body',
			columnIndex: cellIndex,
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

	setTableCellContext({
		cellKey: key,
		registerFocusDelegate,
		unregisterFocusDelegate
	});

	$effect(() => {
		if (!isFocusTarget) return;
		syncCellRegistration();
	});

	onDestroy(() => {
		row.unregisterCellToken(key);
		// Mirrors `isFocusTarget` without reading it: a derived is not safe to
		// read while the component tears down.
		if (row.section === 'body' && table.keyboardNavigation === 'grid') {
			table.unregisterCell(key);
		}
	});

	// Layout-cache-mediated read: depends on the layout epoch only. It must
	// NOT gain a focus dependency (focus moves would needlessly rebuild the
	// column layout for every cell).
	const column = $derived.by(() => {
		void table.layoutEpoch;
		return cellIndex >= 0 ? table.getColumnLayoutAt(cellIndex) : undefined;
	});
	const resolvedColumn = $derived(column?.column);
	const isColumnHidden = $derived(column?.isHidden ?? false);
	const visibleColumnIndex = $derived(column?.visibleColumnIndex ?? -1);
	const pinState = $derived.by(() => {
		void table.layoutEpoch;
		const columnId = resolvedColumn?.id;
		// A pinned cell follows the column widths, as its offset is made of them. A cell that is not
		// pinned has no offset, so a column drag does not have to ask it again at every move.
		if (!columnId || table.getColumnPin(columnId) === undefined) return null;
		void table.widthEpoch;
		return table.getColumnPinState(columnId);
	});
	const tagName = $derived(row.section === 'body' && resolvedColumn?.isRowHeader ? 'th' : 'td');
	const role = $derived.by(() => {
		if (isColumnHidden) return undefined;
		if (row.section !== 'body') return undefined;
		return resolvedColumn?.isRowHeader ? 'rowheader' : 'gridcell';
	});
	// Focus/selection/disabled state is fine-grained `$state` in the context —
	// the reads below track it directly, no version counters needed.
	const isFocused = $derived(
		isFocusTarget && row.rowState.holdsTabStop !== false && table.isCellFocused(key)
	);
	const isFocusVisible = $derived(isFocusTarget ? isFocused && table.focusVisible : false);
	const isRowSelected = $derived(row.section === 'body' ? row.rowState.isSelected : false);
	const isRowDisabled = $derived(
		row.section === 'body'
			? table.isRowDisabled(row.rowId as TableSelectionKey | undefined, row.isDisabled)
			: row.isDisabled
	);
	const isRowSelectionDisabled = $derived(
		row.section === 'body' ? row.rowState.isSelectionDisabled : row.isDisabled
	);
	const isRowActionable = $derived(row.section === 'body' ? row.rowState.isActionable : false);
	const selectionUnavailableDescriptionId = $derived.by(() =>
		row.section === 'body' &&
		table.selectionMode !== 'none' &&
		!isRowDisabled &&
		isRowSelectionDisabled
			? table.selectionUnavailableDescriptionId
			: undefined
	);
	const isCellFocusable = $derived(row.section !== 'body' || !isRowDisabled);
	const cellTabIndex = $derived.by(() => {
		if (!isFocusTarget) return undefined;
		if (isColumnHidden) return undefined;
		if (!isCellFocusable) return undefined;
		if (focusDelegate) return undefined;
		return row.rowState.holdsTabStop !== false && table.isCellTabStop(key) ? 0 : -1;
	});

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		if (row.section !== 'body' || isRowDisabled) return;
		table.setFocusedCell(key);
		table.setFocusVisible(shouldShowFocusVisible(element ?? null));
	}

	// A pointer press moves focus to whatever the current mode can focus, so the
	// keyboard carries on from where the pointer left off.
	function focusPressTarget() {
		if (isFocusTarget) {
			table.focusCellByKey(key);
			return;
		}
		if (table.keyboardNavigation === 'row') {
			table.focusRowByToken(row.rowToken, 'start');
		}
	}

	function handleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.onclick, event)) return;
		if (row.section !== 'body') return;
		if (isRowDisabled) return;
		focusPressTarget();
		table.pressRow(
			row.rowId as TableSelectionKey | undefined,
			'pointer',
			{
				shiftKey: event.shiftKey,
				ctrlKey: event.ctrlKey,
				metaKey: event.metaKey,
				altKey: event.altKey
			},
			row.isDisabled
		);
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, element ?? null);
		table.setFocusVisible(false);
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (row.section !== 'body') return;
		handleTableBodyKeydown({
			event,
			table,
			focusTarget: element,
			isDisabled: isRowDisabled,
			onHome: () => table.moveToRowStart(),
			onEnd: () => table.moveToRowEnd(),
			onEnter: () =>
				table.pressRow(
					row.rowId as TableSelectionKey | undefined,
					'keyboard-enter',
					{
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					},
					row.isDisabled
				),
			onSpace: () =>
				table.pressRow(
					row.rowId as TableSelectionKey | undefined,
					'keyboard-space',
					{
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					},
					row.isDisabled
				)
		});
	}
</script>

<svelte:element
	this={tagName}
	bind:this={element}
	{role}
	class={className}
	tabindex={cellTabIndex}
	scope={row.section === 'body' && resolvedColumn?.isRowHeader ? 'row' : undefined}
	aria-colindex={role && !isColumnHidden && visibleColumnIndex >= 0
		? visibleColumnIndex + 1
		: undefined}
	aria-hidden={isColumnHidden ? true : undefined}
	aria-describedby={selectionUnavailableDescriptionId}
	aria-disabled={row.section === 'body' && isRowDisabled ? true : undefined}
	data-focused={isFocused ? 'true' : undefined}
	data-focus-visible={isFocusVisible ? 'true' : undefined}
	data-actionable={isRowActionable ? 'true' : undefined}
	data-row-selected={isRowSelected ? 'true' : undefined}
	data-selection-disabled={row.section === 'body' &&
	table.selectionMode !== 'none' &&
	!isRowDisabled &&
	isRowSelectionDisabled
		? 'true'
		: undefined}
	data-disabled={isRowDisabled || undefined}
	data-column-index={visibleColumnIndex >= 0 ? visibleColumnIndex : undefined}
	data-pinned={pinState?.side}
	data-pin-edge={pinState?.isEdge ? 'true' : undefined}
	style:box-sizing="border-box"
	style:position={pinState ? 'sticky' : undefined}
	style:inset-inline-start={pinState?.side === 'left' ? `${pinState.offset}px` : undefined}
	style:inset-inline-end={pinState?.side === 'right' ? `${pinState.offset}px` : undefined}
	style:z-index={pinState ? 1 : undefined}
	style:display={isColumnHidden ? 'none' : 'table-cell'}
	{...restProps}
	onfocus={isFocusTarget ? handleFocus : restProps.onfocus}
	onclick={row.section === 'body' ? handleClick : restProps.onclick}
	onmousedown={row.section === 'body' ? handleMouseDown : restProps.onmousedown}
	onkeydown={isFocusTarget ? handleKeyDown : restProps.onkeydown}
>
	{#if children}
		{@render children()}
	{/if}
</svelte:element>
