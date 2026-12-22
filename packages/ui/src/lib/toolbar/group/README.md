# Toolbar Group

## API reference

### Toolbar.Group

Name: `Toolbar.Group`  
Description: A set of related controls in the toolbar. It makes a div with `role="group"`.

| Prop           | Type                             | Default     | Description                                                                       |
| -------------- | -------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| `disabled`     | `boolean`                        | `false`     | Stops the interaction with each item of the group. The items stay focusable.      |
| `aria-label`   | `string`                         | `undefined` | The accessible name. A screen reader reads it when the focus goes into the group. |
| `children`     | `Snippet`                        | `undefined` | The controls of the group.                                                        |
| `class`        | `string`                         | `undefined` | The CSS class names.                                                              |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the group element.                                        |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the group element.                                     |

It shows `data-toolbar-group`, `data-orientation` (the orientation of the toolbar) and `data-disabled`.
