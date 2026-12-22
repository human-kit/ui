# MessageList Root

## API reference

### MessageList.Root

Name: `MessageList.Root`  
Description: The state of the list. It is a `<div>` with `position: relative`, thus `MessageList.ScrollToLatest` can float over the viewport.

| Prop           | Type                             | Default     | Description                                                      |
| -------------- | -------------------------------- | ----------- | ---------------------------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | The viewport, and the button that scrolls to the latest message. |
| `context`      | `MessageListContext`             | `undefined` | The state and the actions. Use `bind:context` to read it.        |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                              |
| `style`        | `string`                         | `undefined` | The inline style of the element.                                 |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it.                      |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the element.                              |

`MessageListContext` has these fields. `getMessageListContext()` returns it in a component in the list.

- `atBottom`: the list follows the latest message.
- `unread`: the number of new messages that the user did not see.
- `firstUnreadKey`: the first message that came while the list did not follow, for a "New messages" divider. It stays when the user gets to the end. It goes away when the user sends a message, or when another conversation comes. It moves when new messages come after the user read all of them.
- `firstVisibleKey`: the message at the top edge of the viewport, for a date that stays in view. It changes only when another message gets to the edge. It has no value on the server.
- `scrollToMessage(key, { align, behavior, focus })` and `scrollToLatest({ behavior })`: the actions.

Data attributes:

- `data-message-list-root`: always present.
- `data-at-bottom`: present while the list follows the latest message.
