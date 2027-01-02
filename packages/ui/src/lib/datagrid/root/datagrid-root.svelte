<script module lang="ts">
	import { browser, dev } from '../../internal/environment.js';
	import { isSameTargetDoublePress, trackDoublePresses } from '../../internal/double-press.js';

	let warnedMissingAccessibleName = false;

	function warnMissingAccessibleName() {
		if (!dev || warnedMissingAccessibleName) return;
		warnedMissingAccessibleName = true;
		console.warn(
			'[DataGrid.Root]: Provide either "aria-label" or "aria-labelledby" so the grid has an accessible name.'
		);
	}
</script>

<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { readable } from 'svelte/store';
	import { resolveLocalizedString } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { visuallyHiddenStyle } from '../../primitives/visually-hidden.js';
	import type { DataGridRootProps } from '../types.js';
	import { handleCellClick, handleCellFocus, handleCellKeydown } from '../utils/cell-events.js';
	import {
		createDataGridContext,
		setDataGridContext,
		type DataGridColumnWidth,
		type DataGridSelectionKey,
		type DataGridSortDescriptor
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
		ssrMinDataGridWidth,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		disabledKeys,
		onRowAction,
		onclick,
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
	}: DataGridRootProps = $props();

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

	let tableElement = $state<HTMLDivElement | undefined>(undefined);
	let focusWithin = $state(false);
	let focusVisible = $state(false);
	let pendingControlledHiddenColumns = $state<string[] | null>(null);
	let pendingControlledSelection = $state<Set<DataGridSelectionKey> | null>(null);
	let pendingControlledColumnWidths = $state<Map<string, DataGridColumnWidth> | null>(null);
	let pendingControlledSortDescriptor = $state<{
		descriptor: DataGridSortDescriptor | undefined;
	} | null>(null);
	let sortAnnouncement = $state('');
	// Plain, not state, as `hasControlledColumnWidths` below: each effect that reads one of these
	// also writes it, and state would run that effect again.
	let hasObservedSortState = false;
	let hasControlledSortDescriptor = false;
	// Plain, not state: the effect that reads it also writes it, and state would run it again.
	let hasControlledColumnWidths = false;

	// An id of the page, the same on the server and on hydration, so the rules and the ids of each
	// table stay its own.
	const instanceId = $props.id();
	const ctx = setDataGridContext(
		createDataGridContext({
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

	function parseSelection(keys: Iterable<DataGridSelectionKey> | undefined) {
		return new Set<DataGridSelectionKey>(keys ?? []);
	}

	function parseHiddenColumns(columnIds: Iterable<string> | undefined) {
		return [...new Set(columnIds ?? [])];
	}

	function hasSameSelection(left: Set<DataGridSelectionKey>, right: Set<DataGridSelectionKey>) {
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
		left: DataGridSortDescriptor | undefined,
		right: DataGridSortDescriptor | undefined
	) {
		if (left === right) return true;
		if (!left || !right) return false;
		return left.column === right.column && left.direction === right.direction;
	}

	function hasSameColumnWidths(
		left: Map<string, DataGridColumnWidth>,
		right: Map<string, DataGridColumnWidth>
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

	// The width of each column, as a rule that its cells match. A column drag changes only the rule
	// of the columns that moved, and no cell is asked again. It is a style element after the
	// children, not an inline style: on the server the columns register while the children are
	// written, so only what comes after them knows the widths.
	// A resizer grip only needs to own the gesture where a finger would otherwise pan the table.
	// An inline `touch-action: none` inside a scroller makes Chrome rebuild the compositing layers
	// of the page on every scroll frame, even with a mouse; a rule in a media query does not, and
	// a consumer can still override it.
	// The same rule gives the grip 24 px of width, the least for a finger: 0.75rem is a target
	// for a mouse. It beats the inline width of the grip, which the tests and the server markup read.
	const RESIZER_TOUCH_RULE =
		'@media (any-pointer:coarse){[data-datagrid-column-resizer]{touch-action:none;width:1.5rem!important}}';
	ctx.setInstanceId(instanceId);
	// The text follows the layout only: a width change would make the browser reparse the sheet and
	// restyle the whole document on every drag frame, so the effect below edits the rules instead.
	const columnWidthRules = $derived.by(() => {
		void ctx.layoutEpoch;
		return untrack(() => ctx.getColumnWidthRules()) + RESIZER_TOUCH_RULE;
	});
	// A server of Svelte before 5.52 computes a `$derived` where it is declared, thus before the
	// columns register. On a server the style element reads this, after the children. A browser
	// build drops it.
	const server = browser
		? undefined
		: {
				get columnWidthRules() {
					return ctx.getColumnWidthRules() + RESIZER_TOUCH_RULE;
				}
			};
	let widthStyleElement = $state<HTMLStyleElement | undefined>(undefined);
	let appliedRulesText: string | undefined;
	let appliedSheet: CSSStyleSheet | undefined;
	let appliedBlocks = new Map<string, string>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping of the effect, read by no one else
	let liveRules = new Map<string, CSSStyleRule>();

	function parseBlock(block: string) {
		return block
			.split(';')
			.filter(Boolean)
			.map((declaration) => {
				const colon = declaration.indexOf(':');
				return [declaration.slice(0, colon), declaration.slice(colon + 1)] as const;
			});
	}

	$effect(() => {
		void ctx.layoutEpoch;
		void ctx.widthEpoch;
		const rulesText = columnWidthRules;
		const sheet = widthStyleElement?.sheet;
		if (!sheet) return;
		const blocks = untrack(() => ctx.getColumnWidthDeclarations());

		// Only when the text was rewritten. A layout change that leaves it as it was keeps its
		// rules, and a width written over a rule that already has it restyles every cell the rule
		// matches: rewriting them all on each change of the rows restyled the whole table.
		if (rulesText !== appliedRulesText || sheet !== appliedSheet) {
			// The text was just rewritten: take hold of its rules, and write the widths over them,
			// since they may have moved between that rewrite and now.
			appliedRulesText = rulesText;
			appliedSheet = sheet;
			appliedBlocks = new Map();
			liveRules = new Map();
			for (const rule of sheet.cssRules) {
				if (!(rule instanceof CSSStyleRule)) continue;
				liveRules.set(rule.selectorText, rule);
			}
		}

		for (const [key, block] of blocks) {
			if (appliedBlocks.get(key) === block) continue;
			const rule = liveRules.get(key);
			if (!rule) continue;
			// Properties a column no longer declares are cleared, so none is left from before.
			const declared = parseBlock(block);
			for (const name of Array.from(rule.style)) {
				if (!declared.some(([property]) => property === name)) rule.style.removeProperty(name);
			}
			for (const [name, value] of declared) rule.style.setProperty(name, value);
		}
		appliedBlocks = blocks;
	});

	const hasResizable = $derived.by(() => {
		void ctx.layoutEpoch;
		return ctx.hasResizableColumns();
	});

	const layoutColumns = $derived.by(() => {
		void ctx.layoutEpoch;
		void ctx.widthEpoch;

		const columns: Array<{ minWidth: number | undefined }> = [];

		for (let index = 0; index < ctx.getColumnCount(); index += 1) {
			const column = ctx.getColumnAt(index);
			if (!column || ctx.isColumnHidden(column.id)) continue;
			columns.push({ minWidth: ctx.getColumnMinWidth(column.id) });
		}

		return columns;
	});

	const minimumDataGridWidth = $derived.by(() => {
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
	const explicitManagedDataGridWidth = $derived.by(() => {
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

	const floorDataGridWidth = $derived(ssrMinDataGridWidth ?? explicitManagedDataGridWidth);

	const managedDataGridWidth = $derived.by(() => {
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

	const relativeResolvedDataGridWidth = $derived.by(() => {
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

	const fallbackRelativeDataGridWidth = $derived.by(() => {
		void ctx.layoutEpoch;
		return ctx.hasRelativeVisibleColumnWidths() ? '100%' : undefined;
	});

	const resolvedDataGridWidth = $derived(managedDataGridWidth ?? relativeResolvedDataGridWidth);

	context = ctx;

	function formatColumnAnnouncementLabel(columnId: string) {
		const normalized = columnId
			.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
			.replace(/[-_]+/g, ' ')
			.trim();
		if (!normalized) return resolveLocalizedString($localeStore, 'table.columnFallback');
		return normalized.charAt(0).toUpperCase() + normalized.slice(1);
	}

	function getSortAnnouncement(descriptor: DataGridSortDescriptor | undefined) {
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

	async function announceSortChange(descriptor: DataGridSortDescriptor | undefined) {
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

		// The widths depend on the container's width only. A container that grows in height with its
		// rows (one without a height of its own) re-measured the table on every row added.
		let observedWidth: number | undefined;
		const resizeObserver =
			typeof ResizeObserver !== 'undefined'
				? new ResizeObserver((entries) => {
						const width = entries.at(-1)?.contentRect.width;
						if (width === observedWidth) return;
						observedWidth = width;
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
		handleCellFocus(ctx, event);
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
		handleCellKeydown(ctx, event);
		trackInteractionModality(event, event.target as HTMLElement | null);
	}

	// The consumer's own `onclick` still runs: the spread below would otherwise replace this one.
	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		handleCellClick(ctx, event);
		onclick?.(event);
	}

	// One listener for the table: a body cell used to carry its own, and a table draws thousands.
	trackDoublePresses();

	// Two quick taps on adjacent rows reach the second row as one double click: the row acts
	// only when both presses landed on it.
	function handleDoubleClick(event: MouseEvent) {
		if (consumerPrevents(restProps.ondblclick, event)) return;
		if (!(event.target instanceof Element)) return;
		const row = event.target.closest('[role="row"]');
		if (row && !isSameTargetDoublePress(row)) return;
		ctx.pressRowFromDoubleClick(event.target);
	}
</script>

<div
	bind:this={tableElement}
	role="grid"
	class={className}
	style:--datagrid-visible-column-count={ariaColCount ? `${ariaColCount}` : undefined}
	style:width={resolvedDataGridWidth !== undefined
		? `${resolvedDataGridWidth}px`
		: fallbackRelativeDataGridWidth}
	style:min-width={minimumDataGridWidth !== undefined
		? `${minimumDataGridWidth}px`
		: resolvedDataGridWidth !== undefined
			? '0'
			: floorDataGridWidth !== undefined
				? `${floorDataGridWidth}px`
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
	onclick={handleClick}
	{...restProps}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onmousedown={handleMouseDown}
	onkeydown={handleKeyDown}
	ondblclick={handleDoubleClick}
>
	{#if children}
		{@render children()}
	{/if}
	<svelte:element this={'style'} bind:this={widthStyleElement}>
		{browser ? columnWidthRules : server!.columnWidthRules}
	</svelte:element>
</div>

<span role="status" aria-live="polite" aria-atomic="true" style={visuallyHiddenStyle}>
	{sortAnnouncement}
</span>

<span id={ctx.selectionUnavailableDescriptionId} style={visuallyHiddenStyle}>
	{resolveLocalizedString($localeStore, 'table.selectionUnavailable')}
</span>
