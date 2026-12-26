# Menubar Root

## API reference

### Menubar.Root

Name: `Menubar.Root`  
Description: The bar (`role="menubar"`). It holds the value of the open menu, the tab stop, and the keys between the menus.

| Prop           | Type                             | Default        | Description                                                                                                                                                                                                                                 |
| -------------- | -------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`        | `string \| number \| null`       | `undefined`    | The value of the open menu, or `null`. Use `bind:value`.                                                                                                                                                                                    |
| `defaultValue` | `string \| number \| null`       | `null`         | The value of the menu that is open at the start.                                                                                                                                                                                            |
| `onChange`     | `(value, details) => void`       | `undefined`    | Runs before the open menu changes. `details` has `reason`, `event`, `cancel()` and `isCanceled`. A move from one menu to a different one is one call. The reason `history` is a close because the user goes back or forward in the browser. |
| `orientation`  | `'horizontal' \| 'vertical'`     | `'horizontal'` | The axis of the bar.                                                                                                                                                                                                                        |
| `loop`         | `boolean`                        | `true`         | The arrow keys go from the last menu to the first one, and from the first to the last.                                                                                                                                                      |
| `disabled`     | `boolean`                        | `false`        | Disables all of the menus.                                                                                                                                                                                                                  |
| `children`     | `Snippet`                        | `undefined`    | The `Menubar.Menu` parts.                                                                                                                                                                                                                   |
| `class`        | `string`                         | `undefined`    | The CSS class names of the bar.                                                                                                                                                                                                             |
| `element`      | `HTMLDivElement \| null`         | `null`         | The bar element. Use `bind:element` to read it.                                                                                                                                                                                             |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`            | Other attributes go to the `<div>`. `role` and `aria-orientation` are set.                                                                                                                                                                  |

Data attributes:

- `data-menubar-root`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-state`: `open` while a menu is open, or `closed`.
- `data-disabled`: present while the bar is disabled.
