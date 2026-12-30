# Mention Highlight

## API reference

### Mention.Highlight

Name: `Mention.Highlight`  
Description: A copy of the text of the field with an element around each token. Screen readers do not read it. It follows the scroll of the field.

| Prop           | Type                              | Default  | Description                                                                                         |
| -------------- | --------------------------------- | -------- | --------------------------------------------------------------------------------------------------- |
| `token`        | `Snippet<[MentionRange, string]>` | a `span` | Makes a token. It gets the range and the text.                                                      |
| `syncStyles`   | `boolean`                         | `true`   | Copies the text layout and the size of the field. The server HTML hides the layer until this copy.  |
| `matchesField` | `boolean`                         | `false`  | Says that your classes give the layer the text and the size of the field. The server HTML shows it. |
| `element`      | `HTMLDivElement \| null`          | `null`   | The layer element. Use `bind:element`.                                                              |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`  | `-`      | The other attributes of the layer.                                                                  |

Put the layer and the field in the same place, for example with `position: absolute` and `inset: 0`. Give the field a transparent background, or give the layer transparent text.

## Before the script runs

A server does not know the styles of the field. Set `matchesField` when your classes give the layer the same font, line height, padding, border width and size as the field. Then the tokens are in their place in the server HTML. The component adds the wrap, the overflow and a transparent border color.

A rule that applies only to `textarea` or `input` must also apply to the layer. For a textarea that can scroll with its first value, give `scrollbar-gutter: stable` to the two elements.
