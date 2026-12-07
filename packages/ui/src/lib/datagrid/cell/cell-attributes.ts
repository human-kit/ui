import type { DataGridColumnLayoutEntry, DataGridRowContext } from '../root/context.svelte.js';

type CellAttributeInput = {
	row: DataGridRowContext;
	column: DataGridColumnLayoutEntry | undefined;
	isBody: boolean;
	/** `DataGrid.Root`'s `selectionUnavailableDescriptionId`. */
	selectionUnavailableDescriptionId: string;
	/** Tabindex (0 none, 1 = -1, 2 = 0), focused (4) and focus-visible (8) as one number. */
	focusState: number;
	/** The width of a cell that stands in for several columns, from the grid's column variables. */
	spanStyle: string | undefined;
	className: unknown;
	/** The consumer's `style`, which the cell's own declarations come after. */
	style: string | null | undefined;
};

export type CellAttributes = Record<string, unknown>;

/**
 * The attributes of a cell, with only the ones that have a value. The cell spreads them next to
 * the consumer's own props, which makes Svelte walk every key on each update, and for a key
 * without a value that walk asks the element (`hasAttribute`). Most cells have a handful.
 */
export function cellAttributes(input: CellAttributeInput): CellAttributes {
	const { row, column, isBody, focusState } = input;
	const state = row.rowState;
	const attributes: CellAttributes = {};

	if (input.spanStyle !== undefined) {
		if (input.className) attributes.class = input.className;
		attributes['aria-hidden'] = true;
		attributes.style = input.style ? `${input.style}; ${input.spanStyle}` : input.spanStyle;
		return attributes;
	}

	const role = row.section === 'footer' ? undefined : isBody ? column?.role : 'gridcell';
	if (role) attributes.role = role;
	if (input.className) attributes.class = input.className;
	if (focusState & 3) attributes.tabindex = (focusState & 3) === 2 ? 0 : -1;

	const visibleColumnIndex = column?.visibleColumnIndex ?? -1;
	if (column?.isHidden) attributes['aria-hidden'] = true;
	// A cell without a role (the footer) does not take `aria-colindex`: axe aria-allowed-attr.
	else if (role && visibleColumnIndex >= 0) attributes['aria-colindex'] = visibleColumnIndex + 1;
	if (state.isSelectionUnavailable) {
		attributes['aria-describedby'] = input.selectionUnavailableDescriptionId;
		attributes['data-selection-disabled'] = 'true';
	}
	if (isBody && state.isAriaDisabled) attributes['aria-disabled'] = true;
	if (focusState & 4) attributes['data-focused'] = 'true';
	if (focusState & 8) attributes['data-focus-visible'] = 'true';
	if (isBody && state.isActionable) attributes['data-actionable'] = 'true';
	if (isBody && state.isSelected) attributes['data-row-selected'] = 'true';
	if (state.isAriaDisabled) attributes['data-disabled'] = true;
	if (visibleColumnIndex >= 0) attributes['data-column-index'] = visibleColumnIndex;
	if (column?.token !== undefined) attributes['data-column-token'] = column.token;

	// The consumer's declarations come first so these win, as the `style:` directives did.
	let style = 'box-sizing: border-box';
	const pin = column?.pin;
	if (pin) {
		attributes['data-pinned'] = pin.side;
		if (pin.isEdge) attributes['data-pin-edge'] = 'true';
		style += '; position: sticky; z-index: 1';
		if (pin.side === 'left') style += `; inset-inline-start: ${pin.offset}px`;
		if (pin.side === 'right') style += `; inset-inline-end: ${pin.offset}px`;
	}
	if (column?.isHidden) style += '; display: none';
	attributes.style = input.style ? `${input.style}; ${style}` : style;
	return attributes;
}
