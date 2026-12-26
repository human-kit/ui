# TagsInput

## Description

`TagsInput` is a text field that makes tags from the text of the user, such as labels, email addresses or keywords. The tags do not come from a list, but you can add suggestions with a `ComboBox`.

## Anatomy

```svelte
<TagsInput.Root bind:value={tags}>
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
		<TagsInput.Input placeholder="Add a label" />
		<TagsInput.Clear />
	</TagsInput.Control>
</TagsInput.Root>
```

- `TagsInput.Root`
- `TagsInput.Label`
- `TagsInput.Control`: optional.
- `TagsInput.Tags`
- `TagsInput.Tag`
- `TagsInput.TagRemove`: optional.
- `TagsInput.Input`
- `TagsInput.Clear`: optional.

## Usage guidelines

- When the user can choose only from a list, use a `ComboBox` with `selectionMode="multiple"`.
- In a `Field`, put no `TagsInput.Label`: use `Field.Label`. The field gives the name and the states to `TagsInput.Root`.
- For suggestions, put a `ComboBox` around `TagsInput.Input`, and give `add` to its `onChange`. The snippet of `TagsInput.Input` gives you the `props` for `ComboBox.Input`.
- Show `rejection.message` near the field. The user then knows why a text did not become a tag. After a paste, the message also names the texts that did not go in.
- The check for a duplicate compares the exact text. To ignore the case or the accents, use `normalize` or `validate`.
- Set `addOnBlur` when the user can forget the `Enter` key, for example in a form with many fields.
- `TagsInput.Root` uses `Enter`, `Backspace`, `Delete`, `F2`, `Escape`, `Home`, `End` and the arrow keys for the tags. An `onkeydown` on `TagsInput.Input` does not get a key that the root uses, but `onkeydowncapture` on `TagsInput.Root` gets all of the keys.

## Accessibility

- The tags are a list with a name. The focus stays in the text field, and `aria-activedescendant` points at the tag that the arrow keys are on.
- The component announces each tag that it adds, changes, removes or does not accept.
- The text field has `aria-invalid` while its text is not correct.
- The buttons to remove tags are not in the tab order, because the keys do the same operation in the text field.
- The names and the messages are in the language of `LocaleProvider`, or in English without it.
