# Field Control

## API reference

### Field.Control

Name: `Field.Control`  
Description: Connects a native control, or one from other code, to the field. It makes no element.

| Prop       | Type                                       | Default     | Description                                                          |
| ---------- | ------------------------------------------ | ----------- | -------------------------------------------------------------------- |
| `value`    | `unknown`                                  | `undefined` | The value of a control that has no native `input` event.             |
| `children` | `Snippet<[props: FieldControlAttributes]>` | `-`         | The control. Spread the argument on the element that gets the focus. |

The argument has `id`, `name`, `disabled`, `required`, `aria-labelledby`, `aria-describedby` and `aria-invalid`.
