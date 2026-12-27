# Mention

## Description

`Mention` adds suggestions to a text field when the user types a trigger, for example `@` for people or `#` for topics. The user picks an option, and the component puts a token in the text.

The core of the component does not know the field. A host adapter gives it the text before the caret, the rect of the caret, and a function that inserts a token. `Mention.Input` and `Mention.Textarea` are the adapters for the native fields. A rich text editor can connect its own adapter to the same root.

In a native field, a token is plain text: `@Ana Gómez`. The component keeps the range of each token, and it writes the value with a markup: `@[Ana Gómez](user:42)`.

## Anatomy

```svelte
<script>
	import { Mention } from '@human-kit/ui';

	const people = [
		{ id: 'user:42', label: 'Ana Gómez' },
		{ id: 'user:7', label: 'Bruno Díaz' }
	];
	let value = $state('');
</script>

<Mention.Root triggers={[{ char: '@', items: people }]}>
	<div class="relative">
		<Mention.Textarea aria-label="Message" bind:value />
		<Mention.Highlight />
	</div>
	<Mention.Popup>
		<Mention.Loading />
		<Mention.Empty />
		<Mention.List>
			{#snippet children(person)}
				<Mention.Item item={person}>{person.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
```

- `Mention.Root`
- `Mention.Input`
- `Mention.Textarea`
- `Mention.Highlight`
- `Mention.Popup`
- `Mention.List`
- `Mention.Item`
- `Mention.Empty`
- `Mention.Loading`

## Usage guidelines

- Put all of the parts in `Mention.Root`. Use one field: `Mention.Input` or `Mention.Textarea`.
- Give each trigger its `items`. An array is filtered on the client. A function gets the query and can give a promise.
- Give the field an accessible name with `aria-label` or `aria-labelledby`.
- Use `bind:value` on the field to read the value with the markup. Use `serialize` and `parse` together for a different markup.
- Put `Mention.Highlight` behind a field with a transparent background to show the tokens.
- While a function of `items` loads, the options of the query before stay on screen but are not active. `Enter`, `Tab` and the arrow keys do not use them, and a press still picks one. `Enter` does not reach the field, thus it sends no message, and `Tab` does not leave the field. `Escape` closes the list, and then `Enter` and `Tab` work as usual. After a failed request, `Enter` works as usual.
- In a native field, the undo and redo of the browser bring back the tokens with their text. A copy or cut and a paste keep them between mention fields, and so does a drag, but not in WebKit. Other apps get the plain text.
- The history of a field has a limit. After very many edits, an undo gives back the text of an old token, but not its id.
- The clipboard can hold data from a different page, and the component cannot check an id there. Check the ids on your server.
- On a server, give `Mention.Root` a stable `id`. Thus the ARIA ids stay the same.

## Trigger rules

- A trigger counts at the start of the text, or after a space or a punctuation mark. Set `boundary` to change this.
- The query ends at a space, at a line break, or at `maxLength` characters. Set `allowSpaces` for a query with spaces.
- When two triggers match, the one nearest to the caret wins.

## Host adapter

A custom host gives `useMentionContext().controller` an object of the type `MentionHostAdapter`:

- `getTextBeforeCaret()` gives the text from the last boundary to the caret, or `null`.
- `getCaretRect(back)` gives the rect of the position `back` characters before the caret.
- `insertToken({ length, token, suffix })` replaces the query with the token.
- `element` is the editable element.

The host calls `controller.connect(adapter)`. It calls `controller.update()` after each change of the text or the caret, and it gives its `keydown` events to `controller.handleKeydown()`.

`Composer.Mention`, from `@human-kit/ui/composer`, is the adapter of the rich text composer. It inserts each token as an atomic chip.

## Keyboard

- `ArrowDown` and `ArrowUp` move the active option. At the end of the list, they go to the other end.
- `PageDown` and `PageUp` move to the last option and to the first option.
- `Enter` and `Tab` insert the token of the active option.
- `Shift+Enter` adds a new line in a textarea and in `Composer`, and inserts no token. An input has no new line, thus `Shift+Enter` does the same as `Enter` there.
- `Escape` closes the suggestions and keeps the text.
- `Home` and `End` move the caret in the field, as in an editable combobox.

## Accessibility

- While the suggestions show, `Mention.Input` has `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`.
- `Mention.Textarea` keeps its textbox role, because HTML does not let a textarea have the combobox role. It gets the other attributes.
- The DOM focus stays in the field. A press on an option does not move it.
- During an IME composition, the component reads no trigger and uses no key.
