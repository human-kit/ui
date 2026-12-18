# Reasoning SourcesTrigger

## API reference

### Reasoning.SourcesTrigger

Name: `Reasoning.SourcesTrigger`  
Description: The short row of the sources, as the button that opens the list. It is a `Collapsible.Trigger`.

| Prop           | Type                                  | Default     | Description                                                                                 |
| -------------- | ------------------------------------- | ----------- | ------------------------------------------------------------------------------------------- |
| `children`     | `Snippet<[{ sources, count, open }]>` | `undefined` | The row of chips. The text is the name of the button.                                       |
| `class`        | `string`                              | `undefined` | The CSS class names of the element.                                                         |
| `element`      | `HTMLButtonElement \| null`           | `undefined` | The button. Use `bind:element` to read it.                                                  |
| `...restProps` | `HTMLButtonAttributes`                | `-`         | Other attributes go to the `<button>`. `type`, `aria-expanded` and `aria-controls` are set. |

Data attributes:

- `data-reasoning-sources-trigger`: always present.
- `data-expanded`: present while the list is open.
- `data-count`: the number of sources.
