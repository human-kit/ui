# Mention Root

## API reference

### Mention.Root

Name: `Mention.Root`  
Description: The state of the suggestions. It holds the triggers, the query at the caret, the requests to the sources and the keyboard. It makes no element.

| Prop            | Type                                      | Default           | Description                                                     |
| --------------- | ----------------------------------------- | ----------------- | --------------------------------------------------------------- |
| `id`            | `string`                                  | generated         | A stable id for the ARIA ids. Give one on a server.             |
| `triggers`      | `MentionTrigger<T>[]`                     | `[{ char: '@' }]` | The triggers, each with its rules and its suggestions.          |
| `debounce`      | `number`                                  | `150`             | The wait before a function source gets a new query, in ms.      |
| `insertSpace`   | `boolean`                                 | `true`            | Puts a space after an inserted token.                           |
| `loop`          | `boolean`                                 | `true`            | The arrow keys go from one end of the list to the other.        |
| `autoHighlight` | `boolean`                                 | `true`            | Makes the first option active each time the suggestions change. |
| `anchor`        | `'trigger' \| 'caret'`                    | `'trigger'`       | The point that the suggestions open at.                         |
| `disabled`      | `boolean`                                 | `false`           | Stops the suggestions. The field stays editable.                |
| `open`          | `boolean`                                 | `false`           | Tells if the suggestions show. Read it with `bind:open`.        |
| `onSelect`      | `(details: MentionSelectDetails) => void` | `undefined`       | Called after the component inserts a token.                     |
| `onOpenChange`  | `(open: boolean) => void`                 | `undefined`       | Called when the suggestions open or close.                      |
| `onQueryChange` | `(match) => void`                         | `undefined`       | Called when the trigger or the query at the caret changes.      |
| `children`      | `Snippet`                                 | `undefined`       | The field and the popup.                                        |

### Context utilities

`useMentionContext()` gives the `controller`. A custom host connects its `MentionHostAdapter` to it.
