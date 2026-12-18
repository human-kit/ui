<script lang="ts">
	import ShimmerText from '../../shimmer/text/shimmer-text.svelte';
	import { useReasoningStepContext } from '../root/context.js';
	import type { ReasoningStepLabelProps } from '../types.js';

	/**
	 * Reasoning.StepLabel — the label of a step, such as "Searching the web".
	 *
	 * It is a `Shimmer.Text` of the step: it has `data-active` while the step runs, and it copies
	 * its text to `data-text` for the sweep.
	 */
	let {
		children,
		element = $bindable<HTMLSpanElement | null>(null),
		...restProps
	}: ReasoningStepLabelProps = $props();

	const step = useReasoningStepContext('Reasoning.StepLabel');
</script>

<ShimmerText {...restProps} bind:element data-reasoning-step-label="true" data-status={step.status}
	>{#if children}{@render children()}{:else}{step.label}{/if}</ShimmerText
>
