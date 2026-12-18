# Reasoning StepInput and StepOutput

## API reference

### Reasoning.StepInput and Reasoning.StepOutput

Name: `Reasoning.StepInput`, `Reasoning.StepOutput`  
Description: The input and the output of a tool call, as blocks that are closed at the start. Each one is a `Collapsible.Root`.

| Prop             | Type                             | Default     | Description                                                                        |
| ---------------- | -------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `open`           | `boolean`                        | `undefined` | The open state. Use `bind:open`.                                                   |
| `defaultOpen`    | `boolean`                        | `false`     | The open state at the start, for when you give no `open`.                          |
| `controlledOpen` | `boolean`                        | `false`     | Stops the write-back to `open`. The component reports only through `onOpenChange`. |
| `onOpenChange`   | `(open: boolean) => void`        | `undefined` | Called with the new open state.                                                    |
| `value`          | `string`                         | `''`        | The text of the block, for `Reasoning.StepCopy`.                                   |
| `onCopy`         | `(value: string) => void`        | `undefined` | Called with `value` when the user pushes `Reasoning.StepCopy`.                     |
| `children`       | `Snippet`                        | `undefined` | `Reasoning.StepTrigger`, `Reasoning.StepCopy` and `Reasoning.StepContent`.         |
| `id`             | `string`                         | `undefined` | The id of the element.                                                             |
| `class`          | `string`                         | `undefined` | The CSS class names of the element.                                                |
| `element`        | `HTMLDivElement \| null`         | `undefined` | The block element. Use `bind:element` to read it.                                  |
| `...restProps`   | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.                                                |

Data attributes:

- `data-reasoning-step-input`: present on `Reasoning.StepInput`.
- `data-reasoning-step-output`: present on `Reasoning.StepOutput`.
- `data-open`: present while the block is open.

```svelte
<Reasoning.StepInput value={args} onCopy={(value) => navigator.clipboard.writeText(value)}>
	<Reasoning.StepTrigger>Input</Reasoning.StepTrigger>
	<Reasoning.StepCopy>Copy</Reasoning.StepCopy>
	<Reasoning.StepContent><pre>{args}</pre></Reasoning.StepContent>
</Reasoning.StepInput>
```
