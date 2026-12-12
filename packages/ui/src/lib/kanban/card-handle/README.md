# Kanban CardHandle

## API reference

### Kanban.CardHandle

Name: `Kanban.CardHandle`  
Description: The part of a card that starts a drag, for a card with its own controls. It is a `Sortable.Handle` with `role="button"`. A drag from it starts at once, also with a finger.

| Prop           | Type                             | Default     | Description                                              |
| -------------- | -------------------------------- | ----------- | -------------------------------------------------------- |
| `aria-label`   | `string`                         | `localized` | The accessible name. The default is "Move" and the card. |
| `delayTouch`   | `boolean`                        | `false`     | Makes a finger wait for the touch delay on the handle.   |
| `children`     | `Snippet`                        | `undefined` | The content, for example an icon.                        |
| `class`        | `string`                         | `undefined` | The CSS class names of the handle.                       |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the handle element.              |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the handle element.           |

It shows `data-kanban-card-handle` and the data attributes of a `Sortable.Handle`.
