# Reasoning Steps

## API reference

### Reasoning.Steps

Name: `Reasoning.Steps`  
Description: The timeline of what the agent did. It is `role="list"`. The arrow keys move the focus between the step triggers.

| Prop           | Type                             | Default     | Description                                                              |
| -------------- | -------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `loop`         | `boolean`                        | `true`      | The arrow keys go back to the first step trigger after the last one.     |
| `children`     | `Snippet`                        | `undefined` | The steps. Use a keyed `{#each}` block.                                  |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                                      |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The list element. Use `bind:element` to read it.                         |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`. `role` is set. Give an `aria-label`. |

Data attributes:

- `data-reasoning-steps`: always present.

```svelte
<Reasoning.Steps aria-label="Steps">
	{#each steps as step (step.id)}
		<Reasoning.Step kind={step.kind} status={step.status} label={step.label}>
			<Reasoning.StepLabel />
		</Reasoning.Step>
	{/each}
</Reasoning.Steps>
```
