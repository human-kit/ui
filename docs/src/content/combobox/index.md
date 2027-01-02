---
title: ComboBox
description: An accessible combination of text input, popover, and listbox with single and multiple selection, keyboard-first interaction, and async pending states.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Tags from './demos/tags.svelte';
	import tagsSource from './demos/tags.svelte?highlight';
	import Modes from './demos/modes.svelte';
	import modesSource from './demos/modes.svelte?highlight';
	import api from './api.json';
</script>

# ComboBox

A ComboBox puts a text input, a popover, and a listbox together in one accessible selection pattern. It permits one selection or more than one selection. You can control its state, or you can let the component control it. The keyboard operates all of it, and the component has a pending state for asynchronous data.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`ComboBox.Root` holds the open state, the input text, the selection, and the filter. You assemble the other parts inside it as you want. `ComboBox.Clear` and `ComboBox.Trigger` are optional, and they never take the focus from the input.

```svelte
<script>
	import { ComboBox } from '@human-kit/ui';
</script>

<ComboBox.Root>
	<ComboBox.Input />
	<ComboBox.Clear />
	<ComboBox.Trigger />
	<ComboBox.Popover>
		<ComboBox.List>
			<ComboBox.Item id="1">Option 1</ComboBox.Item>
			<ComboBox.Empty>No results</ComboBox.Empty>
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>
```

## Filter

The component filters the items. Give all of the items to `ComboBox.List`, and do not filter them in your own code. When the list opens on a selection, the component shows all of the items again, thus the user can select a different one.

Do not filter the items with `inputValue`. After a selection, that text is the name of the selected item. A filter with that text leaves only the selected item in the list.

- To compare the text in a different way, give `ComboBox.Root` a `filter` function.
- To highlight the first match while the user types, set `autoHighlight`. The `Enter` key then selects that match. The component does not highlight a disabled item, or an action item that the filter does not touch.
- To show a text while there is no match, put a `ComboBox.Empty` after the items. It accepts a `class`. The `emptyPlaceholder` prop of `ComboBox.List` also accepts a string or a snippet. In a list with a `virtualizer`, put the `ComboBox.Empty` in that snippet.

### Remote data

Filter the items yourself only when a server does the search. Set `filter={null}` to stop the local filter. Send the request from `onInputChange`. The component calls it for the text that the user types, and not for the name of a selected item. After a selection, clear the search. Thus the next open shows all of the items.

Set `pending` while the results are on their way. The rows of the older text stay on the screen, but they are not active: `Enter` and the arrow keys do not use them. A click still selects a row. When the results come, `autoHighlight` highlights the first one. Set `pending` in `onInputChange`, or in an effect that follows it, and not after a pause of your own. The component cannot know of a request that did not start.

Only `pending` set to `false` ends the wait. Rows that come before then are usable with the keys, but a row that was there at the change of the text is not. If you start a next page in the same task as the answer, the component does not see the answer. An item with `onAction`, such as "Create …", is never old, also when it is a result. The keys use it. But `autoHighlight` does not highlight it while you wait. If there were rows at the change, `autoHighlight` highlights no row until the wait ends. While `pending` stays `true`, the component cannot know that rows are for an older text: drop the answer of an old request.

If a request fails, remove the old rows. When `pending` is `false`, the rows on the screen are the results of the text.

```svelte
<script>
	import { ComboBox } from '@human-kit/ui';

	let query = $state('');
	// The query that the cities answer.
	let answered = $state(null);
	let cities = $state([]);

	$effect(() => {
		const text = query;
		const request = new AbortController();
		const answer = (results) => {
			if (request.signal.aborted) return;
			cities = results;
			answered = text;
		};
		fetch(`/api/cities?q=${encodeURIComponent(text)}`, { signal: request.signal })
			.then((response) => response.json())
			.then(answer, () => answer([]));
		return () => request.abort();
	});
</script>

<ComboBox.Root
	filter={null}
	pending={answered !== query}
	onInputChange={(text) => (query = text)}
	onChange={() => (query = '')}
>
	<ComboBox.Input aria-label="City" />
	<ComboBox.Popover>
		<ComboBox.List>
			{#each cities as city (city.id)}
				<ComboBox.Item id={city.id} textValue={city.name}>{city.name}</ComboBox.Item>
			{/each}
			<ComboBox.Empty>No cities found</ComboBox.Empty>
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>
```

