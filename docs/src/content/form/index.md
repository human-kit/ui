---
title: Form
description: An accessible form for Svelte. Native and schema validation, errors from a server, focus on the first error, a submitting state and SvelteKit form actions. It works without JavaScript.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import List from './demos/list.svelte';
	import listSource from './demos/list.svelte?highlight';
	import api from './api.json';
</script>

# Form

`Form` is a native form that validates its [fields](/docs/field), shows their errors and moves the focus to the first one. The page needs no other code for a form that is correct without JavaScript.

Try the address `ada@example.com`: the server in this demo knows it.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script>
	import { Field, Form, Input } from '@human-kit/ui';
</script>

<Form.Root onSubmit={({ values }) => save(values)}>
	<Field.Root name="email" required>
		<Field.Label>Email</Field.Label>
		<Input type="email" />
		<Field.Error />
	</Field.Root>
	<Form.Error />
	<button>Save</button>
</Form.Root>
```

- `Form.Root` is the `<form>`. It takes all of the native attributes, such as `action` and `method`.
- `Form.Error` shows the errors that no field shows.

A submit with an error does not reach your `submit` handlers, the same as with the validation of the browser. `onSubmit` gets the values only when all of them are valid.

## Validation

Three rules can apply to a field. The form uses them in this order, and shows the first error.

1. The native constraints of the control, such as `required`, `type="email"`, `minlength` or the `min` of a number field. The messages are in the language of the `LocaleProvider`.
2. The `validate` function of the field. It gets the value and it returns a message. It can be asynchronous.
3. The `schema` of the form.

```svelte
<Field.Root
	name="code"
	required
	messages={{ valueMissing: 'Enter the code from the message.' }}
	validate={async (value, signal) => {
		const response = await fetch(`/codes/${value}`, { signal });
		return response.ok ? null : 'This code is not valid.';
	}}
>
```

Use `messages` for your own text of a native constraint. The `signal` stops a request for a value that changed.

### Schema

`schema` takes a validator from any library that follows [Standard Schema](https://standardschema.dev), such as Zod, Valibot or ArkType. The form adds no dependency.

```svelte
<script>
	import { z } from 'zod';

	const schema = z.object({
		email: z.email(),
		seats: z.coerce.number().min(2)
	});
</script>

<Form.Root {schema} onSubmit={({ values }) => save(values)}>
```

`onSubmit` gets the output of the schema, with its types.

The schema gets the entries of the form, thus each value is a string or a file. Convert the numbers in the schema. If your code holds the values with their types, give them in `values`.

An error goes to the field with the same name. If there is none, it goes to the nearest field above it. The other errors go to `Form.Error`.

### When it validates

A field shows its first error at the submit. Then the form validates it on each change, thus the error goes away when the value is correct.

Use `validateOn="blur"` to validate a field that the user changed when the focus leaves it. Use `validateOn="change"` for each change from the start. `revalidateOn` sets when a field with a result is validated again.

## Server errors

Return the errors from `onSubmit`, by field name. The key `''` is for `Form.Error`.

```ts
async function onSubmit({ values }) {
	const response = await fetch('/api/users', { method: 'POST', body: JSON.stringify(values) });
	if (response.status === 409) return { email: 'This address has an account.' };
	if (!response.ok) return { '': 'The server does not answer. Try again.' };
}
```

You can also give them in `errors`, or call `setErrors` of the `context`. An error from the server goes away when the user changes that value.

## SvelteKit form actions

Give the `enhance` action to the form, and the errors of the form action to `errors`. The form then sends with no page load, and it follows the submitting state.

```svelte
<!-- +page.svelte -->
<script>
	import { enhance } from '$app/forms';
	import { Button, Field, Form, Input } from '@human-kit/ui';
	import { schema } from './schema';

	let { form } = $props();
</script>

<Form.Root method="POST" {enhance} {schema} errors={form?.errors}>
	{#snippet children({ submitting })}
		<Field.Root name="email" required>
			<Field.Label>Email</Field.Label>
			<Input type="email" value={form?.values?.email ?? ''} />
			<Field.Error />
		</Field.Root>
		<Button.Root type="submit" pending={submitting}>Save</Button.Root>
	{/snippet}
</Form.Root>
```

`validateForm` runs the same schema on the server. Import it from `@human-kit/ui/form/schema`, which has no Svelte code.

```ts
// +page.server.ts
import { fail } from '@sveltejs/kit';
import { validateForm } from '@human-kit/ui/form/schema';
import { schema } from './schema';

export const actions = {
	default: async ({ request }) => {
		const { success, values, errors } = await validateForm(schema, await request.formData());
		if (!success) return fail(400, { values, errors });
		await save(values);
	}
};
```

Do not send a password or a file back in `values`.

For your own submit function, call `enhance` with it and call the function of the form in it.

```svelte
<Form.Root
	method="POST"
	enhance={(element, submit) =>
		enhance(element, () => {
			const done = submit();
			return async (options) => {
				await done(options);
				toast('Saved');
			};
		})}
>
```

## Without JavaScript

The HTML from the server is a plain form. The browser validates the native constraints and sends the values to the `action`. The errors of the answer are in the HTML, next to their fields. In that HTML, an error shows only in the field with the same name, or in `Form.Error` with the key `''`.

## Lists

Use a path as the name: `guests[0].email` gives `{ guests: [{ email }] }`. Give a key to the rows. An error then stays with its row when you remove another one.

When you remove a row, its button goes away with the focus. Move the focus to the button of the next row, or to the one that adds a row. If you do not, the focus goes to the page, and a user of the keyboard starts again from the top.

<Demo source={listSource}><List /></Demo>

A name with `[]` at the end always gives a list: `tags[]` gives `{ tags: ['one'] }`. Use it for a `CheckboxGroup`, or for a select with more than one value. Without it, one checked box gives a string and not a list. The name of the error is `tags`.

## Submit and reset

The `children` snippet and `bind:context` give `submitting`, `validating` and `submitted`. A second submit does nothing while the form submits or validates.

Use `pending` of [Button](/docs/button) for the submit button, and not `disabled`. A button that becomes disabled loses the focus.

A `<button type="reset">` puts back the first value of each control, and removes the errors. A button with `formnovalidate` submits with no validation, for example to save a draft.

## Accessibility

- After a submit with errors, the focus goes to the first control that is not valid. A screen reader reads its name and its error.
- The other errors do not speak at the submit. Later, each new error speaks one time.
- When you validate on blur, an error waits for the release of the pointer. Thus a button does not move under a press.
- `Form.Error` is a polite live region, and it comes into view when no field has an error.
- The submit button stays enabled for a form that is not valid. A user can then find what is missing.

## API reference

<ApiReference api={api} />
