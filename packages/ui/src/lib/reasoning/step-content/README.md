# Reasoning StepContent

## API reference

### Reasoning.StepContent

Name: `Reasoning.StepContent`  
Description: The detail of a step, or the text of a block. It is a `Collapsible.Panel` of the closest step or block, closed at the start.

| Prop           | Type                             | Default     | Description                                        |
| -------------- | -------------------------------- | ----------- | -------------------------------------------------- |
| `forceMount`   | `boolean`                        | `false`     | Keeps the closed detail in the DOM, and hidden.    |
| `children`     | `Snippet`                        | `undefined` | The detail.                                        |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The detail element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.                |

Data attributes:

- `data-reasoning-step-content`: always present.
- `data-open` and `data-closed`: the state of the panel.
