# Composer Content

## API reference

### Composer.Content

Name: `Composer.Content`  
Description: The editable element. It makes a `div` with `role="textbox"` and `aria-multiline="true"`, and the editor mounts on it. On the server it holds the document, and it is editable when the composer is: the editor keeps the text typed before it mounts.

| Prop              | Type                             | Default     | Description                             |
| ----------------- | -------------------------------- | ----------- | --------------------------------------- |
| `aria-label`      | `string`                         | `undefined` | The accessible name of the textbox.     |
| `aria-labelledby` | `string`                         | `undefined` | The id of the element that labels it.   |
| `class`           | `string`                         | `undefined` | Classes, after the `ProseMirror` class. |
| `style`           | `string`                         | `undefined` | Styles, after `white-space: pre-wrap`.  |
| `element`         | `HTMLDivElement \| null`         | `null`      | The element. Bindable.                  |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes of the element.        |

Data attributes: `data-composer-content`, `data-empty`, `data-focused`, `data-disabled`, `data-readonly`. The empty paragraph of an empty document has `data-placeholder`.

## Scroll

- After a change by the user, the editor scrolls the caret into view. The composer then scrolls the end of `Composer.Root` into view too, such as a line of tools below the text. It uses the smallest distance, with no animation.
- The same occurs when an on-screen keyboard opens.
- The caret wins when both do not fit. A new `value`, a selection or a scroll by the user moves nothing.
- Give the element a `max-height` and `overflow-y: auto` to make a long text scroll inside.
