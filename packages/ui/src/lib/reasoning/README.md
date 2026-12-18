# Reasoning

## Description

`Reasoning` shows the reasoning and the activity of an agent behind its status line. The status line is a button, such as "Thinking" or "Thought for 12s". It opens the streamed text of the reasoning and a timeline of the steps. The component has no styles: your CSS draws the sweep, the timeline and the icons.

## Anatomy

- `Reasoning.Root`
- `Reasoning.Trigger`
- `Reasoning.Content`
- `Reasoning.JumpToLatest`
- `Reasoning.Steps`
- `Reasoning.Step`
- `Reasoning.StepLabel`
- `Reasoning.StepTrigger`
- `Reasoning.StepContent`
- `Reasoning.StepInput`
- `Reasoning.StepOutput`
- `Reasoning.StepCopy`
- `Reasoning.StepRetry`
- `Reasoning.Sources`
- `Reasoning.SourcesTrigger`
- `Reasoning.SourcesContent`

```svelte
<Reasoning.Root streaming={thinking} autoOpen autoCollapse>
	<Reasoning.Trigger>
		{#snippet children({ streaming, label })}
			<Shimmer.Text>{streaming ? (label ?? 'Thinking') : 'Thought for'}</Shimmer.Text>
			<Shimmer.Elapsed />
		{/snippet}
	</Reasoning.Trigger>
	<Reasoning.Content>
		<p>{text}</p>
		<Reasoning.Steps aria-label="Steps">
			{#each steps as step (step.id)}
				<Reasoning.Step kind={step.kind} status={step.status} label={step.label}>
					<Reasoning.StepTrigger><Reasoning.StepLabel /></Reasoning.StepTrigger>
					<Reasoning.StepContent>{step.detail}</Reasoning.StepContent>
				</Reasoning.Step>
			{/each}
		</Reasoning.Steps>
		<Reasoning.JumpToLatest>Jump to latest</Reasoning.JumpToLatest>
	</Reasoning.Content>
</Reasoning.Root>
```

## Usage guidelines

- Give the data as props: a string of text and an array of steps. Change them as the agent streams. The component has no function to add text.
- Use a keyed `{#each}` block for the steps, thus a new step does not make the other steps again.
- Give `Reasoning.Content` a height and `overflow-y: auto`.
- Use `Reasoning.StepInput` and `Reasoning.StepOutput` for the arguments and the result of a tool call. Write to the clipboard in `onCopy`.
- Use `Reasoning.Sources` in a step or in the root, for the sources of the step or of the full run.

## Accessibility

- `Reasoning.Trigger` is a button with `aria-expanded` and `aria-controls`. The `Enter` key and the `Space` key open and close the content.
- The status line is in a polite `role="status"` live region, around the button. A change of the label is read once. The elapsed time is `aria-hidden` while it counts, and the final value is read once.
- `Reasoning.Content` is not a live region: a screen reader does not read each new word. It is a `role="region"` with the name of the trigger, and it takes the focus for the keyboard scroll.
- `Reasoning.Steps` is `role="list"`, and each step is a `listitem`. The arrow keys, `Home` and `End` move the focus between the step triggers.
- The focus is never lost. When `Reasoning.JumpToLatest` or `Reasoning.StepRetry` goes from the page with the focus, the focus goes to the content or to the step.
- When the user asks for less motion, the shimmer stops. The elapsed time continues to count.
