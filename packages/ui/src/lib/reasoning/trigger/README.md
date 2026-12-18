# Reasoning Trigger

## API reference

### Reasoning.Trigger

Name: `Reasoning.Trigger`  
Description: The status line of the run, as the button that opens the content. It is a `Collapsible.Trigger` in a `Shimmer.Root`.

| Prop           | Type                                    | Default     | Description                                                                                                |
| -------------- | --------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `children`     | `Snippet<[{ streaming, open, label }]>` | `undefined` | The status line. `label` is the label of the running step. Use `Shimmer.Text` and `Shimmer.Elapsed` in it. |
| `duration`     | `number`                                | `2000`      | The time of one pass of the sweep, in milliseconds, as `--shimmer-duration`.                               |
| `class`        | `string`                                | `undefined` | The CSS class names of the element.                                                                        |
| `element`      | `HTMLButtonElement \| null`             | `undefined` | The button. Use `bind:element` to read it.                                                                 |
| `...restProps` | `HTMLButtonAttributes`                  | `-`         | Other attributes go to the `<button>`. `type`, `aria-expanded` and `aria-controls` are set.                |

Data attributes:

- `data-reasoning-trigger`: always present, on the button.
- `data-streaming`: present while the agent thinks, on the button.
- `data-open`: present while the content is open, on the button.
- `data-reasoning-status`: present on the `role="status"` element around the button. It also has `data-active`, `data-settled` and `data-reduced-motion`, and `--shimmer-duration`.

```svelte
<Reasoning.Trigger>
	{#snippet children({ streaming, label })}
		<Shimmer.Text>{streaming ? (label ?? 'Thinking') : 'Thought for'}</Shimmer.Text>
		<Shimmer.Elapsed />
	{/snippet}
</Reasoning.Trigger>
```
