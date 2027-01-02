<script>
	import { Reasoning } from '@human-kit/ui/reasoning';

	let { tick = 0 } = $props();
</script>

<Reasoning.Root>
	<Reasoning.Trigger>Thought for a moment {tick}</Reasoning.Trigger>
	<Reasoning.Content>
		<p>The user asks for a plan. First I need the weather.</p>
		<Reasoning.Steps aria-label="Steps">
			{#each ['Plan', 'Search', 'Read'] as label, index (label)}
				<Reasoning.Step
					kind="tool"
					status={index === 2 && tick % 2 ? 'running' : 'done'}
					label="{label} {tick}"
				>
					<Reasoning.StepTrigger><Reasoning.StepLabel /></Reasoning.StepTrigger>
					<Reasoning.StepContent>The result of the step.</Reasoning.StepContent>
				</Reasoning.Step>
			{/each}
		</Reasoning.Steps>
	</Reasoning.Content>
</Reasoning.Root>
