<script module lang="ts">
	import { dev } from '../../internal/environment.js';
	import { isSameTargetDoublePress, trackDoublePresses } from '../../internal/double-press.js';

	let warnedMissingAccessibleName = false;

	function warnMissingAccessibleName() {
		if (!dev || warnedMissingAccessibleName) return;
		warnedMissingAccessibleName = true;
		console.warn(
			'[Table.Root]: Provide either "aria-label" or "aria-labelledby" so the grid has an accessible name.'
		);
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { readable } from 'svelte/store';
	import { resolveLocalizedString } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { visuallyHiddenStyle } from '../../primitives/visually-hidden.js';
	import type { TableRootProps } from '../types.js';
	import {
		createTableContext,
		setTableContext,
		type TableColumnWidth,
		type TableSelectionKey,
		type TableSortDescriptor
	} from './context.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	let {
		selectionMode = 'none',
		keyboardNavigation = 'grid',
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		disallowEmptySelection = false,
		hiddenColumns: hiddenColumnsProp = $bindable(),
		defaultHiddenColumns,
		selectedKeys: selectedKeysProp = $bindable(),
		defaultSelectedKeys,
		sortDescriptor: sortDescriptorProp = $bindable(),
		defaultSortDescriptor,
		columnWidths: columnWidthsProp = $bindable(),
		defaultColumnWidths,
		ssrMinTableWidth,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		disabledKeys,
		onRowAction,
		onSelectionChange,
		onSortChange,
		onColumnWidthsChange,
		onHiddenColumnsChange,
		onColumnResizeStart,
		onColumnResizeEnd,
		children,
		class: className = '',
		context = $bindable(),
		element = $bindable(),
		...restProps
	}: TableRootProps = $props();

	const keptHiddenColumns = keptProp(
		() => [restProps.valueOf(), restProps],
		'hiddenColumns',
		() => hiddenColumnsProp,
		(next) => (hiddenColumnsProp = next),
		sameContent
	);
	const keptSelectedKeys = keptProp(
		() => [restProps.valueOf(), restProps],
		'selectedKeys',
		() => selectedKeysProp,
		(next) => (selectedKeysProp = next),
		sameContent
	);
	const keptSortDescriptor = keptProp(
		() => [restProps.valueOf(), restProps],
		'sortDescriptor',
		() => sortDescriptorProp,
		(next) => (sortDescriptorProp = next),
		sameContent
	);
	const keptColumnWidths = keptProp(
		() => [restProps.valueOf(), restProps],
		'columnWidths',
		() => columnWidthsProp,
		(next) => (columnWidthsProp = next),
		sameContent
	);

	const localeContext = useLocaleContextOptional();
	const emptyLocaleStore = readable<string | undefined>(undefined);
	const localeStore = localeContext?.locale ?? emptyLocaleStore;

	let tableElement = $state<HTMLTableElement | undefined>(undefined);
	let focusWithin = $state(false);
	let focusVisible = $state(false);
	let pendingControlledHiddenColumns = $state<string[] | null>(null);
	let pendingControlledSelection = $state<Set<TableSelectionKey> | null>(null);
	let pendingControlledColumnWidths = $state<Map<string, TableColumnWidth> | null>(null);
	let pendingControlledSortDescriptor = $state<{
		descriptor: TableSortDescriptor | undefined;
	} | null>(null);
	let sortAnnouncement = $state('');
	// Plain, not state, as `hasControlledColumnWidths` below: each effect that reads one of these
	// also writes it, and state would run that effect again.
	let hasObservedSortState = false;
	let hasControlledSortDescriptor = false;
	// Plain, not state: the effect that reads it also writes it, and state would run it again.
	let hasControlledColumnWidths = false;

	// An id of the page, the same on the server and on hydration, so the ids of each table stay its
	// own.
	const instanceId = $props.id();
	const ctx = setTableContext(
		createTableContext({
			instanceId,
			selectionMode: (() => selectionMode)(),
			keyboardNavigation: (() => keyboardNavigation)(),
			selectionBehavior: (() => selectionBehavior)(),
			disabledBehavior: (() => disabledBehavior)(),
			disallowEmptySelection: (() => disallowEmptySelection)(),
			initialHiddenColumns: (() => keptHiddenColumns.value ?? defaultHiddenColumns)(),
			initialSelectedKeys: (() => keptSelectedKeys.value ?? defaultSelectedKeys)(),
			initialSortDescriptor: (() => keptSortDescriptor.value ?? defaultSortDescriptor)(),
			initialColumnWidths: (() => keptColumnWidths.value ?? defaultColumnWidths)(),
			ssrFloorRelativeColumns: (() => ssrMinTableWidth !== undefined)(),
			disabledKeys: (() => disabledKeys)(),
			onRowAction: (() => onRowAction)(),
			onHiddenColumnsChange: (columnIds) => {
				pendingControlledHiddenColumns = [...columnIds];
				keptHiddenColumns.value = [...columnIds];
				onHiddenColumnsChange?.([...columnIds]);
			},
			onSelectionChange: (keys) => {
				pendingControlledSelection = new Set(keys);
				keptSelectedKeys.value = new Set(keys);
				onSelectionChange?.(new Set(keys));
			},
			onSortChange: (descriptor) => {
				pendingControlledSortDescriptor = { descriptor };
				keptSortDescriptor.value = descriptor;
				onSortChange?.(descriptor);
			},
			onColumnWidthsChange: (widths) => {
				pendingControlledColumnWidths = new Map(widths);
				keptColumnWidths.value = new Map(widths);
				// During an active resize drag, skip the external consumer callback
				// to avoid firing it at ~60 fps. The final widths are reported via
				// onColumnResizeEnd. The bindable `columnWidths` is always kept in sync.
				if (!ctx.resizingColumnId) {
					onColumnWidthsChange?.(new Map(widths));
				}
			},
			onColumnResizeStart: (columnId) => {
				onColumnResizeStart?.(columnId);
			},
			onColumnResizeEnd: (widths) => {
				onColumnWidthsChange?.(new Map(widths));
				onColumnResizeEnd?.(new Map(widths));
			}
		})
	);

	function parseSelection(keys: Iterable<TableSelectionKey> | undefined) {
		return new Set<TableSelectionKey>(keys ?? []);
	}

	function parseHiddenColumns(columnIds: Iterable<string> | undefined) {
		return [...new Set(columnIds ?? [])];
	}

	function hasSameSelection(left: Set<TableSelectionKey>, right: Set<TableSelectionKey>) {
		if (left.size !== right.size) return false;
		for (const key of left) {
			if (!right.has(key)) return false;
		}
		return true;
	}

	function hasSameHiddenColumns(left: string[], right: string[]) {
		if (left.length !== right.length) return false;
		const rightSet = new Set(right);
		for (const columnId of left) {
			if (!rightSet.has(columnId)) return false;
		}
		return true;
	}

	function hasSameSortDescriptor(
		left: TableSortDescriptor | undefined,
		right: TableSortDescriptor | undefined
	) {
		if (left === right) return true;
		if (!left || !right) return false;
		return left.column === right.column && left.direction === right.direction;
	}

	function hasSameColumnWidths(
		left: Map<string, TableColumnWidth>,
		right: Map<string, TableColumnWidth>
	) {
		if (left.size !== right.size) return false;
		for (const [key, value] of left) {
			if (right.get(key) !== value) return false;
		}
		return true;
	}

	const ariaColCount = $derived.by(() => {
		void ctx.layoutEpoch;
		const columnCount = ctx.getVisibleColumnCount();
		return columnCount > 0 ? columnCount : undefined;
	});
	const ariaRowCount = $derived.by(() => {
		void ctx.layoutEpoch;
		const rowCount = ctx.getHeaderRowCount() + ctx.getLogicalBodyRowCount();
		return rowCount > 0 ? rowCount : undefined;
	});

	const hasResizable = $derived.by(() => {
		void ctx.layoutEpoch;
		return ctx.hasResizableColumns();
	});

	const hasDefinedColumnWidths = $derived.by(() => {
		void ctx.layoutEpoch;
		for (let index = 0; index < ctx.getColumnCount(); index += 1) {
			const column = ctx.getColumnAt(index);
			if (!column || ctx.isColumnHidden(column.id)) continue;
			if (column.width !== undefined || column.defaultWidth !== undefined) {
				return true;
			}
		}
		return false;
	});

	const layoutColumns = $derived.by(() => {
		void ctx.layoutEpoch;
		void ctx.widthEpoch;

		const columns: Array<{
			id: string;
			width: number | undefined;
			widthStyle: string | undefined;
			implicitWidth: boolean;
			minWidth: number | undefined;
			maxWidth: number | undefined;
		}> = [];

		for (let index = 0; index < ctx.getColumnCount(); index += 1) {
			const column = ctx.getColumnAt(index);
			if (!column || ctx.isColumnHidden(column.id)) continue;

			columns.push({
				id: column.id,
				width: ctx.getColumnWidth(column.id),
				widthStyle: ctx.getColumnWidthStyle(column.id),
				implicitWidth: !ctx.hasAuthoredColumnWidthSpec(column.id),
				minWidth: ctx.getColumnMinWidth(column.id),
				maxWidth: ctx.getColumnMaxWidth(column.id)
			});
		}

		return columns;
	});

	const minimumTableWidth = $derived.by(() => {
		if (!hasResizable && !ctx.hasRelativeVisibleColumnWidths()) return undefined;

		let total = 0;
		let hasMinimumWidth = false;
		for (const column of layoutColumns) {
			if (column.minWidth === undefined) continue;
			total += column.minWidth;
			hasMinimumWidth = true;
		}

		return hasMinimumWidth ? total : undefined;
	});

	// The sum of the px widths the root was given. Before the columns register (on the server,
	// the root's attributes are written before its children) it can be a partial list, so it
	// is a floor for the table and never its width: a width squeezed the other columns.
	const explicitManagedTableWidth = $derived.by(() => {
		void ctx.layoutEpoch;
		if (ctx.hasRelativeVisibleColumnWidths()) return undefined;

		const widths = keptColumnWidths.value ?? defaultColumnWidths;
		if (!widths) return undefined;

		let total = 0;
		let hasAnyWidth = false;
		for (const [columnId, width] of widths) {
			if (ctx.isColumnHidden(columnId)) continue;
			if (typeof width === 'string' && !width.trim().endsWith('px')) return undefined;
			const numericWidth = typeof width === 'number' ? width : Number.parseFloat(width);
			if (!Number.isFinite(numericWidth)) return undefined;
			total += numericWidth;
			hasAnyWidth = true;
		}

		return hasAnyWidth ? total : undefined;
	});

	const floorTableWidth = $derived(ssrMinTableWidth ?? explicitManagedTableWidth);

	const managedTableWidth = $derived.by(() => {
		void ctx.widthEpoch;
		void ctx.layoutEpoch;
		const widths = ctx.getResolvedVisibleColumnWidths();
		const columnCount = ctx.getVisibleColumnCount();
		if (widths.size === 0 || widths.size < columnCount) return undefined;
		if (ctx.hasRelativeVisibleColumnWidths()) return undefined;
		let total = 0;
		for (const w of widths.values()) total += w;
		return total;
	});

	const relativeResolvedTableWidth = $derived.by(() => {
		void ctx.widthEpoch;
		void ctx.layoutEpoch;
		if (!ctx.hasRelativeVisibleColumnWidths()) return undefined;

		const widths = ctx.getResolvedVisibleColumnWidths();
		const columnCount = ctx.getVisibleColumnCount();
		if (widths.size === 0 || widths.size < columnCount) return undefined;

		let total = 0;
		for (const w of widths.values()) total += w;
		return total;
	});

	const fallbackRelativeTableWidth = $derived.by(() => {
		void ctx.layoutEpoch;
		return ctx.hasRelativeVisibleColumnWidths() ? '100%' : undefined;
	});

	const resolvedTableWidth = $derived(managedTableWidth ?? relativeResolvedTableWidth);

	context = ctx;

	function formatColumnAnnouncementLabel(columnId: string) {
		const normalized = columnId
			.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
			.replace(/[-_]+/g, ' ')
			.trim();
		if (!normalized) return resolveLocalizedString($localeStore, 'table.columnFallback');
		return normalized.charAt(0).toUpperCase() + normalized.slice(1);
	}

	function getSortAnnouncement(descriptor: TableSortDescriptor | undefined) {
		if (!descriptor) return resolveLocalizedString($localeStore, 'table.sortingCleared');
		const label =
			ctx.getColumnTextValue(descriptor.column)?.trim() ||
			formatColumnAnnouncementLabel(descriptor.column);
		return resolveLocalizedString(
			$localeStore,
			descriptor.direction === 'descending' ? 'table.sortedDescending' : 'table.sortedAscending',
			{ label }
		);
	}

	async function announceSortChange(descriptor: TableSortDescriptor | undefined) {
		sortAnnouncement = '';
		await tick();
		sortAnnouncement = getSortAnnouncement(descriptor);
	}

	$effect(() => {
		element = tableElement;
	});

	$effect(() => {
		if (!tableElement) return;

		const resizeTarget = tableElement.parentElement ?? tableElement;
		let refreshFrame = 0;
		const scheduleMeasuredLayoutRefresh = () => {
			if (refreshFrame !== 0) return;
			refreshFrame = window.requestAnimationFrame(() => {
				refreshFrame = 0;
				ctx.refreshMeasuredLayout();
			});
		};

		scheduleMeasuredLayoutRefresh();

		window.addEventListener('resize', scheduleMeasuredLayoutRefresh);
		window.visualViewport?.addEventListener('resize', scheduleMeasuredLayoutRefresh);

		const resizeObserver =
			typeof ResizeObserver !== 'undefined'
				? new ResizeObserver(() => {
						scheduleMeasuredLayoutRefresh();
					})
				: null;

		resizeObserver?.observe(resizeTarget);

		return () => {
			if (refreshFrame !== 0) {
				window.cancelAnimationFrame(refreshFrame);
			}
			window.removeEventListener('resize', scheduleMeasuredLayoutRefresh);
			window.visualViewport?.removeEventListener('resize', scheduleMeasuredLayoutRefresh);
			resizeObserver?.disconnect();
		};
	});

	$effect(() => {
		ctx.setSelectionMode(selectionMode);
	});

	$effect(() => {
		ctx.setKeyboardNavigation(keyboardNavigation);
	});

	$effect(() => {
		if (keptHiddenColumns.value !== undefined) {
			const nextHiddenColumns = parseHiddenColumns(keptHiddenColumns.value);
			if (
				pendingControlledHiddenColumns &&
				hasSameHiddenColumns(pendingControlledHiddenColumns, nextHiddenColumns)
			) {
				pendingControlledHiddenColumns = null;
				return;
			}
			pendingControlledHiddenColumns = null;
			ctx.setHiddenColumns(nextHiddenColumns);
			return;
		}

		ctx.setHiddenColumns(defaultHiddenColumns);
	});

	$effect(() => {
		ctx.setSelectionBehavior(selectionBehavior);
	});

	$effect(() => {
		ctx.setDisabledBehavior(disabledBehavior);
	});

	$effect(() => {
		ctx.setDisallowEmptySelection(disallowEmptySelection);
	});

	$effect(() => {
		ctx.setDisabledKeys(disabledKeys);
	});

	$effect(() => {
		ctx.setRowActionHandler(onRowAction);
	});

	$effect(() => {
		if (keptSelectedKeys.value !== undefined) {
			const nextSelection = parseSelection(keptSelectedKeys.value);
			if (
				pendingControlledSelection &&
				hasSameSelection(pendingControlledSelection, nextSelection)
			) {
				pendingControlledSelection = null;
				return;
			}
			pendingControlledSelection = null;
			ctx.setSelection(nextSelection);
		}
	});

	$effect(() => {
		// Uncontrolled, `defaultSortDescriptor` seeded the context: only a switch away from a
		// controlled value clears it. Clearing on every run dropped the default sort on mount.
		if (keptSortDescriptor.value !== undefined) hasControlledSortDescriptor = true;
		else if (!hasControlledSortDescriptor) return;

		if (
			pendingControlledSortDescriptor &&
			hasSameSortDescriptor(pendingControlledSortDescriptor.descriptor, keptSortDescriptor.value)
		) {
			pendingControlledSortDescriptor = null;
			return;
		}
		pendingControlledSortDescriptor = null;
		ctx.setSortDescriptor(keptSortDescriptor.value);
	});

	$effect(() => {
		if (keptColumnWidths.value !== undefined) {
			hasControlledColumnWidths = true;
			const nextWidths = new Map(keptColumnWidths.value);
			if (
				pendingControlledColumnWidths &&
				hasSameColumnWidths(pendingControlledColumnWidths, nextWidths)
			) {
				pendingControlledColumnWidths = null;
				return;
			}
			pendingControlledColumnWidths = null;
			ctx.setColumnWidths(nextWidths);
			return;
		}

		// Uncontrolled, `defaultColumnWidths` seeded the context: only a switch away from a
		// controlled value clears it. Clearing on every run dropped the persisted widths on mount.
		if (!hasControlledColumnWidths) return;
		hasControlledColumnWidths = false;
		ctx.setColumnWidths(undefined);
	});

	$effect(() => {
		// `ctx.sortDescriptor` is fine-grained `$state`; reading it tracks it.
		const descriptor = ctx.sortDescriptor;
		if (!hasObservedSortState) {
			hasObservedSortState = true;
			return;
		}
		void announceSortChange(descriptor);
	});

	if (dev) {
		$effect(() => {
			if (!ariaLabel && !ariaLabelledby) {
				warnMissingAccessibleName();
			}
		});
	}

	function syncFocusWithin() {
		focusWithin =
			!!tableElement && !!document.activeElement && tableElement.contains(document.activeElement);
		if (!focusWithin) {
			setFocusVisible(false);
			ctx.setFocusedCell(null);
		}
	}

	function handleFocusIn(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusin, event)) return;
		focusWithin = true;
		setFocusVisible(shouldShowFocusVisible(event.target as HTMLElement | null));
	}

	// Every part of the table reads one focus-visible value, and each writes it from its own
	// focus handler. One watch on the focused descendant therefore serves them all: a key press
	// that follows a pointer press brings the ring back on the cell, the row and the checkbox
	// at once.
	function getFocusedDescendant() {
		if (!tableElement) return null;
		const active = tableElement.ownerDocument.activeElement;
		if (!(active instanceof HTMLElement)) return null;
		return tableElement.contains(active) ? active : null;
	}

	function setFocusVisible(visible: boolean) {
		focusVisible = visible;
		ctx.setFocusVisible(visible);
	}

	watchFocusVisible({
		isFocused: () => focusWithin,
		element: getFocusedDescendant,
		set: setFocusVisible
	});

	function handleFocusOut(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		queueMicrotask(syncFocusWithin);
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, event.target as HTMLElement | null);
		setFocusVisible(false);
	}

	// No focus-visible write here: `trackInteractionModality` reports the key to the modality,
	// and the watch above answers. A key that carries a modifier is not a modality change, and
	// must leave the ring as the pointer left it.
	function handleKeyDown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		trackInteractionModality(event, event.target as HTMLElement | null);
	}

	// One listener for the table: a body cell used to carry its own, and a table draws thousands.
	trackDoublePresses();

	// Two quick taps on adjacent rows reach the second row as one double click: the row acts
	// only when both presses landed on it.
	function handleDoubleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.ondblclick, event)) return;
		if (!(event.target instanceof Element)) return;
		const row = event.target.closest('tr');
		if (row && !isSameTargetDoublePress(row)) return;
		ctx.pressRowFromDoubleClick(event.target);
	}
