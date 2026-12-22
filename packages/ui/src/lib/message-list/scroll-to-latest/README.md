# MessageList ScrollToLatest

## API reference

### MessageList.ScrollToLatest

Name: `MessageList.ScrollToLatest`  
Description: A button that scrolls to the latest message. It is in the page only while the list does not follow the latest message.

| Prop           | Type                            | Default     | Description                                                       |
| -------------- | ------------------------------- | ----------- | ----------------------------------------------------------------- |
| `children`     | `Snippet<[{ unread: number }]>` | `undefined` | The content of the button. It gets the number of unread messages. |
| `class`        | `string`                        | `undefined` | The CSS class names of the element.                               |
| `style`        | `string`                        | `undefined` | The inline style of the element.                                  |
| `element`      | `HTMLButtonElement \| null`     | `undefined` | The button. Use `bind:element` to read it.                        |
| `...restProps` | `HTMLButtonAttributes`          | `-`         | Other attributes go to the `<button>`. `type` is set.             |

Data attributes:

- `data-message-list-scroll-to-latest`: always present.
- `data-unread`: the number of new messages that the user did not see. It is not present for 0.
- `data-entering`, `data-exiting`: present while the enter or the exit animation plays.

The button stays in the page until its exit animation ends. It is `inert` while it leaves, thus it takes no focus and no clicks. When it goes and it has the focus, the focus goes to the viewport. An `onclick` that calls `preventDefault()` stops the scroll.
