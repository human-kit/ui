# NavigationMenu Trigger

## API reference

### NavigationMenu.Trigger

Name: `NavigationMenu.Trigger`  
Description: The button that opens the panel of its item.

| Prop           | Type                        | Default     | Description                                                                                       |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------------- |
| `disabled`     | `boolean`                   | `false`     | Disables the trigger.                                                                             |
| `children`     | `Snippet`                   | `undefined` | The content of the button.                                                                        |
| `class`        | `string`                    | `undefined` | The CSS class names of the button.                                                                |
| `element`      | `HTMLButtonElement \| null` | `null`      | The button element. Use `bind:element` to read it.                                                |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the `<button>`. The part sets `type`, `aria-expanded` and `aria-controls`. |

Data attributes:

- `data-navigation-menu-trigger`: always present.
- `data-state`: `open` or `closed`.
- `data-hovered`: present while the pointer is on the trigger.
- `data-pressed`: present during a press.
- `data-focused`: present while the trigger has the focus.
- `data-focus-visible`: present while the trigger has the focus from the keyboard.
- `data-disabled`: present while the trigger is disabled.
