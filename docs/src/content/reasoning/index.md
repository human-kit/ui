---
title: Reasoning
description: The reasoning and the activity of an AI agent behind its status line, with streamed text that follows the end, a timeline of steps, tool calls, errors with retry and sources, all headless.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Reasoning

`Reasoning` shows the reasoning and the activity of an agent behind its status line. The status line is a button, such as "Thinking" or "Thought for 12s". It opens the streamed text of the reasoning and a timeline of the steps. The component has no styles: your CSS draws the sweep, the timeline and the icons.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Reasoning.Root` holds the state of the run. `Reasoning.Trigger` is the status line, and `Reasoning.Content` is the text and the steps that it opens. The root, the trigger and the content are a `Collapsible`, and the status line is a `Shimmer`.

```svelte
<script>
	import { Reasoning, Shimmer } from '@human-kit/ui';
</script>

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

## The data of the run

Give the run as props: a `streaming` flag, a string of text and an array of steps. Change them as the agent streams. The component has no function to add text, and it does not connect to a server.

- Use a keyed `{#each}` block for the steps. A new step then does not make the other steps again.
- Add the new words to the text string. Only the text node changes.

## The status line

`Reasoning.Trigger` is the button that opens the content. Its children get `streaming`, `open` and `label`. The `label` is the label of the last step with the `running` status, or `undefined`.

The trigger is in a `Shimmer.Root`, which is active while `streaming` is on. Thus `Shimmer.Text` sweeps, and `Shimmer.Elapsed` counts the seconds of the run. When the run ends, the count stops, and a screen reader hears the final text once, for example "Thought for 12s".

## Open and close with the run

Without more props, the content opens and closes only with the trigger. Two props follow the run:

- `autoOpen` opens the content when `streaming` comes on.
- `autoCollapse` closes the content `collapseDelay` milliseconds after `streaming` goes off. The default delay is 1000. While the focus is in the content, the close waits until the focus leaves.

The content does not close while the user reads it. It stays open after the user scrolls up in it, or presses a control in it, such as a step. It stays open with a text selection in it. It also stays open when the user opened it by hand before the run.

When the user opens or closes the content during the run, the user wins. The content stays as the user set it, and the auto close does not come. A toggle in the delay after the run also stops the auto close. The next run gives the auto behavior back.

Use `open` with `bind:open`, or `defaultOpen`, as on `Collapsible.Root`. With `controlledOpen`, the auto behavior only calls `onOpenChange`.

## The end of the text

Give `Reasoning.Content` a height and `overflow-y: auto`. While the run streams, the content keeps the end of the text in view as it grows. When the user scrolls up, also by a few pixels, the content stops. When the user scrolls back down to the end, it starts again.

While the run streams, the user can open a part of the content, such as a step. The button that the user pressed stays in its place, and the content stops to follow the end. The follow starts again when the user scrolls down to the end. It also starts again when the user closes the step with the end in view. It does the same when the user closes the step before it is fully open. Before the content gets to its maximum height, new text above the step can push the step down.

`data-at-bottom` is on the content while it shows the end of the text, and `onAtBottomChange` reports each change. `Reasoning.JumpToLatest` is a button that is in the page only while the user is away from the end. It scrolls to the end, and the content follows the text again.

The content stays in the DOM when it is closed (`forceMount` is on by default). The steps in it then give the label of the running step to the trigger.

## Steps

`Reasoning.Steps` is the list of the steps. Each `Reasoning.Step` has these props:

- `kind`: the kind of the step. Usual values are `thinking`, `search`, `tool`, `read` and `code`. Any text is correct.
- `status`: `pending`, `running`, `done` or `error`.
- `label`: the label of the step.
- `duration`, or `startedAt` and `endedAt`: the time of the step.

The step shows `data-kind` and `data-status`. Use them for the icons and the colors. `Reasoning.StepLabel` shows the label, and it sweeps while the step runs. The children of a step get its state, with `duration` in milliseconds.

A step with a detail has a `Reasoning.StepTrigger` and a `Reasoning.StepContent`. They open and close the detail of the step. A `Reasoning.StepTrigger` without a `Reasoning.StepContent` shows no `aria-expanded`, because it controls nothing.

## Tool calls

`Reasoning.StepInput` and `Reasoning.StepOutput` are blocks for the arguments and the result of a tool call. Each block is closed at the start. Put a `Reasoning.StepTrigger` and a `Reasoning.StepContent` in it.

`Reasoning.StepCopy` calls `onCopy` of its block with the `value` of the block. The component does not write to the clipboard: do it in `onCopy`.

## Errors

A step with the `error` status has `data-status="error"`. `Reasoning.StepRetry` is in the page only for that status, and it calls `onRetry` of the step. When the step runs again, the button goes. If it has the focus, the focus goes to the trigger of the step, or to the content.

## Sources

`Reasoning.Sources` holds the sources of a step, or of the full run. Each source has a `title`, a `url` and an optional `favicon`. `Reasoning.SourcesTrigger` is a short row of chips that opens the full list of `Reasoning.SourcesContent`.

The sources show `data-count` with the number of sources, and `data-expanded` while the list is open. The children of the trigger and of the list get the sources and their number.

## Usage guidelines

- Stop the sweep on `data-reduced-motion`, or in a `prefers-reduced-motion` media query.
- Put the icons of the steps in your markup, and choose them from `kind` and `status`.
- Give `Reasoning.Steps` an `aria-label`.
- Put the number of sources in the text of `Reasoning.SourcesTrigger`, for example "3 sources". The text is the name of the button.

## Accessibility

- `Reasoning.Trigger` is a button with `aria-expanded` and `aria-controls`. The `Enter` key and the `Space` key open and close the content.
- The status line is in a polite `role="status"` live region, around the button and not in it. A screen reader does not read the content of a button as a region of its own.
- A change of the label is read once. `Shimmer.Elapsed` is `aria-hidden` while it counts, and the final value is read once.
- `Reasoning.Content` is not a live region, thus a screen reader does not read each new word. It is a `role="region"` with the name of the trigger, and it takes the focus for the keyboard scroll.
- `Reasoning.Steps` is `role="list"`, and each step is a `listitem`. The arrow keys, `Home` and `End` move the focus between the step triggers. `Tab` also goes through them.
- The focus is never lost. New text does not move the focus, and a button that goes from the page gives its focus to the content or to the step.
- When the user asks for less motion, the shimmer stops. The elapsed time continues to count.

## API reference

<ApiReference api={api} />
