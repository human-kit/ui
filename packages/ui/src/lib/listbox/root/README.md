# ListBox Root

## API reference

### ListBox.Root

Name: `ListBox.Root`  
Description: Main listbox state container that manages registration, selection, focus, and keyboard navigation.

| Prop                | Type                                     | Default               | Description                                                  |
| ------------------- | ---------------------------------------- | --------------------- | ------------------------------------------------------------ |
| `selectionBehavior` | `'toggle' \| 'replace'`                  | `'toggle'`            | Selection behavior for already selected options.             |
| `emptyPlaceholder`  | `string \| Snippet`                      | `'No items selected'` | Fallback content when no options are available.              |
| `items`             | `Iterable<T>`                            | `undefined`           | Dynamic source collection for rendering.                     |
| `disabledKeys`      | `Iterable<string \| number>`             | `undefined`           | Option keys that should be disabled.                         |
| `selectionMode`     | `'single' \| 'multiple'`                 | `'single'`            | Selection mode for the listbox.                              |
| `value`             | `Iterable<string \| number>`             | `undefined`           | Controlled selection values.                                 |
| `defaultValue`      | `Iterable<string \| number>`             | `undefined`           | Initial uncontrolled selection values.                       |
| `children`          | `Snippet \| Snippet<[T]>`                | `undefined`           | Static or dynamic option rendering.                          |
| `class`             | `string`                                 | `''`                  | The CSS class names of the root element.                     |
| `id`                | `string`                                 | `undefined`           | DOM id for the listbox element.                              |
| `aria-label`        | `string`                                 | `undefined`           | Accessible label for the listbox.                            |
| `onChange`          | `(value: Set<string \| number>) => void` | `undefined`           | Called when selection changes.                               |
| `closeOnSelect`     | `boolean`                                | `undefined`           | In a `Menu.Content`, closes the menu after a pick.           |
| `loop`              | `boolean`                                | `false`               | Wraps arrow-key navigation from last to first (and back).    |
| `typeahead`         | `boolean`                                | `true`                | Moves focus to the option matching typed characters.         |
| `context`           | `ListBoxContext`                         | `bindable`            | Exposes context via `bind:context` for advanced composition. |
| `element`           | `HTMLElement`                            | `bindable`            | Exposes root element via `bind:element`.                     |

### Context utilities

Name: `context.ts` helpers  
Description: Low-level APIs for creating and consuming listbox state outside visual composition.

| Prop                                            | Type                                              | Default     | Description                                                  |
| ----------------------------------------------- | ------------------------------------------------- | ----------- | ------------------------------------------------------------ |
| `createListBoxContext(options)`                 | `(CreateListBoxContextOptions) => ListBoxContext` | `{}`        | Creates a listbox context with selection and focus behavior. |
| `useListBoxContext()`                           | `() => ListBoxContext`                            | `-`         | Returns context and throws outside `ListBox.Root`.           |
| `CreateListBoxContextOptions.selectionMode`     | `'single' \| 'multiple'`                          | `'single'`  | Initial selection mode.                                      |
| `CreateListBoxContextOptions.selectionBehavior` | `'toggle' \| 'replace'`                           | `'toggle'`  | Initial selection behavior.                                  |
| `CreateListBoxContextOptions.disabledKeys`      | `Iterable<string \| number>`                      | `undefined` | Initial disabled keys.                                       |
| `CreateListBoxContextOptions.initialSelection`  | `Set<string \| number>`                           | `new Set()` | Initial uncontrolled selection set.                          |
| `CreateListBoxContextOptions.onSelectionChange` | `(selection) => void`                             | `undefined` | Callback for selection updates.                              |
