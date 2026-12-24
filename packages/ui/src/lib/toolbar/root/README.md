# Toolbar Root

## API reference

### Toolbar.Root

Name: `Toolbar.Root`  
Description: The toolbar. It makes a div with `role="toolbar"`, and it holds one tab stop for all of the controls in it.

| Prop              | Type                             | Default        | Description                                                               |
| ----------------- | -------------------------------- | -------------- | ------------------------------------------------------------------------- |
| `orientation`     | `'horizontal' \| 'vertical'`     | `'horizontal'` | The direction of the toolbar. It sets the arrow keys that move the focus. |
| `loop`            | `boolean`                        | `true`         | Moves the focus from the last item to the first item, and the opposite.   |
| `disabled`        | `boolean`                        | `false`        | Stops the interaction with each item. The items stay focusable.           |
| `aria-label`      | `string`                         | `undefined`    | The accessible name of the toolbar.                                       |
| `aria-labelledby` | `string`                         | `undefined`    | The id of the element that gives the toolbar its name.                    |
| `children`        | `Snippet`                        | `undefined`    | The controls, as they are.                                                |
| `class`           | `string`                         | `undefined`    | The CSS class names.                                                      |
| `element`         | `HTMLDivElement \| null`         | `null`         | A bindable reference to the toolbar element.                              |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`            | The other attributes go to the toolbar element.                           |

It shows `data-toolbar-root`, `data-orientation` and `data-disabled`.
