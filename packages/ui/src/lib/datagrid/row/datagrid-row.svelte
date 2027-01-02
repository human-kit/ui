<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		setDataGridRowContext,
		useDataGridContext,
		useDataGridSectionContext
	} from '../root/context.svelte.js';
	import type { DataGridRowProps } from '../types.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { handleDataGridBodyKeydown } from '../utils/handle-body-keydown.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	let {
		id,
		disabled = false,
		textValue,
		children,
		class: className = '',
		...restProps
	}: DataGridRowProps = $props();

	const table = useDataGridContext();
	const section = useDataGridSectionContext();
	const rowToken = table.createInstanceToken('row');
	// Plain, not reactive: the epoch below is what announces a change. These used to be a
	// `SvelteSet` and a `SvelteMap` whose indexes were rewritten for every cell after the one that
	// left, so a virtualized row of fourteen columns leaving the viewport made ~100 reactive writes
	// — the whole cost of scrolling a wide table. A row has a handful of cells: `indexOf` over them
	// is cheaper than keeping an index map in step.
	const cellOrder: string[] = [];
	const cellElements: Record<string, () => HTMLElement | undefined> = {};
	// Counter-based on purpose: cell indexes are resolved against the live DOM
	// (`rowElement.children`), so order changes are event-like (registration /
	// MutationObserver) and cannot be tracked fine-grained.
	let cellOrderEpoch = $state(0);
	let holdsTabStop = $state(false);

	function setHoldsTabStop(holds: boolean) {
		holdsTabStop = holds;
	}

	const isBodyRow = section.section === 'body';
	const shouldSeedInitialRegistration = true;
	let bodyCellOrderSealed = !isBodyRow;

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		if (section.section !== 'body') return;
		if (isAriaDisabled) return;
		if (!table.isRowTabStop(rowToken)) return;
		table.setFocusedRow(rowToken, table.getRowFocusEdge(rowToken) ?? 'start');
		table.setFocusVisible(shouldShowFocusVisible(rowElement ?? null));
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, rowElement ?? null);
		table.setFocusVisible(false);
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (section.section !== 'body') return;
		if (table.keyboardNavigation === 'none') return;
		if (event.target !== rowElement) return;
		handleDataGridBodyKeydown({
			event,
			table,
			focusTarget: rowElement,
			isDisabled: isAriaDisabled,
			onHome: () => table.moveToBodyRowStart(),
			onEnd: () => table.moveToBodyRowEnd(),
			onEnter: () =>
				table.pressRow(
					id,
					'keyboard-enter',
					{
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					},
					disabled
				),
			onSpace: () =>
				table.pressRow(
					id,
					'keyboard-space',
					{
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					},
					disabled
				)
		});
	}
	let tracksDynamicBodyCellOrder = !isBodyRow;

	let rowElement = $state<HTMLDivElement | undefined>(undefined);

	function notifyCellOrderChange() {
		cellOrderEpoch += 1;
	}

	function promoteBodyCellOrderTracking() {
		if (!isBodyRow || tracksDynamicBodyCellOrder) return;
		tracksDynamicBodyCellOrder = true;
		notifyCellOrderChange();
	}

	function registerCellToken(token: string, getElement?: () => HTMLElement | undefined) {
		const alreadyOrdered = cellOrder.includes(token);
		if (!alreadyOrdered) {
			cellOrder.push(token);
		}
		if (getElement) {
			cellElements[token] = getElement;
		}

		if (isBodyRow && !tracksDynamicBodyCellOrder) {
			if (bodyCellOrderSealed && !alreadyOrdered) {
				promoteBodyCellOrderTracking();
			}
			return;
		}

		if (!alreadyOrdered) {
			notifyCellOrderChange();
		}
	}

	function unregisterCellToken(token: string) {
		delete cellElements[token];
		const index = cellOrder.indexOf(token);
		if (index < 0) return;
		cellOrder.splice(index, 1);
		// The order of the registration no longer tells the one of a cell that comes later.
		if (isBodyRow && bodyCellOrderSealed) tracksDynamicBodyCellOrder = true;
		// One time for all the cells that leave: a row that goes away with its cells told each cell that
		// was still there about each one that left, and a scroll of a wide table took the square of its
		// columns.
		scheduleCellOrderNotify();
	}

	function getCellIndex(token: string) {
		const element = cellElements[token]?.();
		if ((section.section !== 'body' || tracksDynamicBodyCellOrder) && rowElement && element) {
			const index = Array.from(rowElement.children).indexOf(element);
			if (index >= 0) return index;
		}
		return cellOrder.indexOf(token);
	}

	setDataGridRowContext({
		rowToken,
		section: section.section,
		get rowId() {
			return id;
		},
		get isDisabled() {
			return disabled;
		},
		get textValue() {
			return textValue;
		},
		rowState: {
			get isSelected() {
				return isSelected;
			},
			get isAriaDisabled() {
				return isAriaDisabled;
			},
			get isSelectionDisabled() {
				return isSelectionDisabled;
			},
			get isActionable() {
				return isActionable;
			},
			get holdsTabStop() {
				return holdsTabStop;
			},
			get isSelectionUnavailable() {
				return isSelectionUnavailable;
			}
		},
		get cellOrderEpoch() {
			return cellOrderEpoch;
		},
		registerCellToken,
		unregisterCellToken,
		getCellIndex
	});

	function syncRowRegistration() {
		table.registerRow({
			token: rowToken,
			section: section.section,
			id,
			disabled,
			element: rowElement,
			setHoldsTabStop
		});
	}

	if (shouldSeedInitialRegistration) {
		syncRowRegistration();
	}

	$effect(() => {
		syncRowRegistration();
	});

	$effect(() => {
		if (!rowElement) {
			return;
		}

		let disposed = false;
		if (isBodyRow) {
			queueMicrotask(() => {
				if (!disposed) {
					bodyCellOrderSealed = true;
				}
			});
		}

		// One observer for every row of the table: a body row used to make its own, and a table keeps
		// a few dozen mounted and swaps them as it scrolls.
		const stopObserving = table.observeRowChildren(rowElement, () => {
			if (isBodyRow && !bodyCellOrderSealed) {
				return;
			}

			if (!isBodyRow) {
				table.notifyLayoutChange();
				return;
			}

			if (isBodyRow && !tracksDynamicBodyCellOrder) {
				promoteBodyCellOrderTracking();
				return;
			}

			scheduleCellOrderNotify();
		});

		return () => {
			disposed = true;
			stopObserving();
		};
	});

	let pendingCellOrderNotify = false;

	function scheduleCellOrderNotify() {
		if (!pendingCellOrderNotify) {
			pendingCellOrderNotify = true;
			queueMicrotask(() => {
				pendingCellOrderNotify = false;
				notifyCellOrderChange();
			});
		}
	}

	onDestroy(() => {
		table.unregisterRow(rowToken);
	});

	// `getRowAriaIndex` is layout-cache-mediated (row order + logical body row
	// index cache), so it stays epoch-driven. The rest reads fine-grained
	// `$state` (selection keys, focus target, disabled keys/behavior) directly.
	const ariaRowIndex = $derived.by(() => {
		void table.layoutEpoch;
		return table.getRowAriaIndex(rowToken, id);
	});
	// A virtualized body places its rows itself, out of flow, so a row entering or leaving the window
	// does not move the others.
	const top = $derived(section.rowTop?.(id));

	const isSelected = $derived(section.section === 'body' ? table.isRowSelected(id) : false);
	const isFocusWithin = $derived(section.section === 'body' ? table.isRowFocused(rowToken) : false);
	const isFocused = $derived(section.section === 'body' ? table.isRowFocusTarget(rowToken) : false);
	const isFocusVisible = $derived(
		section.section === 'body' ? isFocused && table.focusVisible : false
	);
	const isFocusVisibleWithin = $derived(
		section.section === 'body' ? isFocusWithin && table.focusVisible : false
	);
	const isAriaDisabled = $derived(
		section.section === 'body' ? table.isRowDisabled(id, disabled) : disabled
	);
	// The row is a focus target under `'grid'` (as the row-edge stop) and under
	// `'row'` (as the only stop in the body); `'none'` leaves the body inert.
	const isRowFocusTarget = $derived(
		section.section === 'body' && !isAriaDisabled && table.keyboardNavigation !== 'none'
	);
	const isSelectionDisabled = $derived(
		section.section === 'body' ? table.isRowSelectionDisabled(id, disabled) : disabled
	);
	// Shared by every cell of the row, which used to work it out one by one.
	const isSelectionUnavailable = $derived(
		section.section === 'body' &&
			table.selectionMode !== 'none' &&
			!isAriaDisabled &&
			isSelectionDisabled
	);
	const isActionable = $derived(
		section.section === 'body' ? table.isRowActionable(id, disabled) : false
	);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={rowElement}
	role={section.section === 'footer' ? 'none' : 'row'}
	class={className}
	tabindex={isRowFocusTarget ? (table.isRowTabStop(rowToken) ? 0 : -1) : undefined}
	data-focused={isFocused ? 'true' : undefined}
	data-focus-visible={isFocusVisible ? 'true' : undefined}
	data-focus-within={isFocusWithin ? 'true' : undefined}
	data-focus-visible-within={isFocusVisibleWithin ? 'true' : undefined}
	data-actionable={isActionable ? 'true' : undefined}
	data-selected={isSelected ? 'true' : undefined}
	data-selection-disabled={isSelectionUnavailable ? 'true' : undefined}
	data-disabled={isAriaDisabled || undefined}
	aria-selected={section.section === 'body' && table.selectionMode !== 'none'
		? isSelected
		: undefined}
	aria-disabled={section.section === 'body' && isAriaDisabled ? true : undefined}
	aria-rowindex={ariaRowIndex}
	style:display="flex"
	style:position={top === undefined ? undefined : 'absolute'}
	style:top={top === undefined ? undefined : '0'}
	style:left={top === undefined ? undefined : '0'}
	style:right={top === undefined ? undefined : '0'}
	style:transform={top === undefined ? undefined : `translateY(${top}px)`}
	{...restProps}
	onfocus={handleFocus}
	onmousedown={handleMouseDown}
	onkeydown={handleKeyDown}
>
	{#if children}
		{@render children()}
	{/if}
</div>
