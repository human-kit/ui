<!-- markdownlint-disable MD010 -->

# DataGrid

## Description

`DataGrid` is a headless data grid primitive with grid-style keyboard navigation, row selection, explicit sortable header triggers, and a composable part-based API.

The datagrid entry point exports the prop types of each public DataGrid part.

These are `DataGridRootProps`, `DataGridColumnProps`, `DataGridHeaderProps`, `DataGridBodyProps`,
`DataGridFooterProps`, `DataGridRowProps`, `DataGridSectionRowProps`, `DataGridColumnHeaderCellProps`, `DataGridSortTriggerProps`,
`DataGridColumnResizerProps`, `DataGridCellProps`, `DataGridEmptyStateProps`, `DataGridCheckboxProps`,
and `DataGridCheckboxIndicatorProps`.

## Anatomy

```svelte
<DataGrid.Root aria-label="Users table">
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="selection">
				<DataGrid.ColumnHeaderCell>
					<DataGrid.Checkbox>
						<DataGrid.CheckboxIndicator>
							<CheckIcon />
						</DataGrid.CheckboxIndicator>
					</DataGrid.Checkbox>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="email" rowHeader>
				<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="group">
				<DataGrid.ColumnHeaderCell>
					<DataGrid.SortTrigger aria-label="Group sort button">
						{#snippet children({ sortDirection })}
							Sort group
							<span class="sr-only">{sortDirection ?? 'not sorted'}</span>
						{/snippet}
					</DataGrid.SortTrigger>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="size" minWidth={120}>
				<DataGrid.ColumnHeaderCell>
					Size
					<DataGrid.ColumnResizer />
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		<DataGrid.Row id="danilo">
			<DataGrid.Cell>
				<DataGrid.Checkbox>
					<DataGrid.CheckboxIndicator>
						<CheckIcon />
					</DataGrid.CheckboxIndicator>
				</DataGrid.Checkbox>
			</DataGrid.Cell>
			<DataGrid.Cell>danilo@example.com</DataGrid.Cell>
			<DataGrid.Cell>Developer</DataGrid.Cell>
		</DataGrid.Row>
		<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
	</DataGrid.Body>

	<DataGrid.Footer>
		<DataGrid.Row>
			<DataGrid.Cell />
			<DataGrid.Cell>Total</DataGrid.Cell>
			<DataGrid.Cell>1 user</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Footer>
</DataGrid.Root>
```

- `DataGrid.Root`
- `DataGrid.Column`
- `DataGrid.Header`
- `DataGrid.Body`
- `DataGrid.EmptyState`
- `DataGrid.Footer`
- `DataGrid.Row`
- `DataGrid.SectionRow`
- `DataGrid.ColumnHeaderCell`
- `DataGrid.SortTrigger`
- `DataGrid.ColumnResizer`
- `DataGrid.Checkbox`
- `DataGrid.CheckboxIndicator`
- `DataGrid.Cell`
- `DataGrid.InteractiveCell`

## Usage guidelines

