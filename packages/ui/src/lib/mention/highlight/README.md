# Mention Highlight

## API reference

### Mention.Highlight

Name: `Mention.Highlight`  
Description: A copy of the text of the field with an element around each token. Screen readers do not read it. It follows the scroll of the field.

| Prop           | Type                              | Default  | Description                                                                                        |
| -------------- | --------------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `token`        | `Snippet<[MentionRange, string]>` | a `span` | Makes a token. It gets the range and the text.                                                     |
| `syncStyles`   | `boolean`                         | `true`   | Copies the text layout and the size of the field. The server HTML hides the layer until this copy. |
| `element`      | `HTMLDivElement \| null`          | `null`   | The layer element. Use `bind:element`.                                                             |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`  | `-`      | The other attributes of the layer.                                                                 |

Put the layer and the field in the same place, for example with `position: absolute` and `inset: 0`. Give the field a transparent background, or give the layer transparent text.
