<script lang="ts">
	import { readable } from 'svelte/store';
	import { Checkbox } from '../../checkbox/index.js';
	import { resolveLocalizedString } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import {
		useDataGridCellContext,
		useDataGridContext,
		useDataGridRowContext,
		useDataGridSectionContext
	} from '../root/context.svelte.js';
	import type { DataGridCheckboxProps } from '../types.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	let {
		id,
		title,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		...restProps
	}: DataGridCheckboxProps = $props();

	const localeContext = useLocaleContextOptional();
	const emptyLocaleStore = readable<string | undefined>(undefined);
	const localeStore = localeContext?.locale ?? emptyLocaleStore;

	const table = useDataGridContext();
	const section = useDataGridSectionContext();
	const row = useDataGridRowContext();
	const cell = useDataGridCellContext();

	let checkboxElement = $state<HTMLSpanElement | null>(null);

	const isVisible = $derived.by(() => {
		if (table.selectionMode === 'none') return false;
		if (section.section === 'footer') return false;
		if (section.section === 'header') return table.selectionMode === 'multiple';
		return section.section === 'body';
	});

	// Select-all state also depends on the plain row registries, so it keeps
	// the structural selection/layout epochs on top of the fine-grained reads.
	const checkboxState = $derived.by(() => {
		void table.selectionEpoch;
		void table.layoutEpoch;
		return section.section === 'header' ? table.getSelectionCheckboxState() : 'none';
	});

	const isChecked = $derived.by(() => {
		if (section.section === 'header') {
			return checkboxState === 'all';
		}
		return section.section === 'body' ? table.isRowSelected(row.rowId) : false;
	});

	const isIndeterminate = $derived(section.section === 'header' && checkboxState === 'some');

	const isDisabled = $derived.by(() => {
		void table.selectionEpoch;
		void table.layoutEpoch;
		if (!isVisible) return true;
		if (section.section === 'header') {
			return !table.hasSelectableRows();
		}
		if (section.section === 'body') {
			return table.isRowSelectionDisabled(row.rowId, row.isDisabled) || row.rowId === undefined;
		}
		return true;
	});

	const tabIndex = $derived.by(() => {
		if (!isVisible || isDisabled) return undefined;
		// Without cell navigation no roving tab stop ever reaches a body cell, so
		// the checkbox has to be a tab stop of its own to stay operable.
		if (section.section === 'body' && table.keyboardNavigation !== 'grid') return 0;
		return row.rowState.holdsTabStop !== false && table.isCellTabStop(cell.cellKey) ? 0 : -1;
	});

	const accessibleLabel = $derived.by(() => {
		if (ariaLabel) return ariaLabel;
		if (ariaLabelledby) return undefined;
		if (section.section === 'header') {
			return resolveLocalizedString($localeStore, 'table.selectAllRows');
		}
		const name = row.textValue?.trim() || row.rowId;
		return name !== undefined
			? resolveLocalizedString($localeStore, 'table.selectRow', { id: String(name) })
			: resolveLocalizedString($localeStore, 'table.selectRowUnknown');
	});

	function getCheckboxRootElement() {
		return checkboxElement ?? undefined;
	}

	$effect(() => {
		if (!isVisible || isDisabled) {
			cell.unregisterFocusDelegate();
			return;
		}

		cell.registerFocusDelegate(() => getCheckboxRootElement());

		return () => {
			cell.unregisterFocusDelegate();
		};
	});

	function applySelection(nextChecked: boolean) {
		if (isDisabled) return;

		if (section.section === 'header') {
			if (nextChecked) {
				table.selectAllRows();
			} else {
				table.deselectAllRows();
			}
			return;
		}

		if (section.section === 'body') {
			table.toggleRowSelection(row.rowId);
		}
	}

	function handleFocusIn(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		const target = event.target instanceof HTMLElement ? event.target : getCheckboxRootElement();
		table.setFocusedCell(cell.cellKey);
		table.setFocusVisible(shouldShowFocusVisible(target ?? null));
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, getCheckboxRootElement() ?? null);
		table.setFocusVisible(false);
		event.stopPropagation();
	}

	function handleClick(event: MouseEvent) {
		event.stopPropagation();
		if (!isVisible || isDisabled) return;
		event.preventDefault();
		const nextChecked = section.section === 'header' ? checkboxState !== 'all' : !isChecked;
		applySelection(nextChecked);
		table.focusCellByKey(cell.cellKey);
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, getCheckboxRootElement() ?? null);

		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
			if (table.selectionMode === 'multiple') {
				event.preventDefault();
				event.stopPropagation();
				table.selectAllRows();
			}
			return;
		}

		if ((event.ctrlKey || event.metaKey) && event.key === 'Home') {
			event.preventDefault();
			event.stopPropagation();
			table.moveToGridStart();
			return;
		}

		if ((event.ctrlKey || event.metaKey) && event.key === 'End') {
			event.preventDefault();
			event.stopPropagation();
			table.moveToGridEnd();
			return;
		}

		switch (event.key) {
			case 'ArrowUp':
				event.preventDefault();
				event.stopPropagation();
				table.moveFocus('up', {
					shiftKey: event.shiftKey,
					ctrlKey: event.ctrlKey,
					metaKey: event.metaKey,
					altKey: event.altKey
				});
				return;
			case 'ArrowDown':
				event.preventDefault();
				event.stopPropagation();
				table.moveFocus('down', {
					shiftKey: event.shiftKey,
					ctrlKey: event.ctrlKey,
					metaKey: event.metaKey,
					altKey: event.altKey
				});
				return;
			case 'ArrowLeft':
				event.preventDefault();
				event.stopPropagation();
				table.moveFocus('left');
				return;
			case 'ArrowRight':
				event.preventDefault();
				event.stopPropagation();
				table.moveFocus('right');
				return;
			case 'PageUp':
			case 'PageDown':
				event.preventDefault();
				event.stopPropagation();
				table.moveFocusByPage(event.key === 'PageUp' ? 'up' : 'down', {
					shiftKey: event.shiftKey,
					ctrlKey: event.ctrlKey,
					metaKey: event.metaKey,
					altKey: event.altKey
				});
				return;
			case 'Home':
				event.preventDefault();
				event.stopPropagation();
				table.moveToRowStart();
				return;
			case 'End':
				event.preventDefault();
				event.stopPropagation();
				table.moveToRowEnd();
				return;
			case 'Enter':
				// A checkbox of a grid selects the row with `Enter`, as with `Space`.
				event.stopPropagation();
				if (event.repeat || isDisabled) return;
				event.preventDefault();
				applySelection(section.section === 'header' ? checkboxState !== 'all' : !isChecked);
				return;
			case ' ':
				event.stopPropagation();
				return;
		}
	}
</script>

{#if isVisible}
	<Checkbox.Root
		{id}
		bind:element={checkboxElement}
		checked={isChecked}
		indeterminate={isIndeterminate}
		disabled={isDisabled}
		onCheckedChange={applySelection}
		{title}
		aria-label={accessibleLabel}
		aria-labelledby={ariaLabelledby}
		data-datagrid-checkbox="true"
		tabindex={tabIndex}
		class={className}
		{...restProps}
		onclick={handleClick}
		onkeydown={handleKeyDown}
		onfocus={handleFocusIn}
		onmousedown={handleMouseDown}
	>
		{@render children?.()}
	</Checkbox.Root>
{/if}
