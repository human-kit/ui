# Form

## Description

`Form` is a native form that validates its fields, shows their errors and moves the focus to the first one. It works without JavaScript, and with the form actions of SvelteKit.

## Anatomy

- `Form.Root`
- `Form.Error`

```svelte
<Form.Root {schema} onSubmit={({ values }) => save(values)}>
	<Field.Root name="email" required>
		<Field.Label>Email</Field.Label>
		<Input type="email" />
		<Field.Error />
	</Field.Root>
	<Form.Error />
	<button>Save</button>
</Form.Root>
```

## Usage guidelines

- Use the native constraints first, then `validate` for one field, then `schema` for the values together.
- Return the errors of a server from `onSubmit`, or give them in `errors`.
- Give the `enhance` action of SvelteKit in `enhance`. A Svelte action does not go on a component.
- Use `validateForm` from `@human-kit/ui/form/schema` on the server.
- Do not disable the submit button of a form that is not valid.
- Use a path as the name in a list, for example `items[0].sku`, and give a key to the rows.

## Behavior

- A submit with an error does not reach the other `submit` handlers, the same as with the validation of the browser.
- The form validates on submit, and then on each change of a field that was validated. Set `validateOn` and `revalidateOn` to change this.
- An answer for an old value is dropped. A value that changes during an asynchronous validation is validated again before the submit.
- A second submit does nothing while the form submits or validates.
- An error from a server goes away when the user changes the value.
- A native control in no field keeps the message of the browser.
- A reset puts back the first value of each control and removes the errors.

## Accessibility

- The focus goes to the first control with an error. The errors of the other fields do not speak at the submit.
- `Form.Error` is a polite live region that is there before the first error.
- With `validateOn="blur"`, an error waits for the release of the pointer. Thus a button does not move under a press.

## API reference

- `Form.Root`: `schema?`, `values?`, `errors?`, `validateOn?` (`'submit'`), `revalidateOn?` (`'change'`), `onSubmit?`, `enhance?`, `context?` (bindable), `element?` (bindable)
- `Form.Error`: `children?: Snippet<[errors]>`, `element?` (bindable)
- `validateForm(schema, formData)`: a promise of `{ success, values, errors }`
- `formDataToObject(formData)`: the entries as an object