</script>

<table
	bind:this={tableElement}
	role="grid"
	class={className}
	style:--table-visible-column-count={ariaColCount ? `${ariaColCount}` : undefined}
	style:table-layout={hasResizable ||
	hasDefinedColumnWidths ||
	resolvedTableWidth !== undefined ||
	floorTableWidth !== undefined
		? 'fixed'
		: undefined}
	style:width={resolvedTableWidth !== undefined
		? `${resolvedTableWidth}px`
		: fallbackRelativeTableWidth}
	style:min-width={minimumTableWidth !== undefined
		? `${minimumTableWidth}px`
		: resolvedTableWidth !== undefined
			? '0'
			: floorTableWidth !== undefined
				? `${floorTableWidth}px`
				: undefined}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	aria-colcount={ariaColCount}
	aria-rowcount={ariaRowCount}
	aria-multiselectable={selectionMode === 'multiple' ? true : undefined}
	data-selection-mode={selectionMode}
	data-keyboard-navigation={keyboardNavigation}
	data-selection-behavior={selectionBehavior}
	data-disabled-behavior={disabledBehavior}
	data-focus-within={focusWithin || undefined}
	data-focus-visible={focusVisible || undefined}
	{...restProps}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onmousedown={handleMouseDown}
	onkeydown={handleKeyDown}
	ondblclick={handleDoubleClick}
