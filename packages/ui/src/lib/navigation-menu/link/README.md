# NavigationMenu Link

## API reference

### NavigationMenu.Link

Name: `NavigationMenu.Link`  
Description: A link of the list or of a panel (`<a>`).

| Prop           | Type                        | Default     | Description                                                                                      |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| `active`       | `boolean`                   | `false`     | Marks the link of the page that the user is on, with `aria-current="page"`.                      |
| `closeOnClick` | `boolean`                   | `true`      | Closes the open panel after a press on the link. A press that opens a new tab does not close it. |
| `children`     | `Snippet`                   | `undefined` | The content of the link.                                                                         |
| `class`        | `string`                    | `undefined` | The CSS class names of the link.                                                                 |
| `element`      | `HTMLAnchorElement \| null` | `null`      | The link element. Use `bind:element` to read it.                                                 |
| `...restProps` | `HTMLAnchorAttributes`      | `-`         | Other attributes go to the `<a>`.                                                                |

Data attributes:

- `data-navigation-menu-link`: always present.
- `data-active`: present on the active link.
- `data-pressed`: present while a pointer or `Enter` presses the link.
