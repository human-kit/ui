# ComboBox

## Description

`ComboBox` combines text input, popover, and listbox behavior into a single accessible selection pattern. It supports single and multiple selection, controlled and uncontrolled state, keyboard-first interaction, and async pending states.

## Usage guidelines

- Wrap all parts in `ComboBox.Root`.
- Use controlled props (`value`, `inputValue`, `open`) only when external state management is needed.
- Use `pending` on `ComboBox.Root` to expose async loading state on the root while keeping the rest of the composition under your control.
- Prefer `ComboBox.Trigger` in new code. `ComboBox.Button` remains available as a compatibility alias.
- Use `ComboBox.Clear` when you want a control that removes the input text and the selected value together.
- Let the component filter the items. Do not filter them with `inputValue`: after a selection, that text is the name of the selected item. For a search on a server, set `filter={null}` and use `onInputChange`.
- Give `items` to `ComboBox.Root` when the field starts with a value. The options are not in the DOM while the list is closed. Thus the input and the tags read the name from `items`.
- With `filter={null}`, set `pending` in `onInputChange`, before a pause of your own. While it is `true`, the rows of an older text are not active: `Enter` and the arrow keys do not use them. A click still selects a row. If a request fails, remove the old rows.
- Only `pending` set to `false` ends the wait. A row that was there at the change of the text stays inactive until then. An item with `onAction`, such as "Create …", is never old, also when it is a result. The keys use it. But `autoHighlight` does not highlight it while you wait. If there were rows at the change, `autoHighlight` highlights no row until the wait ends.
- While `pending` stays `true`, the component cannot know that rows are for an older text. Drop the answer of an old request.
- Set `autoHighlight` to highlight the first enabled match while the user types. The `Enter` key then selects it.
- One press of `Enter` does one thing. A key that stays down does not select again.
- Use `ComboBox.Empty` in the list for the "no results" state. It accepts a `class`, and `emptyPlaceholder` of the list does not.
- Provide a stable `id` in SSR environments to keep ARIA ids deterministic.
- Render `ComboBox.Tags`, `ComboBox.Tag`, and `ComboBox.TagRemove` in multiple mode to expose selected values.
- Use `ComboBox.Status` to announce the number of the results to a screen reader when the filter changes. It is a hidden `aria-live="polite"` region. `LocaleProvider` localizes the default message, and the `formatMessage` prop replaces it. The region announces only while the popover is open.
- Choose `trigger="focus"`, `trigger="input"`, or `trigger="press"` based on your opening behavior requirements.

## Anatomy

Import the component and compose its parts:

```svelte
<ComboBox.Root>
	<ComboBox.Input />
	<ComboBox.Clear />
	<ComboBox.Trigger />
	<ComboBox.Status />
	<ComboBox.Popover>
		<ComboBox.List>
			<ComboBox.Item id="1">Option 1</ComboBox.Item>
			<ComboBox.Empty>No results</ComboBox.Empty>
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>
```

- `ComboBox.Root`
- `ComboBox.Input`
- `ComboBox.Trigger`
- `ComboBox.Button`
- `ComboBox.Clear`
- `ComboBox.Popover`
- `ComboBox.List`
- `ComboBox.Item`
- `ComboBox.ItemIndicator`
- `ComboBox.Empty`
- `ComboBox.Status`
- `ComboBox.Tags`
- `ComboBox.Tag`
- `ComboBox.TagRemove`
