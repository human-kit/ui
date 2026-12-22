# ScrollArea Corner

## API reference

### ScrollArea.Corner

Name: `ScrollArea.Corner`  
Description: The square between the two scrollbars. It has a size only while the content overflows in the two directions.

| Prop           | Type                             | Default     | Description                                               |
| -------------- | -------------------------------- | ----------- | --------------------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | Content inside the corner.                                |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                       |
| `style`        | `string`                         | `undefined` | The inline style of the element.                          |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it.               |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`. `aria-hidden` is set. |

Data attributes:

- `data-scroll-area-corner`: always present.

The scrollbars leave the square free with or without this part. Use it only to paint the square.
