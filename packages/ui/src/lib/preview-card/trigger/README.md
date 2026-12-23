# PreviewCard Trigger

## API reference

### PreviewCard.Trigger

Name: `PreviewCard.Trigger`  
Description: The link that the card describes (`<a>`). A press and a tap follow it.

| Prop           | Type                        | Default     | Description                                                                     |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------- |
| `payload`      | `unknown`                   | `undefined` | The data of this link. `PreviewCard.Content` gets it in its `children` snippet. |
| `children`     | `Snippet`                   | `undefined` | The content of the link.                                                        |
| `class`        | `string`                    | `undefined` | The CSS class names of the link.                                                |
| `element`      | `HTMLAnchorElement \| null` | `null`      | The link element. Use `bind:element` to read it.                                |
| `...restProps` | `HTMLAnchorAttributes`      | `-`         | Other attributes go to the `<a>`.                                               |

Data attributes:

- `data-preview-card-trigger`: always present.
- `data-state`: `open` while the card is open for this link, or `closed`.
- `data-pressed`: present while a pointer or `Enter` presses the link.
