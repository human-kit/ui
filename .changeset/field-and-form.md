---
'@human-kit/ui': minor
---

Add `Field` and `Form`.

- `Field` connects a control to its label, its description and its error. Its parts are `Root`, `Label`, `Control`, `Description` and `Error`. The controls of the library take the id, the name, the states and the error from the context, with no spread. `Field.Control` does the same for a native control or one from other code.
- `Form` validates the fields with the native constraints, a `validate` function and any Standard Schema validator. It moves the focus to the first error, shows the errors of a server by field name, and has a submitting state, a reset and lists. It works without JavaScript and with the form actions of SvelteKit.
- `@human-kit/ui/form/schema` has `validateForm` and `formDataToObject` for the server, with no Svelte code.
- A disabled `PinInput`, `Rating` or `ColorPicker` does not submit its value, the same as a native control.
