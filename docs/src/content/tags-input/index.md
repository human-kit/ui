---
title: TagsInput
description: A text field that makes tags from free text, with delimiters, paste, validation, edit in place, keyboard navigation, forms, and suggestions from a ComboBox.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Validation from './demos/validation.svelte';
	import validationSource from './demos/validation.svelte?highlight';
	import Suggestions from './demos/suggestions.svelte';
	import suggestionsSource from './demos/suggestions.svelte?highlight';
	import api from './api.json';
</script>

# TagsInput

`TagsInput` is a text field that makes tags from the text of the user, such as labels, email addresses or keywords. The tags do not come from a list.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`TagsInput.Root` holds the tags. `TagsInput.Control` is the box that looks like the field, and a press on its empty space goes to the text field. `TagsInput.Tags` gives each tag to its snippet.

```svelte
<script>
	import { TagsInput } from '@human-kit/ui';
</script>

<TagsInput.Root>
	<TagsInput.Label>Labels</TagsInput.Label>
	<TagsInput.Control>
		<TagsInput.Tags>
			{#snippet children({ item })}
				<TagsInput.Tag>
					{item.label}
					<TagsInput.TagRemove />
				</TagsInput.Tag>
			{/snippet}
		</TagsInput.Tags>
		<TagsInput.Input />
		<TagsInput.Clear />
	</TagsInput.Control>
</TagsInput.Root>
```

## Add tags

- `Enter` makes a tag. With an empty text field, `Enter` submits the form.
- A comma makes a tag too. Use `delimiters` for other characters, for example `[',', ' ']`.
- A paste with delimiters or line breaks makes many tags. A list from a spreadsheet works.
- Set `addOnBlur` to make a tag from the typed text when the focus leaves the field.
- `normalize` changes each text before the checks, for example to lower case.

The component does not use the keys of an input method editor (IME), such as the one for Japanese.

## Undo

`onChange` gets the new list and the details of the change: the `reason`, the tags in `added` and `removed`, and all of the `previous` tags. To undo a change, write `previous` back. The first demo does this for `TagsInput.Clear`.

```svelte
<TagsInput.Root bind:value onChange={(_, { previous }) => (last = previous)}>…</TagsInput.Root>
<button onclick={() => (value = last)}>Undo</button>
```

## Checks

A tag that is already in the list is not accepted, unless you set `allowDuplicates`. `max` is the largest number of tags. `validate` is a regular expression, or a function that returns `true`, `false` or a message.

The check for a duplicate compares the exact text: `Design` and `design` are two tags, and so are `ano` and `año`. To keep only one of two tags that are almost the same, change each text with `normalize`, or refuse it with `validate`. This function ignores the case, but not the accents:

```js
function validate(tag, tags) {
	const same = tags.some((other) => !other.localeCompare(tag, undefined, { sensitivity: 'accent' }));
	return !same || `${tag} is already in the list`;
}
```

When the field does not accept a typed text, the text stays there and the user can correct it. The snippet of `TagsInput.Root` gets the `rejection`, with a `message` in the language of `LocaleProvider`, or in English without it.

After a paste, only the correct tags stay. The `message` of the `rejection` names the texts that did not go in, and `onReject` gives you each of them.

If the focus leaves the edit of a tag and the new text is not correct, the tag keeps its old text. The `rejection` says why.

In this demo, the user can also change a tag: a double click on it, or `Enter` when the arrow keys are on it.

<Demo source={validationSource}><Validation /></Demo>

## Suggestions

Put a `ComboBox` around `TagsInput.Input`, and give `add` to its `onChange`. The snippet of `TagsInput.Input` has the `props` for `ComboBox.Input`. The user can choose an option, or type a text that is not in the list.

<Demo source={suggestionsSource}><Suggestions /></Demo>

An [Autocomplete](/docs/autocomplete) works in the same way: give `add` to the `onChange` of `Autocomplete.List`.

## When to use it

When the user can choose only from a list, use a [ComboBox](/docs/combobox) with `selectionMode="multiple"`. It has the same tags, and it keeps the ids of the options.

## Forms

- With `name`, the form submits one entry for each tag.
- With `required`, the browser asks for a tag. A text that is not a tag yet is not sufficient.
- A form reset puts back `defaultValue`.
- In a [Field](/docs/field), the text field gets the label, the description, the error and the states of the field. The form gets the `name` of the field.

## Styles

- `TagsInput.Tag` shows `data-focused` while the arrow keys are on it, and `data-editing` during an edit. `editClass` styles the edit field.
- `TagsInput.Tag` shows `data-duplicate` when the field did not accept a second tag with the same text. The mark goes away when the text changes. If the user tries again, an animation on the mark starts again.
- `TagsInput.Tag` shows `data-starting-style` and `data-ending-style` for a CSS transition. For a keyframe animation, it shows `data-entering` while it comes in and `data-exiting` while it goes out. A tag stays on the page until its CSS transition or animation ends. The value does not have the tag any more in that time, and the user cannot use it. The tags of the first render do not come in.
- `TagsInput.Root` and `TagsInput.Control` show `data-focus-within`, `data-focus-visible`, `data-invalid`, `data-disabled`, `data-readonly` and `data-empty`.
- `TagsInput.Root` shows `data-rejected` with the reason: `duplicate`, `max` or `invalid`.
- To put the tags and the text field on the same lines, set `display: contents` on `TagsInput.Tags` and `flex-wrap` on `TagsInput.Control`.
- On a phone, a large touch area of `TagsInput.TagRemove` can get to the middle of a short tag, and a tap there removes it. Give the text of the tag a minimum width.
- During an edit, the tag does not have its `TagsInput.TagRemove`. Give the tag a minimum height, thus it does not get smaller.

## Keyboard

- `Enter` or a delimiter: makes a tag.
- `Backspace` in an empty text field: removes the last tag. If you hold the key to empty the text field, the tags stay.
- `Left Arrow` at the start of the text: goes to the last tag. In a right-to-left page, it is `Right Arrow`.
- `Left Arrow`, `Right Arrow`, `Home` and `End` on a tag: go to a different tag.
- `Backspace` or `Delete` on a tag: removes it.
- `Enter` or `F2` on a tag: starts the edit, with `editable`. `Enter` ends it, and `Escape` cancels it.
- `Escape` on a tag: goes back to the text field.

`TagsInput.Root` uses `Enter`, `Backspace`, `Delete`, `F2`, `Escape`, `Home`, `End` and the arrow keys for the tags. An `onkeydown` on `TagsInput.Input` does not get a key that the root uses, but `onkeydowncapture` on `TagsInput.Root` gets all of the keys.

## Accessibility

- The tags are a list with a name. The focus stays in the text field, and `aria-activedescendant` points at the tag that the arrow keys are on.
- The component announces each tag that it adds, changes, removes or does not accept.
- The text field has `aria-invalid` while its text is not correct.
- The names and the messages are in the language of `LocaleProvider`, or in English without it.

## API reference

<ApiReference api={api} />
