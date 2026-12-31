# Reasoning Root

## API reference

### Reasoning.Root

Name: `Reasoning.Root`  
Description: The reasoning of an agent behind its status line. It is a `Collapsible.Root` that holds the state of the run. It has no styles.

| Prop             | Type                             | Default     | Description                                                                                                                                                           |
| ---------------- | -------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`           | `boolean`                        | `undefined` | The open state. Use `bind:open`.                                                                                                                                      |
| `defaultOpen`    | `boolean`                        | `false`     | The open state at the start, for when you give no `open`.                                                                                                             |
| `controlledOpen` | `boolean`                        | `false`     | Stops the write-back to `open`. The component reports only through `onOpenChange`.                                                                                    |
| `onOpenChange`   | `(open: boolean) => void`        | `undefined` | Called with the new open state.                                                                                                                                       |
| `streaming`      | `boolean`                        | `false`     | The agent thinks. The trigger shimmers and counts the time.                                                                                                           |
| `autoOpen`       | `boolean`                        | `false`     | Opens the content when `streaming` comes on.                                                                                                                          |
| `autoCollapse`   | `boolean`                        | `false`     | Closes the content `collapseDelay` milliseconds after `streaming` goes off. It waits while the focus is in the content, and it does not come while the user reads it. |
| `collapseDelay`  | `number`                         | `1000`      | The time before the close of `autoCollapse`, in milliseconds.                                                                                                         |
| `disabled`       | `boolean`                        | `false`     | Stops the trigger.                                                                                                                                                    |
| `children`       | `Snippet`                        | `undefined` | The parts of the reasoning.                                                                                                                                           |
| `id`             | `string`                         | `undefined` | The id of the root. The ids of the trigger and of the content come from it.                                                                                           |
| `class`          | `string`                         | `undefined` | The CSS class names of the element.                                                                                                                                   |
| `element`        | `HTMLDivElement \| null`         | `undefined` | The root element. Use `bind:element` to read it.                                                                                                                      |
| `...restProps`   | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.                                                                                                                                   |

Data attributes:

- `data-reasoning-root`: always present.
- `data-streaming`: present while the agent thinks.
- `data-open`: present while the content is open.

### Context utilities

- `useReasoningContext(part?)` gives the context of the closest `Reasoning.Root`, or throws.
- `getReasoningContext()` gives the context, or `undefined`.
- `setReasoningContext(context)` sets a context for the parts.

```svelte
<Reasoning.Root streaming={thinking} autoOpen autoCollapse collapseDelay={1500}>
	<Reasoning.Trigger>...</Reasoning.Trigger>
	<Reasoning.Content>...</Reasoning.Content>
</Reasoning.Root>
```
