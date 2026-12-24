# NavigationMenu Item

## API reference

### NavigationMenu.Item

Name: `NavigationMenu.Item`  
Description: One entry of the list (`<li>`): a link, or a trigger with its panel.

| Prop           | Type                    | Default     | Description                                                                            |
| -------------- | ----------------------- | ----------- | -------------------------------------------------------------------------------------- |
| `value`        | `string \| number`      | generated   | The value of this item in the menu.                                                    |
| `children`     | `Snippet`               | `undefined` | A `NavigationMenu.Link`, or a `NavigationMenu.Trigger` and a `NavigationMenu.Content`. |
| `class`        | `string`                | `undefined` | The CSS class names of the item.                                                       |
| `element`      | `HTMLLIElement \| null` | `null`      | The item element. Use `bind:element` to read it.                                       |
| `...restProps` | `HTMLLiAttributes`      | `-`         | Other attributes go to the `<li>`.                                                     |

Data attributes:

- `data-navigation-menu-item`: always present.
- `data-state`: `open` while the panel of the item is open, or `closed`.
