# Menubar Trigger

## API reference

### Menubar.Trigger

Name: `Menubar.Trigger`  
Description: The name of a menu in the bar. It is a button with `role="menuitem"`, and it opens the menu.

| Prop           | Type                        | Default     | Description                                                                                                                           |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `textValue`    | `string`                    | `undefined` | The text for the typeahead of the bar. Without it, the component uses the text content.                                               |
| `children`     | `Snippet`                   | `undefined` | The content of the trigger.                                                                                                           |
| `class`        | `string`                    | `undefined` | The CSS class names of the trigger.                                                                                                   |
| `element`      | `HTMLButtonElement \| null` | `null`      | The trigger element. Use `bind:element` to read it.                                                                                   |
| `...restProps` | `HTMLButtonAttributes`      | `-`         | Other attributes go to the button. `role`, `tabindex`, `aria-haspopup` and `aria-expanded` are set. Set `disabled` on `Menubar.Menu`. |

Data attributes:

- `data-menubar-trigger`: always present.
- `data-state`: `open` while its menu is open, or `closed`.
- `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible` and `data-disabled`: the state of the button, as on `Button.Root`. `data-pressed` is also present while the menu is open.
