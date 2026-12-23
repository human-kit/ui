# NavigationMenu Viewport

## API reference

### NavigationMenu.Viewport

Name: `NavigationMenu.Viewport`  
Description: One box that shows the open panel, whichever it is. The part writes `left`, `top`, `width` and `height` in pixels, thus a CSS transition can animate them.

| Prop              | Type                             | Default     | Description                                                                                         |
| ----------------- | -------------------------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| `anchor`          | `'trigger' \| 'list'`            | `'trigger'` | What the box goes against: the trigger of the open panel, or the list, where it stays in one place. |
| `placement`       | `ExtendedPlacement`              | `'bottom'`  | The position against the anchor. In a vertical menu, the default is the side of the list.           |
| `offset`          | `number`                         | `8`         | The distance from the anchor, on the main axis.                                                     |
| `shouldFlip`      | `boolean`                        | `true`      | Moves the box to the opposite side when the space is not sufficient.                                |
| `boundaryElement` | `Element \| null`                | `null`      | The element that gives the limits of the position.                                                  |
| `class`           | `string`                         | `undefined` | The CSS class names of the box.                                                                     |
| `element`         | `HTMLDivElement \| null`         | `null`      | The box element. Use `bind:element` to read it.                                                     |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.                                                                 |

Data attributes:

- `data-navigation-menu-viewport`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-state`: `open` or `closed`.
- `data-placement`: the side of the anchor that the box is on.
- `data-entering`: present during the enter animation.
- `data-exiting`: present during the exit animation.
- `data-starting-style`: present for the first painted frame of an enter. A CSS transition starts from the styles that you give it.
- `data-ending-style`: present during the exit. A CSS transition goes to the styles that you give it.

CSS variables:

- `--available-width` and `--available-height`: the space to the edges of the page.
- `--trigger-width`: the width of the anchor.
- `--transform-origin`: the point that a scale animation starts from.
