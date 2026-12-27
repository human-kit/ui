---
title: Command
description: An accessible command menu for Svelte. A search that puts the best match first, groups, shortcuts, pages, results from a server, and long lists, in a dialog or in the page.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Async from './demos/async.svelte';
	import asyncSource from './demos/async.svelte?highlight';
	import api from './api.json';
</script>

# Command

`Command` lets the user find an action or a page with some letters, and run it. It is a menu for all of an application, in a dialog or in the page.

<Demo source={heroSource}><Hero /></Demo>

To choose a value for a form, use a [ComboBox](/docs/combobox). For a short list of actions on one thing, use a [Menu](/docs/menu).

## Anatomy

```svelte
<script>
	import { Command, Dialog } from '@human-kit/ui';

	const items = [
		{ id: 'new', label: 'New document', group: 'Documents', onAction: create },
		{ id: 'home', label: 'Go to the start page', href: '/' }
	];
</script>

<Command.Root {items} hotkey="Mod+K">
	<Command.Dialog>
		<Command.Trigger>Search</Command.Trigger>
		<Command.Portal>
			<Command.Overlay />
			<Command.Content>
				<Command.Back>Back</Command.Back>
				<Command.Input placeholder="Search" />
				<Dialog.Close>Close</Dialog.Close>
				<Command.List>
					{#snippet children(item)}
						<Command.Item {item} />
					{/snippet}
				</Command.List>
				<Command.Loading />
				<Command.Error />
				<Command.Empty />
			</Command.Content>
		</Command.Portal>
	</Command.Dialog>
</Command.Root>
```

The commands are data. The root filters them, and the snippet of the list draws each one. Put your own fields in an item, such as an icon, and use them in the snippet.

For a menu in the page, use `Command.Root` with no `Command.Dialog`.

`Command.Dialog` is a [Dialog](/docs/dialog), thus its other parts work in it, such as `Dialog.Close`, `Dialog.Title` and `Dialog.Description`.

## Items

| Field         | What it does                                                             |
| ------------- | ------------------------------------------------------------------------ |
| `id`          | A key that no other item has.                                            |
| `label`       | The name, and the first text that the search reads.                      |
| `description` | A second line.                                                           |
| `keywords`    | More words that find the item.                                           |
| `group`       | The group of the item, and its heading.                                  |
| `shortcut`    | Its own shortcut, for example `Mod+Shift+D`.                             |
| `href`        | An address. The row is then a link, and your router follows it.          |
| `onAction`    | Runs when the user chooses the item. The root also has an `onAction`.    |
| `keepOpen`    | Keeps the dialog open after the action.                                  |
| `disabled`    | The user can see the item and cannot run it.                             |
| `items`       | The commands of a page of its own.                                       |
| `load`        | A function that gets the commands of a page of its own from your server. |

## Search

Each word of the query must agree with the label, a keyword, the group or the description. The order of the words, letter case and accents do not count. The first letters of the words also find an item: "nd" finds "New document".

The best match comes first, and its group comes first too. Give your own `filter` for a different order. It returns 0 to hide an item, and a greater number for a better match. `filter={null}` shows all of the items.

In a form, the reset puts back the first query and the first page.

## Pages

An item with `items` or `load` opens a page and does not run. `Command.Back` goes back, and it shows only in such a page. `Backspace` in an empty field does the same, but a held `Backspace` stops at the empty field. The menu then has the same query and the same row as before. With `escape="clear"`, `Escape` goes back too.

Say which page is open: the snippet of the root gives `page`, and its label is a good placeholder for the field. Give the panel a constant height, so it does not jump when the number of rows changes.

## Results from a server

Give `load` to the root. It receives the query and a `signal`. Give the signal to `fetch`: the request stops when the user types more. The menu does not use an answer that comes too late.

```ts
const load = (query, { signal }) =>
	fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal }).then((answer) => answer.json());
```

The rows stay while the next ones are on their way, but they are not active: `Enter` and the arrow keys do not use them. A click on a row still runs it. When the new rows come, the first one is active. In this demo, a search for "x" fails.

If you get the data without `load`, give it in `items`, with `filter={null}` and `loading`. Set `loading` to `true` in `onQueryChange`, before a pause of your own. Until then, the menu cannot know that the rows are old.

<Demo source={asyncSource}><Async /></Demo>

With `items` and `load` together, the results of the server come after your own commands. Your own commands agree with the query, thus they stay active during the search.

## Shortcuts

`hotkey` opens and closes the menu from all of the page. `Mod` is Command on Apple devices, and Control on the others.

`Command.Shortcut` shows the keys with the names that the device of the user has. With `registerShortcuts`, the shortcuts of the items also work while the menu is closed. A shortcut that is only a letter does nothing while the user writes in a field.

## Long lists

With more than 100 rows, the list draws only the rows near the viewport. The rows can have different heights, and you do not give a size. Set `virtualized` to control it.

The list must be the element that scrolls: give it a maximum height and `overflow-y: auto`.

## On a phone

The search field gets the focus in the same event as the press, thus the on-screen keyboard opens. `--command-viewport-height` on `Command.Content` is the height that the keyboard leaves free. A pinch zoom does not change it. Use it for the height, and put the panel at the top. Subtract the margins of the panel from it. If you do not, the last row is below the page on a low screen.

Put a `Dialog.Close` in the panel. With the keyboard open, there is little backdrop to press, and a phone has no `Escape` key. A phone also has no use for the shortcuts: hide `Command.Shortcut` there, for example with `@media (hover: hover) and (pointer: fine)`.

## Accessibility

- The field is a `combobox`, and the list is a `listbox` with named groups. The focus stays in the field, and `aria-activedescendant` tells the active row.
- `ArrowDown` and `ArrowUp` move the active row, and go around the ends. `PageDown` and `PageUp` move ten rows. `Enter` runs the row.
- With `Shift`, `Control`, `Alt` or `Command`, these keys do what they do in a text field and in the browser.
- `Home` and `End` move the cursor in the text.
- One `Escape` closes the dialog. With `escape="clear"`, it first clears the text and goes back a page. A held `Escape` makes only one of these steps.
- The number of results is announced after a pause, in the language of the `LocaleProvider`.
- The focus goes back to the trigger, or to the element that had it when a shortcut opened the menu.
- The shortcut of a row is in `aria-keyshortcuts`. The keys that you see are hidden from a screen reader.

## API reference

<ApiReference api={api} />
