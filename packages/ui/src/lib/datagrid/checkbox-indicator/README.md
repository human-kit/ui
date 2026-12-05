# DataGrid.CheckboxIndicator

## API reference

### Indicator Part

Name: `DataGrid.CheckboxIndicator`
Description: Headless presence wrapper for indicator content inside `DataGrid.Checkbox`. It renders when the checkbox is checked or indeterminate.

Public prop type: `DataGridCheckboxIndicatorProps`

| Prop           | Type                              | Default     | Description                                                                     |
| -------------- | --------------------------------- | ----------- | ------------------------------------------------------------------------------- |
| `forceMount`   | `boolean`                         | `false`     | Keeps the indicator mounted while hidden when the checkbox is unchecked.        |
| `children`     | `Snippet`                         | `undefined` | Rendered indicator content, such as a check icon or dash icon.                  |
| `class`        | `string`                          | `''`        | The CSS class names of the indicator container.                                 |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Additional native attributes forwarded to the composed checkbox indicator span. |

## Usage notes

- Use `DataGrid.CheckboxIndicator` inside `DataGrid.Checkbox`.
- The part is headless and unstyled.
- It mirrors the visibility behavior of `Checkbox.Indicator` and renders for checked and indeterminate states.

```svelte
<DataGrid.Checkbox class="inline-flex h-5 w-5 items-center justify-center rounded border">
	<DataGrid.CheckboxIndicator>
		<CheckIcon class="h-3.5 w-3.5" />
	</DataGrid.CheckboxIndicator>
</DataGrid.Checkbox>
```
