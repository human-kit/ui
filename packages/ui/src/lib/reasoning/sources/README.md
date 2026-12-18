# Reasoning Sources

## API reference

### Reasoning.Sources

Name: `Reasoning.Sources`  
Description: The sources of the run or of a step. It is a `Collapsible.Root`: a short row of chips opens the full list.

| Prop             | Type                             | Default     | Description                                                                        |
| ---------------- | -------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `open`           | `boolean`                        | `undefined` | The open state. Use `bind:open`.                                                   |
| `defaultOpen`    | `boolean`                        | `false`     | The open state at the start, for when you give no `open`.                          |
| `controlledOpen` | `boolean`                        | `false`     | Stops the write-back to `open`. The component reports only through `onOpenChange`. |
| `onOpenChange`   | `(open: boolean) => void`        | `undefined` | Called with the new open state.                                                    |
| `sources`        | `{ title, url, favicon? }[]`     | `[]`        | The sources.                                                                       |
| `children`       | `Snippet`                        | `undefined` | `Reasoning.SourcesTrigger` and `Reasoning.SourcesContent`.                         |
| `id`             | `string`                         | `undefined` | The id of the element.                                                             |
| `class`          | `string`                         | `undefined` | The CSS class names of the element.                                                |
| `element`        | `HTMLDivElement \| null`         | `undefined` | The sources element. Use `bind:element` to read it.                                |
| `...restProps`   | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.                                                |

Data attributes:

- `data-reasoning-sources`: always present.
- `data-expanded`: present while the list is open.
- `data-count`: the number of sources.
