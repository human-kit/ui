# Autocomplete

## Description

`Autocomplete` is a list that the user always sees and can filter: a search input above a
`ListBox`. When the user types, the component filters the items locally. The arrow keys
move a virtual focus through the list with `aria-activedescendant`, and the DOM focus
stays in the input. A `ComboBox` has a popover and an open state. An `Autocomplete` has
**neither**.

The inner list holds the selection. Put `selectionMode`, `value`, `defaultValue`, and `onChange` on `Autocomplete.List`, like a plain `ListBox`. The Autocomplete controls only the search text, the filter, and the virtual focus.

## Usage guidelines

- Wrap all parts in `Autocomplete.Root`.
- Put selection props (`selectionMode`, `value`, `defaultValue`, `onChange`) on
  `Autocomplete.List`.
- In a `Menu.Content`, the Autocomplete is a searchable menu: the input gets the focus when
  the panel opens, and a pick closes the menu. Set `closeOnSelect={false}` on
  `Autocomplete.List` to keep the menu open.
- Use controlled `inputValue` + `onInputChange` on `Autocomplete.Root` only when
  you need external state (e.g. server-side/async filtering). Set `filter={null}`
  to disable local filtering when results come pre-filtered from a backend.
- With results from a server, set `pending` in `onInputChange`, before a pause of your own. While
  it is `true`, the rows of an older text are not active: `Enter` and the arrow keys do not use
  them. A click still selects a row. If a request fails, remove the old rows.
- Only `pending` set to `false` ends the wait. A row that was there at the change of the text stays
  inactive until then. If there were rows at the change, `autoHighlight` highlights no row until
  the wait ends.
- While `pending` stays `true`, the component cannot know that rows are for an older text. Drop the
  answer of an old request.
- Provide an accessible label on `Autocomplete.Input` (`aria-label` or
  `aria-labelledby`).
- Render `Autocomplete.Empty` for the "no results" state and `Autocomplete.Status`
  to announce the result count to screen readers.
- Provide a stable `id` on `Autocomplete.Root` in SSR environments to keep ARIA
  ids deterministic.

## Anatomy

```svelte
<Autocomplete.Root aria-label="Fruits">
	<Autocomplete.Input aria-label="Search fruits" placeholder="Search…" />
	<Autocomplete.Status />
	<Autocomplete.List selectionMode="single" bind:value>
		<Autocomplete.Item id="apple">
			Apple
			<Autocomplete.ItemIndicator />
		</Autocomplete.Item>
		<Autocomplete.Item id="banana">
			Banana
			<Autocomplete.ItemIndicator />
		</Autocomplete.Item>
		<Autocomplete.Empty />
	</Autocomplete.List>
</Autocomplete.Root>
```

- `Autocomplete.Root`
- `Autocomplete.Input`
- `Autocomplete.List`
- `Autocomplete.Item`
- `Autocomplete.ItemIndicator`
- `Autocomplete.Empty`
- `Autocomplete.Status`

## Long lists

For thousands of items, give the array to the root and a `virtualizer` to the list. The
root filters the array itself, because an item that is not rendered cannot hide itself.
The keys walk the filtered array, so they reach rows that are not in the DOM. Every row has
the same height, and the list is the element that scrolls.

```svelte
<Autocomplete.Root items={patients} aria-label="Patients">
	<Autocomplete.Input aria-label="Search patients" />
	<Autocomplete.List virtualizer={{ rowHeight: 24 }} class="max-h-60 overflow-y-auto">
		{#snippet children(patient)}
			<Autocomplete.Item id={patient.id} textValue={patient.name}>{patient.name}</Autocomplete.Item>
		{/snippet}
		{#snippet empty()}
			<Autocomplete.Empty>No patients found</Autocomplete.Empty>
		{/snippet}
	</Autocomplete.List>
</Autocomplete.Root>
```

`getItemKey` and `getItemText` on the root read the key and the text of an item. Use them
when these are not its `id` and its `textValue`, `label` or `name`.

## Keyboard

- `ArrowDown` / `ArrowUp` — move the virtual focus through results.
- `PageDown` / `PageUp` — jump by a page of results.
- `Enter` — select the highlighted item, once for each press.
- `Escape` — clear the query.

An arrow with `Shift`, `Ctrl`, `Alt`, or `Meta` is for the text of the input.

## Accessibility

- The input is a `role="searchbox"` with `aria-controls` pointing to the list and
  `aria-activedescendant` pointing to the highlighted item. There is no
  `aria-expanded`/`aria-haspopup` because there is no popup.
- The list is a `role="listbox"`; items are `role="option"`.
- `Autocomplete.Status` is a visually-hidden `aria-live="polite"` region.
