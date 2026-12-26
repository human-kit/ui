# Composer Toolbar

## API reference

### Composer.Toolbar

Name: `Composer.Toolbar`  
Description: A `div` with `role="toolbar"` and a roving tab stop. The arrow keys move the focus between its controls, and `Home` and `End` go to the ends. In a right-to-left page, the left arrow goes to the next control.

| Prop           | Type                             | Default        | Description                                                |
| -------------- | -------------------------------- | -------------- | ---------------------------------------------------------- |
| `aria-label`   | `string`                         | `undefined`    | The accessible name of the toolbar.                        |
| `orientation`  | `'horizontal' \| 'vertical'`     | `'horizontal'` | The direction of the arrow keys.                           |
| `loop`         | `boolean`                        | `true`         | Whether the focus goes from the last control to the first. |
| `element`      | `HTMLDivElement \| null`         | `null`         | The element. Bindable.                                     |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`            | Other attributes of the element.                           |

Data attributes: `data-composer-toolbar`, `data-orientation`, `data-disabled`.
