<script lang="ts">
	import { Shimmer } from '../../shimmer/index.js';
	import { Reasoning } from '../index.js';
	import type { ReasoningStepProps } from '../types.js';

	let props: ReasoningStepProps = $props();
</script>

<Reasoning.Root>
	<Reasoning.Steps aria-label="Steps">
		<Reasoning.Step {...props}>
			<Reasoning.StepLabel />
			<Shimmer.Elapsed data-testid="elapsed" />
		</Reasoning.Step>
	</Reasoning.Steps>
</Reasoning.Root>
