# MessageList Viewport

## API reference

### MessageList.Viewport

Name: `MessageList.Viewport`  
Description: The element that scrolls, and the messages in it. It is a `role="feed"`.

| Prop               | Type                                | Default     | Description                                                                    |
| ------------------ | ----------------------------------- | ----------- | ------------------------------------------------------------------------------ |
| `items`            | `readonly T[]`                      | `-`         | The messages, from the oldest one to the latest one.                           |
| `children`         | `Snippet<[item: T, index: number]>` | `-`         | The content of a message.                                                      |
| `getItemKey`       | `(item: T) => string \| number`     | the `id`    | The key of a message.                                                          |
| `isOwn`            | `(item: T) => boolean`              | `undefined` | Tells which messages are the ones of the user.                                 |
| `anchor`           | `'end' \| 'start'`                  | `'end'`     | Where a new message of the user goes: to the bottom, or near the top.          |
| `streaming`        | `boolean`                           | `false`     | The last message still grows.                                                  |
| `getAnnouncement`  | `(item: T) => string`               | `undefined` | The text that a screen reader reads for a new message.                         |
| `onReachStart`     | `() => void \| Promise<unknown>`    | `undefined` | Called near the oldest message, to load older ones.                            |
| `onAtBottomChange` | `(atBottom: boolean) => void`       | `undefined` | Called when the list starts or stops to follow the latest message.             |
| `threshold`        | `number`                            | `24`        | The distance from the end in which the list follows, in pixels.                |
| `estimatedHeight`  | `number`                            | an average  | The height of a message with no measure yet, in pixels.                        |
| `overscan`         | `number`                            | `600`       | The distance around the viewport in which messages are in the page, in pixels. |
| `virtualized`      | `boolean`                           | `true`      | Keeps only the messages near the viewport in the page.                         |
| `header`           | `Snippet`                           | `undefined` | Content before the oldest message.                                             |
| `contentClass`     | `string`                            | `undefined` | The CSS class names of the element that holds the messages.                    |
| `class`            | `string`                            | `undefined` | The CSS class names of the element.                                            |
| `style`            | `string`                            | `undefined` | The inline style of the element.                                               |
| `element`          | `HTMLDivElement \| null`            | `undefined` | The element. Use `bind:element` to read it.                                    |
| `...restProps`     | `HTMLAttributes<HTMLDivElement>`    | `-`         | Other attributes go to the element.                                            |

Data attributes:

- `data-message-list-viewport`: always present.
- `data-at-bottom`: present while the list follows the latest message.
- `data-streaming`: present while the last message grows.
- `data-message-list-content`: on the element that holds the messages.
- `data-message-list-row`: on the element that the list measures, one for each message.

The viewport is a `column-reverse` flex container, thus its `scrollTop` is 0 at the end and negative above it. Set `scroll-padding-top` for a space above a message that `scrollToMessage` or `anchor="start"` puts at the top.

While older messages load, the viewport has `overscroll-behavior: contain`: a scroll that gets to the start does not continue in the page. Set `overscroll-behavior` in `style` to change this.
