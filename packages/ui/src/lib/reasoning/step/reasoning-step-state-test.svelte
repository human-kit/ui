<script lang="ts">
	import { Reasoning } from '../index.js';
	import type { ReasoningStepStatus } from '../types.js';

	let {
		status = 'done',
		duration = undefined,
		startedAt = undefined,
		endedAt = undefined,
		onRetry = undefined
	}: {
		status?: ReasoningStepStatus;
		duration?: number;
		startedAt?: number;
		endedAt?: number;
		onRetry?: () => void;
	} = $props();
</script>

<Reasoning.Steps>
	<Reasoning.Step
		kind="search"
		label="Search"
		{status}
		{duration}
		{startedAt}
		{endedAt}
		{onRetry}
		data-testid="step"
	>
		{#snippet children(state)}
			<span data-testid="state">{JSON.stringify(state)}</span>
			<Reasoning.StepLabel data-testid="label" />
		{/snippet}
	</Reasoning.Step>
</Reasoning.Steps>
