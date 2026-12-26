# Checkbox

## Description

`Checkbox` is a composable tri-state checkbox with separate checked and indeterminate bindings, hidden input form support, and headless indicator rendering.

## Anatomy

- `Checkbox.Root`
- `Checkbox.Indicator`

```svelte
<Checkbox.Root aria-label="Accept terms">
	<Checkbox.Indicator>
		<CheckIcon />
	</Checkbox.Indicator>
</Checkbox.Root>
```

## Usage guidelines

- Use `checked` / `defaultChecked` for the checked state and `indeterminate` / `defaultIndeterminate` for the mixed state.
- `indeterminate` has more importance than `checked`. If both are `true`, the checkbox is indeterminate.
- Use `value` only for form submission through the hidden native input; it does not represent the visual state.
- Wrap the checkbox in a native `<label>` for the simplest accessible labeling pattern.

## API reference

- `Checkbox.Root`
  - `checked?: boolean`
  - `defaultChecked?: boolean`
  - `indeterminate?: boolean`
  - `defaultIndeterminate?: boolean`
  - `onCheckedChange?: (checked: boolean) => void`
  - `onIndeterminateChange?: (indeterminate: boolean) => void`
  - `disabled?: boolean`
  - `readonly?: boolean`
  - `name?: string`
  - `value?: string`
  - `required?: boolean`
- `Checkbox.Indicator`
  - `forceMount?: boolean`

## Accessibility

- `Checkbox.Root` exposes `role="checkbox"` with `aria-checked="true" | "false" | "mixed"`.
- Press `Space` to toggle the checkbox. `Enter` does not toggle it. In a form, it does what it does for a native checkbox. It presses the first submit button. A form with no button and at most one text field is submitted.
- `readonly` keeps the checkbox focusable while preventing state changes.

## Notes

- The first user toggle from the indeterminate state resolves to checked.
- A hidden checkbox input is kept in sync for form integration and `label[for]` support.
