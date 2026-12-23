# PreviewCard Content

## API reference

### PreviewCard.Content

Name: `PreviewCard.Content`  
Description: The card. It is in a portal, and it is in the page only while it is open. Its content must also be in the page of the link, because a touch does not open the card.

| Prop              | Type                              | Default     | Description                                                                         |
| ----------------- | --------------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| `placement`       | `ExtendedPlacement`               | `'bottom'`  | The position against the link.                                                      |
| `offset`          | `number`                          | `8`         | The distance from the link, on the main axis.                                       |
| `shouldFlip`      | `boolean`                         | `true`      | Moves the card to the opposite side when the space is not sufficient.               |
| `boundaryElement` | `Element \| null`                 | `null`      | The element that gives the limits of the position.                                  |
| `children`        | `Snippet<[{ payload: Payload }]>` | `undefined` | The content of the card. The snippet gets the `payload` of the link that opened it. |
| `class`           | `string`                          | `undefined` | The CSS class names of the card.                                                    |
| `element`         | `HTMLDivElement \| null`          | `null`      | The card element. Use `bind:element` to read it.                                    |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>`  | `-`         | Other attributes go to the `<div>`.                                                 |

Data attributes:

- `data-preview-card-content`: always present.
- `data-state`: `open` or `closed`.
- `data-placement`: the side of the link that the card is on.
- `data-entering`: present during the enter animation.
- `data-exiting`: present during the exit animation.
- `data-starting-style`: present for the first painted frame. A CSS transition starts from its styles.
- `data-ending-style`: present during the exit. A CSS transition goes to its styles.
- `data-instant`: present when one card takes the place of another one, on the two cards. Remove the motion under it.
- `data-switching`: present after the open card goes from one link to a different one, until it closes.

CSS variables:

- `--available-width` and `--available-height`: the space to the edges of the page.
- `--trigger-width`: the width of the link.
- `--transform-origin`: the point that a scale animation starts from.
