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

`MessageListContext` has `atBottom`, `unread`, `scrollToMessage(key, { align, behavior, focus })` and `scrollToLatest({ behavior })`. `getMessageListContext()` returns it in a component in the list.

Data attributes:

- `data-message-list-root`: always present.
- `data-at-bottom`: present while the list follows the latest message.
