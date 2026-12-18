# Reasoning Step

## API reference

### Reasoning.Step

Name: `Reasoning.Step`  
Description: One thing that the agent did. It is a `listitem`, and a `Collapsible.Root` for its detail.

| Prop             | Type                                                 | Default     | Description                                                                        |
| ---------------- | ---------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `open`           | `boolean`                                            | `undefined` | The open state. Use `bind:open`.                                                   |
| `defaultOpen`    | `boolean`                                            | `false`     | The open state at the start, for when you give no `open`.                          |
| `controlledOpen` | `boolean`                                            | `false`     | Stops the write-back to `open`. The component reports only through `onOpenChange`. |
| `onOpenChange`   | `(open: boolean) => void`                            | `undefined` | Called with the new open state.                                                    |
| `kind`           | `string`                                             | `undefined` | The kind of the step, such as `thinking`, `search`, `tool`, `read` or `code`.      |
| `status`         | `'pending' \| 'running' \| 'done' \| 'error'`        | `'done'`    | The status of the step.                                                            |
| `label`          | `string`                                             | `''`        | The label of the step.                                                             |
| `duration`       | `number`                                             | `undefined` | The time of the step, in milliseconds.                                             |
| `startedAt`      | `Date \| number`                                     | `undefined` | The start of the step.                                                             |
| `endedAt`        | `Date \| number`                                     | `undefined` | The end of the step.                                                               |
| `onRetry`        | `() => void`                                         | `undefined` | Called when the user pushes `Reasoning.StepRetry`.                                 |
| `children`       | `Snippet<[{ kind, status, label, duration, open }]>` | `undefined` | The parts of the step.                                                             |
| `id`             | `string`                                             | `undefined` | The id of the element.                                                             |
| `class`          | `string`                                             | `undefined` | The CSS class names of the element.                                                |
| `element`        | `HTMLDivElement \| null`                             | `undefined` | The step element. Use `bind:element` to read it.                                   |
| `...restProps`   | `HTMLAttributes<HTMLDivElement>`                     | `-`         | Other attributes go to the `<div>`. `role` is set.                                 |

Data attributes:

- `data-reasoning-step`: always present.
- `data-kind`: the `kind` of the step.
- `data-status`: the `status` of the step.
- `data-open`: present while the detail is open.

A running step gives its label to the trigger of the root. In the step, `Reasoning.StepLabel` and `Shimmer.Elapsed` follow its status. That shimmer is not a live region.
