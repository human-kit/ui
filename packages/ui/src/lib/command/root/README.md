# Command Root

## API reference

### Command.Root

Name: `Command.Root`  
Description: The state of the menu: the commands, the query and the open state. It makes no element.

| Prop                | Type                                                | Default        | Description                                                            |
| ------------------- | --------------------------------------------------- | -------------- | ---------------------------------------------------------------------- |
| `items`             | `CommandItemData[]`                                 | `[]`           | The commands. An item with `items` or `load` opens a page of its own.  |
| `load`              | `(query, { signal }) => Promise<CommandItemData[]>` | `undefined`    | Gets results from a server. They come after the items.                 |
| `loadDelay`         | `number`                                            | `150`          | The milliseconds with no key press before `load` runs again.           |
| `loading`           | `boolean`                                           | `false`        | Shows the loading state, for data that you get outside `load`.         |
| `query`             | `string`                                            | `''`           | The text of the search field. Use `bind:query`.                        |
| `filter`            | `((item, query) => number \| boolean) \| null`      | `commandScore` | The filter and the order of the items. `null` shows them as they are.  |
| `open`              | `boolean`                                           | `false`        | The open state of `Command.Dialog`. Use `bind:open`.                   |
| `hotkey`            | `string`                                            | `undefined`    | The shortcut that opens and closes the menu, for example `Mod+K`.      |
| `registerShortcuts` | `boolean`                                           | `false`        | The shortcuts of the items work while the menu is closed.              |
| `escape`            | `'close' \| 'clear'`                                | `'close'`      | `clear` first clears the text, then goes back a page, and then closes. |
| `loop`              | `boolean`                                           | `true`         | The arrow keys go around the ends.                                     |
| `onQueryChange`     | `(query: string) => void`                           | `undefined`    | The query changed.                                                     |
| `onOpenChange`      | `(open: boolean) => void`                           | `undefined`    | The dialog opened or closed.                                           |
| `onAction`          | `(item: CommandItemData) => void`                   | `undefined`    | The user ran an item. It comes after the `onAction` of the item.       |
| `children`          | `Snippet<[CommandContext]>`                         | `undefined`    | The parts. The snippet receives the state.                             |

### Context utilities

`getCommandContext()` gives the state around a part of your own: `query`, `page`, `count`, `isLoading`, `error`, `isOpen`, `setQuery`, `open`, `close`, `back` and `retry`.