- Use `DataGrid.Root` as the stateful container for focus, selection, and sorting state.
- Use `keyboardNavigation` to choose how far the roving tab stop reaches into the body: `'grid'` (default) makes every body cell a focus target. The row is also a stop at the edge of its cells. `'row'` makes the row the only one, and `'none'` leaves the body inert. The cell navigation has a cost: one focus registration and one focus state for each cell. A virtualized table does this again for each row that it makes. Use `'row'` when the body is a list, and not a surface where the user works. Use `'none'` only when nothing in the body does an action. The header keeps its own navigation in every mode.
- Use `selectionBehavior="toggle"` to let the user remove the selection of a selected row. Use `selectionBehavior="replace"` to keep a selected row selected when the user presses it again. Use `selectionBehavior="checkbox"` when a press on the row must only do its action. Then only the selection checkbox, `Space` or the select-all shortcut change the selection.
- `DataGrid.Column` is a logical-only wrapper for column metadata; it does not render DOM by itself and should wrap a single `DataGrid.ColumnHeaderCell`.
- Wrap each header cell in `DataGrid.Column` so the table can register stable column metadata.
- Add `DataGrid.ColumnResizer` inside `DataGrid.ColumnHeaderCell` to make the owning `DataGrid.Column` resizable.
- Provide `aria-label` or `aria-labelledby` on `DataGrid.Root`.
- Use `selectedKeys` / `onSelectionChange` for controlled row selection.
- Use `defaultSelectedKeys` for uncontrolled initial row selection.
- Use `sortDescriptor` / `onSortChange` for controlled sorting state.
- Use `defaultSortDescriptor` for uncontrolled initial sort state.
- Use `hiddenColumns` for controlled column visibility when consumers need to show or hide columns without changing the table markup.
- Use `defaultHiddenColumns` for uncontrolled initial column visibility.
- Use `columnWidths` / `onColumnWidthsChange` for controlled column width state. Width specs can be px, `%`, or `fr`.
- Use `defaultColumnWidths` and `DataGrid.Column.defaultWidth` to seed uncontrolled initial widths that can still be resized by the user.
- Use `DataGrid.Column.width` when a column must keep an exact width. A column with a fixed width does not change its width, also with a `DataGrid.ColumnResizer` in it.
- In resizable tables, unspecified columns behave like an implicit `1fr` width before interaction. At the first width change, the component sets each visible column in px. The last column takes the difference, down to its minimum width. After that, the table becomes wider than its container.
- Setting `sortDescriptor` back to `undefined` clears the controlled sort state, matching React Aria DataGrid semantics.
- Set `DataGrid.Column.textValue` when the spoken column label should differ from the column id; `DataGrid.Root` uses it for polite sort announcements.
- Use `DataGrid.EmptyState` inside `DataGrid.Body` instead of conditionally rendering freeform body content.
- Use `DataGrid.Checkbox` when you need explicit selection UI inside cells instead of relying only on row or cell presses.
- Use `DataGrid.CheckboxIndicator` to make your own marks for the checked state and the indeterminate state.
- Use `DataGrid.InteractiveCell` for a body cell that has its own controls. While the focus is on the cell, the grid keyboard operation is the same as in `DataGrid.Cell`. While the focus is on a control in the cell, that control gets the keys and the pointer.
- `DataGrid.Checkbox` auto-hides in header cells unless `selectionMode="multiple"`, and auto-hides everywhere when `selectionMode="none"`.
- A hidden column is not in the grid navigation, not in the column count, and not in the width changes. It keeps its width, thus you can show it again with that width.
- Dedicated utility columns like selection checkboxes should usually set an explicit `width`, `minWidth`, and `maxWidth` on `DataGrid.Column` so sibling resizes do not redistribute their space.
- When `selectionMode` changes to `none`, the component clears any existing row selection internally.
- v1 leaves text selection and `Ctrl+C` behavior browser-native; the table does not implement custom copy handling or force a text-selection policy.
- In `replace` mode, clicking outside the table clears focus but does not clear selection.
- In body rows, pressing `ArrowLeft` before the first cell or `ArrowRight` after the last cell moves focus to the row itself. Repeating that same horizontal arrow loops back into the opposite edge cell of the same row.
- `DataGrid.Checkbox` is the supported interactive control inside table cells for explicit row selection in v1.

## Grouped lists

Use `DataGrid.SectionRow` to show a list in groups. A section row is a full-width header row between the body rows. It has one cell, and that cell covers all the visible columns, also the selection column.

Put the groups and their rows in one `items` array. In the `children` snippet of `DataGrid.Body`, render a `DataGrid.SectionRow` for each group item and a `DataGrid.Row` for each other item. To close a group, remove its rows from `items`.

```svelte
<script lang="ts">
	type Item =
		| { id: string; kind: 'group'; label: string; count: number }
		| { id: string; kind: 'user'; email: string };

	let collapsed = $state(new Set<string>());

	const items = $derived(
		groups.flatMap((group): Item[] => [
			{ id: `group-${group.name}`, kind: 'group', label: group.name, count: group.users.length },
			...(collapsed.has(group.name)
				? []
				: group.users.map((user): Item => ({ id: user.id, kind: 'user', email: user.email })))
		])
	);

	function toggle(name: string) {
		const next = new Set(collapsed);
		if (next.has(name)) next.delete(name);
		else next.add(name);
		collapsed = next;
	}
</script>

<DataGrid.Body {items} isSectionItem={(item) => item.kind === 'group'}>
	{#snippet children(item)}
		{#if item.kind === 'group'}
			<DataGrid.SectionRow
				id={item.id}
				aria-expanded={!collapsed.has(item.label)}
				onAction={() => toggle(item.label)}
			>
				<ChevronIcon />
				{item.label}
				<span>{item.count}</span>
			</DataGrid.SectionRow>
		{:else}
			<DataGrid.Row id={item.id}>
				<DataGrid.Cell>{item.email}</DataGrid.Cell>
			</DataGrid.Row>
		{/if}
	{/snippet}
</DataGrid.Body>
```

- A section row is a row for the keyboard. `ArrowUp` and `ArrowDown` move into it and out of it. Under `keyboardNavigation="grid"` its single cell takes the focus, and `Home`, `End`, `ArrowLeft` and `ArrowRight` keep the focus on that cell. Under `keyboardNavigation="row"` the row takes the focus, as other rows do.
- A section row is not a data row. It has no checkbox, and it is not in the selection. Select-all, the range selection with `Shift`, and the header checkbox do not include it.
- A click, `Enter` or `Space` calls `onAction` of the section row. The table does not call `onRowAction` for a section row.
- A mounted section row tells the table that it is a section row. With a virtualizer, also set `isSectionItem` on `DataGrid.Body`, because the table does not know the section rows that are not mounted.
- With a virtualizer, set `sectionRowHeight` when a section row has a different height from `rowHeight`. This also needs `isSectionItem`. Give the rows the same heights in CSS.
- When the section rows are not all the same height, pass `sectionRowHeight` as a function of the item. The table calls it only for the items that `isSectionItem` accepts.
- The cell is not sticky. In a table with pinned columns, add `sticky left-0` (or a similar class) to the content of the section row to keep it in view.

