# Field

## Description

`Field` connects a control to its label, its description and its error. The controls of the library take the id, the name and the states from the context, with no spread and no other prop.

## Anatomy

- `Field.Root`
- `Field.Label`
- `Field.Control`
- `Field.Description`
- `Field.Error`

```svelte
<Field.Root name="email" required>
	<Field.Label>Email</Field.Label>
	<Input type="email" />
	<Field.Description>We send the receipt to this address.</Field.Description>
	<Field.Error />
</Field.Root>
```

## Usage guidelines

- Put one control in a field. A second control gets an id of its own, and the label names the first one.
- Put a `CheckboxGroup` or a `RadioGroup` in one field. Give each item its own label.
- Use `Field.Control` for a native element or for a control from other code.
- Do not hide an empty `Field.Error` with `display: none`.
- Give `persistent` to a description that the user needs to correct the value.

## Behavior

- An `id`, a `name`, an `aria-label` or an `aria-labelledby` on the control wins over the one of the field.
- The control is disabled, required or not valid when the control or the field says so.
- The error takes the place of the description, and `aria-describedby` follows it.
- `error` replaces the errors that a `Form.Root` finds.
- A `ComboBox` in a field with a name submits the key of its option.
- A `DateRangePicker` submits `name.start` and `name.end`.

## Accessibility

- The control gets `aria-labelledby`, `aria-describedby`, `aria-invalid`, `required` or `aria-required`, and `disabled`. The HTML from the server has them.
- `Field.Error` is a polite live region that is there before the first error.
- A press on the label moves the focus to the control. It does not open a select.

## API reference

- `Field.Root`: `name?`, `id?`, `error?`, `invalid?`, `required?`, `disabled?`, `validate?`, `messages?`, `element?` (bindable)
- `Field.Label`: `element?` (bindable)
- `Field.Control`: `value?`, `children`
- `Field.Description`: `persistent?: boolean` (`false`), `element?` (bindable)
- `Field.Error`: `children?: Snippet<[errors]>`, `element?` (bindable)
