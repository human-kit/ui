# NavigationMenu Content

## API reference

### NavigationMenu.Content

Name: `NavigationMenu.Content`  
Description: The panel of an item. It goes in the `NavigationMenu.Viewport` when the menu has one, and under its trigger if not.

| Prop              | Type                             | Default          | Description                                                                                                       |
| ----------------- | -------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `forceMount`      | `boolean`                        | `true`           | Keeps the closed panel in the page, thus the HTML of the server has its links.                                    |
| `placement`       | `ExtendedPlacement`              | `'bottom-start'` | The position against the trigger, without a viewport. In a vertical menu, the default is the side of the trigger. |
| `offset`          | `number`                         | `8`              | The distance from the trigger, on the main axis, without a viewport.                                              |
| `shouldFlip`      | `boolean`                        | `true`           | Moves the panel to the opposite side when the space is not sufficient, without a viewport.                        |
| `boundaryElement` | `Element \| null`                | `null`           | The element that gives the limits of the position, without a viewport.                                            |
| `positioning`     | `boolean`                        | `true`           | Set `false` to render the panel in place, also when the menu has a viewport.                                      |
| `children`        | `Snippet`                        | `undefined`      | The links, and any other content.                                                                                 |
| `class`           | `string`                         | `undefined`      | The CSS class names of the panel.                                                                                 |
| `element`         | `HTMLDivElement \| null`         | `null`           | The panel element. Use `bind:element` to read it.                                                                 |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`              | Other attributes go to the `<div>`.                                                                               |

Data attributes:

- `data-navigation-menu-content`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-state`: `open` or `closed`.
- `data-entering`: present during the enter animation.
- `data-exiting`: present during the exit animation.
- `data-starting-style`: present for the first painted frame of an enter. A CSS transition starts from the styles that you give it.
- `data-ending-style`: present during the exit. A CSS transition goes to the styles that you give it.
- `data-switching`: present after the user goes from one open panel to a different one. The new panel has it until it closes, and the old panel while it goes out.
- `data-activation-direction`: `left`, `right`, `up` or `down`, the direction of the move from the panel that was open before. It is absent when the menu opens from the closed state.
- `data-placement`: the side of the trigger that the panel is on, without a viewport.
