<script lang="ts">
	import {
		setDataGridCellContext,
		useDataGridContext,
		useDataGridRowContext
	} from '../root/context.svelte.js';
	import { cellAttributes } from './cell-attributes.js';
	import type { DataGridCellProps } from '../types.js';

	let {
		children,
		class: className = '',
		style: styleProp,
		columnIndex,
		span,
		...restProps
	}: DataGridCellProps = $props();

	const table = useDataGridContext();
	const row = useDataGridRowContext();
	const key = table.createInstanceToken('cell');
	const isBody = row.section === 'body';

	// Events do not come through here: the table listens once and finds the cell by its element
	// (`findCellHandle`), and the row keeps the state the cell shows. What is left per cell is its
	// index, its column and the focus it may be handed.
	let element: HTMLElement | undefined;
	let focusDelegate = $state<(() => HTMLElement | undefined) | undefined>(undefined);
	// A cell with a `span` is a filler, not a cell of a column: it takes no part in the row's cell
	// order, the focus or the table's events. Whether it is one is fixed for its life.
	// svelte-ignore state_referenced_locally
	const isSpan = span !== undefined;
	if (!isSpan) row.registerCellToken(key, () => element);
	// `columnIndex` is for a row that does not draw every cell, for example one that uses a
	// spanning filler for the columns far from the screen. Counting the cells of such a row gives
	// the wrong columns. It also skips the scan of the row that each cell would do.
	const cellIndex = $derived.by(() => {
		if (columnIndex !== undefined) return columnIndex;
		void row.cellOrderEpoch;
		return row.getCellIndex(key);
	});

	// An action rather than `{@attach}` (three effects) or `bind:this` (two): it is one effect, and
	// the one that also ends the cell's registrations, which `onDestroy` used to do in another.
	function cell(node: HTMLElement) {
		element = node;
		if (!isSpan) {
			table.registerCellHandle(node, { key, interactive: false, element: node, row });
		}
		return {
			destroy() {
				table.unregisterCellHandle(node);
				row.unregisterCellToken(key);
				// Not `isFocusTarget()`: reactive state is not safe to read while the cell tears down.
				if (registered) table.unregisterCell(key);
			}
		};
	}

	// Only `'grid'` navigation makes a body cell a focus target. In the other
	// modes it skips the focus registry and the focus-derived state below, which
	// a virtualizer would otherwise pay per cell on every scroll block.
	function isFocusTarget() {
		return isBody && !isSpan && table.keyboardNavigation === 'grid';
	}

	let registered = false;

	function syncCellRegistration() {
		if (!isBody) return;
		registered = true;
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

	setDataGridCellContext({
		cellKey: key,
		registerFocusDelegate,
		unregisterFocusDelegate
	});

	$effect(() => {
		if (!isFocusTarget()) return;
		syncCellRegistration();
	});

	// Layout-cache-mediated read: depends on the layout epoch only. It must
	// NOT gain a focus dependency (focus moves would needlessly rebuild the
	// column layout for every cell).
	const column = $derived.by(() => {
		void table.layoutEpoch;
		return !isSpan && cellIndex >= 0 ? table.getColumnLayoutAt(cellIndex) : undefined;
	});

	// The cell's focus state in one number, so a focus move reaches the template only in the two
	// cells whose number changed. Read apart in the template, every focus move re-ran the attributes
	// of every cell of the table. Bits: 0-1 tabindex (0 none, 1 = -1, 2 = 0), 4 focused, 8 visible.
	const focusState = $derived.by(() => {
		if (!isFocusTarget()) return 0;
		const focused = table.isCellFocused(key);
		let state = focused ? 4 : 0;
		if (focused && table.focusVisible) state |= 8;
		if (column?.isHidden || row.rowState.isAriaDisabled || focusDelegate) return state;
		if (table.focusedCellKey === null && table.getHeaderRowCount() > 0) return state | 1;
		return state | (table.isCellTabStop(key) ? 2 : 1);
	});

	// One object for everything the cell shows, so the element is written in one pass.
	const attributes = $derived.by(() =>
		cellAttributes({
			row,
			column,
			isBody,
			selectionUnavailableDescriptionId: table.selectionUnavailableDescriptionId,
			focusState,
			spanStyle: isSpan ? table.getColumnSpanStyle(columnIndex ?? 0, span ?? 0) : undefined,
			className,
			style: styleProp
		})
	);
</script>

<div use:cell {...attributes} {...restProps}>
	{@render children?.()}
</div>
