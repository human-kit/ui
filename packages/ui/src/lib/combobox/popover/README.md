# ComboBox Popover

## API reference

### ComboBox.Popover

Name: `ComboBox.Popover`  
Description: Floating container for combobox options. Internally composes `Popover.Root` and `Popover.Content` in non-modal mode.

| Prop                           | Type                | Default          | Description                                                                |
| ------------------------------ | ------------------- | ---------------- | -------------------------------------------------------------------------- |
| `offset`                       | `number`            | `8`              | Main-axis offset from the combobox trigger.                                |
| `placement`                    | `ExtendedPlacement` | `'bottom-start'` | Preferred floating placement.                                              |
| `shouldFlip`                   | `boolean`           | `true`           | Enables automatic fallback placement when space is limited.                |
| `boundaryElement`              | `Element \| null`   | `null`           | Optional boundary element for positioning constraints.                     |
| `class`                        | `string`            | `''`             | CSS class names for the floating panel.                                    |
| `children`                     | `Snippet`           | `undefined`      | Popover content, typically `ComboBox.List`.                                |
| `nonModal`                     | `boolean`           | `true`           | Deprecated, no effect: the list of a combobox is never modal.              |
| `shouldCloseOnInteractOutside` | `boolean`           | `true`           | Closes when interacting outside the panel.                                 |
| `shouldCloseOnEscape`          | `boolean`           | `true`           | Closes on Escape key press.                                                |
| `shouldCloseOnBlur`            | `boolean`           | `true`           | Closes on focus leaving trigger/content in the combobox interaction model. |

## Notes

- `ComboBox.Popover` accepts each `Popover.Content` prop. It does not accept the props of the controlled open state: `open`, `triggerRef`, and `onOpenChange`.
- The default placement is `bottom-start` to match the combobox input.
- When the viewport is short, a list with `overflow-y: auto` stays inside the padding and the border of its panel. Thus only the list scrolls. Without that style, the panel scrolls.
