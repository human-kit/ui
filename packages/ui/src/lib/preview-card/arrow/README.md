# PreviewCard Arrow

## API reference

### PreviewCard.Arrow

Name: `PreviewCard.Arrow`  
Description: The mark of the card toward the link. The card moves it along the edge that faces the link, with `left` or `top`.

| Prop           | Type                              | Default     | Description                                                        |
| -------------- | --------------------------------- | ----------- | ------------------------------------------------------------------ |
| `children`     | `Snippet`                         | `undefined` | The shape, such as an SVG. Without it, use the CSS of the element. |
| `class`        | `string`                          | `undefined` | The CSS class names of the arrow.                                  |
| `element`      | `HTMLSpanElement \| null`         | `null`      | The arrow element. Use `bind:element` to read it.                  |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`. The part sets `aria-hidden`.  |

Data attributes:

- `data-preview-card-arrow`: always present.
- `data-placement`: the side of the link that the card is on.
