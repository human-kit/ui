---
title: Field
description: A form field for Svelte. It connects the label, the hint, the error and the states to any control, with no id and no spread, and it works with server rendering.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Controls from './demos/controls.svelte';
	import controlsSource from './demos/controls.svelte?highlight';
	import api from './api.json';
</script>

# Field

`Field` connects a control to its label, its description and its error. The control takes the id, the name and the states from the field. You write no `id`, no `for` and no `aria-describedby`.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script>
	import { Field, Input } from '@human-kit/ui';
</script>

<Field.Root name="email" required>
	<Field.Label>Email</Field.Label>
	<Input type="email" />
	<Field.Description>We send the receipt to this address.</Field.Description>
	<Field.Error />
</Field.Root>
```

- `Field.Root` holds the name of the value and the states.
- `Field.Label` is the name of the control. A press on it moves the focus to the control.
- `Field.Description` is a hint.
- `Field.Error` is what is wrong with the value.
- `Field.Control` connects a control that is not from this library.

The field shows an error that you give in `error`. Put the field in a [Form](/docs/form) for the validation.

## Controls

Put one control of the library in the field, as it is. These controls take the field: `Input`, `TextArea`, `NumberField`, `SearchField`, `Select`, `ComboBox`, `Autocomplete`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Slider`, `PinInput`, `Rating`, `ColorPicker`, `DatePicker`, `DateRangePicker`, `TimePicker` and `TransferList`.

<Demo source={controlsSource}><Controls /></Demo>

The control keeps its own props. An `id`, a `name`, an `aria-label` or an `aria-labelledby` on the control wins over the one of the field. The control is disabled, required or not valid when the control or the field says so.

A `<form>` with no `Form.Root` refuses a submit while a required field is empty. `CheckboxGroup`, `Rating` and `TransferList` are different: they only tell a screen reader that they are required, and `Form.Root` does the check.

`Autocomplete` is a text input with suggestions, thus the field submits its text, also when an option of the list is selected. The selection of the list is not the value of the field. Use `ComboBox` when the form needs the id of an option.

A `DateRangePicker` submits two values. In a field with the name `stay`, they are `stay.start` and `stay.end`. A `ComboBox` submits the key of its option, and not the text.

Give each checkbox or radio in a group its own label. The label of the field is the name of the group.

## Other controls

Use `Field.Control` for a native element, or for a control from other code. Spread the props on the element that gets the focus.

```svelte
<Field.Root name="country" required>
	<Field.Label>Country</Field.Label>
	<Field.Control>
		{#snippet children(props)}
			<select {...props}>
				<option value="">Choose a country</option>
				<option value="co">Colombia</option>
			</select>
		{/snippet}
	</Field.Control>
	<Field.Error />
</Field.Root>
```

A control that sends no native `input` event does not tell the field about a change. Give its value to `Field.Control`.

```svelte
<Field.Control value={content}>
	{#snippet children(props)}
		<MyEditor bind:content {...props} />
	{/snippet}
</Field.Control>
```

## Description and error

The error takes the place of the description. Thus the page does not move, and a screen reader reads only one text. Give `persistent` to a description that the user needs to correct the value.

`Field.Error` shows the first error. Use its snippet to show all of them.

```svelte
<Field.Error>
	{#snippet children(errors)}
		{#each errors as error (error)}<p>{error}</p>{/each}
	{/snippet}
</Field.Error>
```

`Field.Error` is always in the page, and it is empty when there is no error. Do not hide the empty element with `display: none`. A screen reader then does not speak the first error.

## Accessibility

- All of the controls get their name with `aria-labelledby`. The label also has `for` when the control is a labelable element. A group has no `for`.
- `aria-describedby` points at the description or at the error, and never at a part that is not there. Your own `aria-describedby` stays in front.
- The control gets `aria-invalid`, `required` or `aria-required`, and `disabled`.
- `Field.Error` is a polite live region.
- The names are in the HTML from the server.
- A press on the label of a select moves the focus to the trigger, and does not open the list.

## API reference

<ApiReference api={api} />
