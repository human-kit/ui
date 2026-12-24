# NavigationMenu Root

## API reference

### NavigationMenu.Root

Name: `NavigationMenu.Root`  
Description: The navigation (`<nav>`), or a `<div>` in the panel of a different menu. It holds the value of the open item, the hover intent and the keys.

| Prop           | Type                                                                                 | Default        | Description                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------- |
| `value`        | `string \| number \| null`                                                           | `undefined`    | The value of the item with the open panel, or `null`. Use `bind:value`.                                       |
| `defaultValue` | `string \| number \| null`                                                           | `null`         | The value of the item that is open at the start.                                                              |
| `onChange`     | `(value: NavigationMenuValue \| null, details: NavigationMenuChangeDetails) => void` | `undefined`    | Called before the open panel changes. `details.reason` is the cause, and `details.cancel()` stops the change. |
| `orientation`  | `'horizontal' \| 'vertical'`                                                         | `'horizontal'` | The axis of the list. In a vertical list, the panels open at the side.                                        |
| `openOnHover`  | `boolean`                                                                            | `true`         | Opens a panel when the pointer goes over its trigger. A press always opens it.                                |
| `delay`        | `number`                                                                             | `100`          | The milliseconds that the pointer must stay on a trigger before the first panel opens.                        |
| `closeDelay`   | `number`                                                                             | `200`          | The milliseconds between the moment that the pointer leaves the menu and the close.                           |
| `children`     | `Snippet`                                                                            | `undefined`    | The List, and an optional Indicator and Viewport.                                                             |
| `class`        | `string`                                                                             | `undefined`    | The CSS class names of the element.                                                                           |
| `element`      | `HTMLElement \| null`                                                                | `null`         | The element. Use `bind:element` to read it.                                                                   |
| `...restProps` | `HTMLAttributes<HTMLElement>`                                                        | `-`            | Other attributes go to the element.                                                                           |

The values of `details.reason` are `trigger-press`, `hover`, `hover-out`, `link-press`, `outside-press`, `escape-key`, `focus-out` and `history`. The last one is for a user who goes back or forward in the browser.

Data attributes:

- `data-navigation-menu-root`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-state`: `open` while a panel is open, or `closed`.
