# Toolbar Separator

## API reference

### Toolbar.Separator

Name: `Toolbar.Separator`  
Description: A line between two sets of controls. It is a `Separator` that crosses the toolbar: vertical in a horizontal toolbar, and horizontal in a vertical toolbar.

| Prop           | Type                             | Default     | Description                                           |
| -------------- | -------------------------------- | ----------- | ----------------------------------------------------- |
| `decorative`   | `boolean`                        | `false`     | Makes a visual line only. A screen reader skips it.   |
| `class`        | `string`                         | `undefined` | The CSS class names. The line has no size of its own. |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the separator element.        |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the separator element.     |

It shows `data-toolbar-separator` and `data-orientation` (the direction of the line).
