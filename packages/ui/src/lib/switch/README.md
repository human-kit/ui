# Switch

## Description

`Switch` is a composable boolean switch with controlled and uncontrolled checked state, hidden input form support, and a headless thumb part for custom styling.

## Anatomy

- `Switch.Root`
- `Switch.Thumb`

```svelte
<Switch.Root aria-label="Enable notifications">
	<Switch.Thumb />
</Switch.Root>
```

## Usage guidelines

- Use `checked` / `defaultChecked` for the switch state.
- Use `onCheckedChange` to react to user-driven state changes.
- Use `value` only for form submission through the hidden native input; it does not represent the visual state.
- Wrap the switch in a native `<label>` for the simplest accessible labeling pattern.

## API reference

- `Switch.Root`
  - `checked?: boolean`
  - `defaultChecked?: boolean`
  - `onCheckedChange?: (checked: boolean) => void`
  - `disabled?: boolean`
  - `readonly?: boolean`
  - `name?: string`
  - `value?: string`
  - `form?: string`
  - `required?: boolean`
- `Switch.Thumb`

## Accessibility

- `Switch.Root` exposes `role="switch"` with `aria-checked="true" | "false"`.
- Press `Space` or `Enter` to toggle the switch. In a form, `Enter` toggles it and does not submit the form.
- `readonly` keeps the switch focusable while preventing state changes.

## Notes

- A hidden checkbox input is kept in sync for form integration and `label[for]` support.
