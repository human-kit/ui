import type { DataGridContext, DataGridSelectionKey } from '../root/context.svelte.js';
import { handleDataGridBodyKeydown } from './handle-body-keydown.js';

// What a body cell used to do from handlers of its own. The grid listens once, resolves the cell
// from the event target and runs the same code, so a cell no longer pays for four listeners.

function getInteraction(event: MouseEvent | KeyboardEvent) {
	return {
		shiftKey: event.shiftKey,
		ctrlKey: event.ctrlKey,
		metaKey: event.metaKey,
		altKey: event.altKey
	};
}

// An interactive cell hosts its own controls, so it answers only what lands on the cell itself.
function resolveBodyCell(table: DataGridContext, event: Event) {
	const handle = table.findCellHandle(event.target);
	if (!handle || handle.row.section !== 'body') return undefined;
	if (handle.interactive && event.target !== handle.element) return undefined;
	return handle;
}

export function handleCellClick(table: DataGridContext, event: MouseEvent) {
	const handle = resolveBodyCell(table, event);
	if (!handle) return;
	const { row } = handle;
	if (table.isRowDisabled(row.rowId as DataGridSelectionKey | undefined, row.isDisabled)) return;

	// A pointer press moves focus to whatever the current mode can focus, so the keyboard carries
	// on from where the pointer left off.
	if (table.keyboardNavigation === 'grid') {
		table.focusCellByKey(handle.key);
	} else if (table.keyboardNavigation === 'row') {
		table.focusRowByToken(row.rowToken, 'start');
	}
	table.pressRow(
		row.rowId as DataGridSelectionKey | undefined,
		'pointer',
		getInteraction(event),
		row.isDisabled
	);
}

export function handleCellKeydown(table: DataGridContext, event: KeyboardEvent) {
	if (table.keyboardNavigation !== 'grid') return;
	const handle = resolveBodyCell(table, event);
	if (!handle) return;
	if (handle.interactive && event.defaultPrevented) return;
	const { row } = handle;
	const id = row.rowId as DataGridSelectionKey | undefined;
	handleDataGridBodyKeydown({
		event,
		table,
		focusTarget: handle.element,
		isDisabled: table.isRowDisabled(id, row.isDisabled),
		onHome: () => table.moveToRowStart(),
		onEnd: () => table.moveToRowEnd(),
		onEnter: () => table.pressRow(id, 'keyboard-enter', getInteraction(event), row.isDisabled),
		onSpace: () => table.pressRow(id, 'keyboard-space', getInteraction(event), row.isDisabled)
	});
}

// `focusin` bubbles where `focus` does not, so the target is checked: a control inside the cell
// that takes the focus is not the cell taking it.
export function handleCellFocus(table: DataGridContext, event: FocusEvent) {
	if (table.keyboardNavigation !== 'grid') return;
	const handle = table.findCellHandle(event.target);
	if (!handle || handle.element !== event.target || handle.row.section !== 'body') return;
	const { row } = handle;
	if (table.isRowDisabled(row.rowId as DataGridSelectionKey | undefined, row.isDisabled)) return;
	table.setFocusedCell(handle.key);
}