## A value at the start

The options are not in the DOM while the list is closed. Give the array of the items to `items` on `ComboBox.Root`, thus the component has the name of a value that is selected at the start. The input shows that name, or each tag shows it, on the server too. Without `items`, the input stays empty and a tag shows the id, until the list opens one time.

Each item needs an id in `id` or `value`, and a name in `textValue`, `name` or `label`.

## Tags for more than one selection

Set `selectionMode="multiple"`, and show the selected values with `ComboBox.Tags`, `ComboBox.Tag`, and `ComboBox.TagRemove`. The popover stays open after each selection. If the input is empty, the `Backspace` key removes the last tag.

`Left Arrow` at the start of the text goes to the tags. In a right-to-left page, it is `Right Arrow`. On a tag, the arrow keys, `Home` and `End` go to a different tag, and `Backspace` or `Delete` removes it. `Escape` goes out of the tag only, thus a dialog around the field stays open. A read-only `ComboBox` keeps its tags. A screen reader hears the name of each removed tag.

<Demo source={tagsSource}><Tags /></Demo>

## Open modes

The `trigger` prop controls when the popover opens. With `"focus"`, the popover opens when the input gets the focus. With `"input"`, the popover opens when the user starts to type. With `"press"` (the default), the popover opens when the user pushes the input or `ComboBox.Trigger`. In all modes, the popover also opens when the user types, and `ComboBox.Trigger` always opens it. Change the mode below, then open the field again to see the difference.

<Demo source={modesSource}><Modes /></Demo>

## Pending state

Set `pending` on `ComboBox.Root` to show the state of an asynchronous request. The root gets `data-pending`, and the trigger button and the clear button stop their operation. The input stays editable, thus the user can change the query. With `filter={null}`, the rows of an older text are not active. See [Remote data](#remote-data).

## Usage guidelines

- Put all of the parts in `ComboBox.Root`.
- Use the controlled props (`value`, `inputValue`, and `open`) only when your own code must hold the state.
- Let the component filter the items. Filter them yourself only when a server does the search.
- Use `pending` on `ComboBox.Root` to show the state of an asynchronous request on the root. The other parts stay under your control.
- In new code, use `ComboBox.Trigger`. `ComboBox.Button` is still available, but only for compatibility.
- Use `ComboBox.Clear` when you want a control that removes the input text and the selected value together.
- In the multiple mode, use `ComboBox.Tags`, `ComboBox.Tag`, and `ComboBox.TagRemove` to show the selected values.
- Select `trigger="focus"`, `trigger="input"`, or `trigger="press"` for the open behavior that you want.
- On a server, give the root a stable `id`. Thus the ARIA ids stay the same.

## Accessibility

- `ComboBox.Input` has `role="combobox"` with `aria-autocomplete="list"`, `aria-haspopup="listbox"`, and `aria-expanded`. Its `aria-controls` attribute points at the list.
- The DOM focus stays in the input. The arrow keys move a virtual focus through the options with `aria-activedescendant`.
- The list has `role="listbox"`. Each option has `role="option"` with `aria-selected`.
- The `Enter` key selects the option with the virtual focus. The `Escape` key closes the popover. When the user types, the component filters the list.
- A pointer at rest does not move the virtual focus when the list opens under it, or when the keyboard scrolls the list. The next move or press of the pointer gives the virtual focus to the option under it.
- When the viewport is short, a list with `overflow-y: auto` stays inside the padding and the border of its panel. Thus only the list scrolls. Without that style, the panel scrolls.
- A press outside the input and the list closes the list. The list is not modal, thus the press also activates the element under it, for example a submit button.
- If there is no label that the user sees, give `ComboBox.Root` or `ComboBox.Input` an `aria-label` or an `aria-labelledby` attribute.

## API reference

<ApiReference api={api} />
