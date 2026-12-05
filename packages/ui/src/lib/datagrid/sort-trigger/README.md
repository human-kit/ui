<!-- markdownlint-disable MD024 -->

# DataGrid.SortTrigger

## API reference

### DataGrid.SortTrigger

Name: `DataGrid.SortTrigger`
Description: Button trigger that makes the owning `DataGrid.Column` sortable. It must be composed inside `DataGrid.ColumnHeaderCell`.

Public prop type: `DataGridSortTriggerProps`

| Prop           | Type                                                   | Default     | Description                                                                       |
| -------------- | ------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------- |
| `children`     | `Snippet<[DataGridSortTriggerRenderState]> \| Snippet` | `undefined` | The content of the button. The snippet receives the current `sortDirection`.      |
| `class`        | `string`                                               | `''`        | CSS class names for the button.                                                   |
| `...restProps` | `HTMLButtonAttributes`                                 | `-`         | Additional native button attributes, excluding reserved trigger button semantics. |

## Usage notes

- `DataGrid.SortTrigger` must be used inside `DataGrid.ColumnHeaderCell`.
- Rendering `DataGrid.SortTrigger` inside `DataGrid.ColumnHeaderCell` is enough to make the owning `DataGrid.Column` sortable.
- The trigger resolves the active column from `DataGrid.Column` context. It does not accept a separate `columnId` prop.
- `DataGrid.SortTrigger` renders the actual button and wires sorting behavior plus sort-state data attributes onto it.
- `children` can read the current `sortDirection` render state to adjust labels or icons without reaching into `DataGrid.Root.sortDescriptor`.
- The header cell remains the roving-focus target for arrow-key grid navigation; use `Tab` to move into the trigger button.
- Use separate controls for secondary header actions such as filter popovers or menus.

```svelte
<DataGrid.Column id="group" textValue="Group">
	<DataGrid.ColumnHeaderCell>
		<DataGrid.SortTrigger
			class="inline-flex items-center gap-2 rounded-sm"
			aria-label="Group sort button"
		>
			{#snippet children({ sortDirection })}
				<span>Sort group</span>
				<SortIcon data-direction={sortDirection} />
			{/snippet}
		</DataGrid.SortTrigger>
	</DataGrid.ColumnHeaderCell>
</DataGrid.Column>
```
