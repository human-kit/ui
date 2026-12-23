# MessageList Item

## API reference

### MessageList.Item

Name: `MessageList.Item`  
Description: A message. It is an `<article>` with its position in the list. The keyboard moves the focus to it.

| Prop           | Type                          | Default     | Description                                 |
| -------------- | ----------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                     | `undefined` | The content of the message.                 |
| `class`        | `string`                      | `undefined` | The CSS class names of the element.         |
| `style`        | `string`                      | `undefined` | The inline style of the element.            |
| `element`      | `HTMLElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLElement>` | `-`         | Other attributes go to the element.         |

Data attributes:

- `data-message-list-item`: always present.
- `data-own`: present on a message of the user (see `isOwn`).
- `data-streaming`: present on the last message while it grows.
- `data-entering`: present on a message that came live, until its enter animation ends. The first messages, the older ones and a message that comes back into the page do not have it.
- `data-starting-style`: present for the first painted frame of a message that came live. A CSS transition starts from the styles that you give it.
- `data-focused`: present while the message has the focus.
- `data-focus-visible`: present while the message has the focus and the user moves with the keyboard.
