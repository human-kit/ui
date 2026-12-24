# NavigationMenu List

## API reference

### NavigationMenu.List

Name: `NavigationMenu.List`  
Description: The list of the items (`<ul>`).

| Prop           | Type                               | Default     | Description                                      |
| -------------- | ---------------------------------- | ----------- | ------------------------------------------------ |
| `children`     | `Snippet`                          | `undefined` | The `NavigationMenu.Item` parts.                 |
| `class`        | `string`                           | `undefined` | The CSS class names of the list.                 |
| `element`      | `HTMLUListElement \| null`         | `null`      | The list element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLUListElement>` | `-`         | Other attributes go to the `<ul>`.               |

Data attributes:

- `data-navigation-menu-list`: always present.
- `data-orientation`: `horizontal` or `vertical`.
