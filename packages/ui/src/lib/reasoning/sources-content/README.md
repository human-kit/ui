# Reasoning SourcesContent

## API reference

### Reasoning.SourcesContent

Name: `Reasoning.SourcesContent`  
Description: The full list of the sources. It is a `Collapsible.Panel`, closed at the start.

| Prop           | Type                                  | Default     | Description                                      |
| -------------- | ------------------------------------- | ----------- | ------------------------------------------------ |
| `forceMount`   | `boolean`                             | `false`     | Keeps the closed list in the DOM, and hidden.    |
| `children`     | `Snippet<[{ sources, count, open }]>` | `undefined` | The list of the sources.                         |
| `class`        | `string`                              | `undefined` | The CSS class names of the element.              |
| `element`      | `HTMLDivElement \| null`              | `undefined` | The list element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`      | `-`         | Other attributes go to the `<div>`.              |

Data attributes:

- `data-reasoning-sources-content`: always present.
- `data-expanded`: present while the list is open.
