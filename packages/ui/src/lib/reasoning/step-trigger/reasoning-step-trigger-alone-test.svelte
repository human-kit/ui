<script lang="ts">
	import { Reasoning } from '../index.js';

	let { withContent = false }: { withContent?: boolean } = $props();
</script>

<Reasoning.Steps>
	<Reasoning.Step kind="search" label="Search" data-testid="step">
		<Reasoning.StepTrigger data-testid="step-trigger">Search</Reasoning.StepTrigger>
		{#if withContent}
			<Reasoning.StepContent data-testid="step-content">Three results</Reasoning.StepContent>
		{/if}
	</Reasoning.Step>
</Reasoning.Steps>

<button type="button" data-testid="add-content" onclick={() => (withContent = true)}>Add</button>
<button type="button" data-testid="remove-content" onclick={() => (withContent = false)}
	>Remove</button
>
