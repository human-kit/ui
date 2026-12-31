# ScrollArea Thumb

## API reference

### ScrollArea.Thumb

Name: `ScrollArea.Thumb`  
Description: The part of the track that shows where the content is. The user drags it to scroll.

| Prop           | Type                             | Default     | Description                                 |
| -------------- | -------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | Content inside the thumb.                   |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.         |
| `style`        | `string`                         | `undefined` | The inline style of the element.            |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.         |

Data attributes:

- `data-scroll-area-thumb`: always present.
- `data-orientation`, `data-visible`, `data-hovered`, `data-scrolling`, `data-dragging`: the same as on the scrollbar.

The component sets the length of the thumb and its `translate` property. `transform` is free for your styles.
