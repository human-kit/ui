# Command

## Description

`Command` is a searchable menu of commands, in a dialog or in the page. It puts the best match first. It has groups, shortcuts, pages, results from a server, and a virtualized list.

## Anatomy

- `Command.Root`
- `Command.Dialog`
- `Command.Trigger`
- `Command.Portal`
- `Command.Overlay`
- `Command.Content`
- `Command.Back`
- `Command.Input`
- `Dialog.Close`
- `Command.List`
- `Command.Item`
- `Command.Shortcut`
- `Command.Loading`
- `Command.Error`
- `Command.Empty`

```svelte
<Command.Root {items} hotkey="Mod+K">
	<Command.Dialog>
		<Command.Trigger>Search</Command.Trigger>
		<Command.Portal>
			<Command.Overlay />
			<Command.Content>
				<Command.Input />
				<Dialog.Close>Close</Dialog.Close>
				<Command.List>
					{#snippet children(item)}
						<Command.Item {item} />
					{/snippet}
				</Command.List>
				<Command.Empty />
			</Command.Content>
		</Command.Portal>
	</Command.Dialog>
</Command.Root>
```

## Usage guidelines

- Give the commands as data, each with an `id` that no other one has.
- Use `Command.Root` with no `Command.Dialog` for a menu in the page.
- Put a `Dialog.Close` in the panel. A phone has no `Escape` key, and with its keyboard open there is little backdrop to press.
- Give the list a maximum height and `overflow-y: auto`. It must be the element that scrolls.
- Use `ComboBox` for a value of a form, and `Menu` for a short list of actions on one thing.

## Behavior

- Each word of the query must agree with the label, a keyword, the group or the description. The best match is first, with its group.
- The dialog closes before the action runs, thus an action can open a different dialog. `keepOpen` keeps it open.
- The menu starts again each time that the dialog opens: no text, and the first page.
- The reset of a form puts back the first query and the first page.
- `load` runs at the start and for each new query. An old answer is dropped, and the rows stay until the new ones come.
- The rows of an old query are not active: `Enter` and the arrow keys do not use them. With `loading`, no row is active. A click still runs a row.
- With more than 100 rows, only the rows near the viewport are in the page.

## Accessibility

- The field is a `combobox`, and the list is a `listbox` with named groups. The focus stays in the field.
- `ArrowDown`, `ArrowUp`, `PageDown` and `PageUp` move the active row. With a modifier, they stay keys of the text field. `Enter` runs it, once for each press. `Backspace` in an empty field goes back a page, but not while the key is held. `Escape` closes the dialog.
- The number of results is announced after a pause.
- The focus goes to the field in the event of the press. At the close, it goes back to where it was.

## API reference

- `Command.Root`: `items?`, `load?`, `loadDelay?`, `loading?`, `query?` (bindable), `filter?`, `open?` (bindable), `hotkey?`, `registerShortcuts?`, `escape?`, `loop?`, `onQueryChange?`, `onOpenChange?`, `onAction?`
- `Command.List`: `children: Snippet<[item]>`, `heading?`, `groupClass?`, `headingClass?`, `virtualized?`, `element?` (bindable)
- `Command.Item`: `item`, `children?`, `element?` (bindable)
- `Command.Shortcut`: `keys`, `keyClass?`, `children?: Snippet<[labels]>`, `element?` (bindable)
- `Command.Input`, `Back`, `Loading`, `Error`, `Empty`: `children?` (not `Input`), `element?` (bindable)
- `Command.Trigger`, `Portal`, `Overlay`, `Content`: the props of the parts of `Dialog`
- `commandScore(item, query)`: the default filter, for a filter of your own