## Composition contract

- DOM-rendering parts: `DataGrid.Root`, `DataGrid.Header`, `DataGrid.Body`, `DataGrid.Footer`, `DataGrid.Row`, `DataGrid.SectionRow`, `DataGrid.Cell`, `DataGrid.InteractiveCell`, `DataGrid.ColumnHeaderCell`, `DataGrid.ColumnResizer`, `DataGrid.Checkbox`, `DataGrid.CheckboxIndicator`, and `DataGrid.EmptyState` all render DOM.
- Metadata-only part: `DataGrid.Column` does not render its own element. It only registers the public column input for the surrounding header composition.
- Sorting: `DataGrid.SortTrigger` is the public opt-in for sortable columns. Rendering it inside `DataGrid.ColumnHeaderCell` makes the owning `DataGrid.Column` sortable and toggles `DataGrid.Root.sortDescriptor`.
- `DataGrid.SortTrigger.children` can consume a `sortDirection` render state so the trigger button can expose stateful labels or visuals without reading the root descriptor directly.
- Resizing: `DataGrid.ColumnResizer` is the only public opt-in for resizing. Rendering it inside a `DataGrid.ColumnHeaderCell` enables resizing for the owning `DataGrid.Column`.
- Public input types: import the `DataGrid*Props` types you need from `@human-kit/ui/datagrid` or the main package barrel instead of deriving contracts from component internals.
- Internal normalized state: table context stores normalized column metadata internally as `DataGridColumnMetadata`. That metadata is not the public input contract for wrappers or consumers.

## Accessibility

- `DataGrid.Root` renders an interactive `grid` made of `div`s with ARIA roles (`grid`, `rowgroup`, `row`, `columnheader`, `rowheader`, `gridcell`). There are no `table`, `tr`, `td` or `th` elements: style the parts by class, `role` or `data-*` attribute, not by tag.
- Keyboard navigation uses roving `tabindex` across header and body cells.
- Under `keyboardNavigation="row"` the body's roving tab stop sits on the rows: arrows walk rows, `Enter` presses one and `Space` toggles its selection. Focusable content inside body cells becomes a regular tab stop instead, since no roving focus reaches it there.
- A body row can also take the focus when the horizontal navigation goes past the start or the end of the row. If the user continues to push the left key or the right key, the focus goes to the cell at the opposite edge.
- `DataGrid.Checkbox` can receive DOM focus directly while still participating in the table's roving-focus grid.
- First-column body cells become `rowheader` when their associated column has `rowHeader`.
- Disabled rows remain rendered and non-selectable, but are skipped by focus navigation.
- `DataGrid.SortTrigger` renders the trigger button, while the header cell remains the roving-focus target for arrow-key grid navigation.
- Sort changes are mirrored into a polite live region so screen readers announce direction changes more reliably than `aria-sort` alone.
- Column resize handles are keyboard accessible separators. Push `Enter` to start the resize mode. Use the horizontal arrow keys to change the width. Push `Home` for the minimum width, and `End` for the width of the content. Push `Enter` again to leave the resize mode. The focus stays on the handle.

## Layout

The table has no table layout algorithm. Every row is a flex container. Each column has one width rule that its cells match, so the header and the body stay aligned while a column is being dragged.

- A column can have a width from `width`, `defaultWidth`, `columnWidths`, or a resolved `%` / `fr`. Its rule gives `flex: 0 0 auto` and that width to its header cell and to every body cell.
- A column without a width gets `flex: 1 1 0%`. The columns without a width share the remaining space, as in a table with a fixed layout. Without a `minWidth` the floor is `0`, so content overflows the cell instead of growing it.
- A pinned column is `position: sticky`, with the offset of the pinned columns before it. The rows are as wide as the grid, so the sticky range is the whole row.
- `DataGrid.Root` sets `width` and `min-width` on the grid from the same model (`ssrMinDataGridWidth` still reserves the width on the server).
- On the server, an `fr` column gets the same `calc()` rule that the browser writes after it measures the box. The column fills the box at the first paint, and hydration does not move it. A `%` column gets its `minWidth` on the server.
- A body that has a `virtualizer` is as high as all its items and places each mounted row itself: out of flow, at `translateY(offset)`. A row that enters or leaves the window lays out only itself, and the DOM stays in list order.
- Content that would be centered by a table cell (`vertical-align: middle`) needs its own alignment: the cell is a block.