>
	{#if layoutColumns.length > 0}
		<colgroup>
			{#each layoutColumns as column (column.id)}
				<col
					data-table-implicit-width={column.implicitWidth ? 'true' : undefined}
					style:width={column.widthStyle}
					style:min-width={column.minWidth !== undefined ? `${column.minWidth}px` : undefined}
					style:max-width={column.maxWidth !== undefined ? `${column.maxWidth}px` : undefined}
				/>
			{/each}
		</colgroup>
	{/if}

	{#if children}
		{@render children()}
	{/if}
</table>

<span role="status" aria-live="polite" aria-atomic="true" style={visuallyHiddenStyle}>
	{sortAnnouncement}
</span>

<span id={ctx.selectionUnavailableDescriptionId} style={visuallyHiddenStyle}>
	{resolveLocalizedString($localeStore, 'table.selectionUnavailable')}
</span>

<style>
	/* A column with a width of its own makes the layout fixed, as the inline style does once
	   hydrated. The server's markup has only this rule: its columns register after the tag. */
	:global(table[role='grid']:has(> thead > tr > th[data-table-column-width='true'])) {
		table-layout: fixed;
	}

	/* An `fr` column fills what the others leave of the box, so the table takes the box. */
	:global(table[role='grid']:has(> thead > tr > th[data-table-column-fill='true'])) {
		width: 100%;
	}

	:global(table[role='grid']:has([data-table-column-resizer='true'])) {
		table-layout: fixed;
		width: 100%;
		min-width: 0;
	}

	:global(
		table[role='grid']:has([data-table-column-resizer='true']) col[data-table-implicit-width='true']
	) {
		width: calc(100% / var(--table-visible-column-count, 1));
	}

	/* The grip of a resize is 0.75rem wide inline, a target for a mouse. A finger needs 24 px. */
	@media (any-pointer: coarse) {
		:global([data-table-column-resizer='true']) {
			width: 1.5rem !important;
		}
	}
</style>
