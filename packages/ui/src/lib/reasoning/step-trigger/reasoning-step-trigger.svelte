<script lang="ts">
	import CollapsibleTrigger from '../../collapsible/trigger/collapsible-trigger.svelte';
	import type { ReasoningStepTriggerProps } from '../types.js';

	/**
	 * Reasoning.StepTrigger — the button that opens and closes the detail of a step, or a block
	 * of `Reasoning.StepInput` or `Reasoning.StepOutput`.
	 *
	 * It is a `Collapsible.Trigger` of the closest step or block.
	 */
	let {
		children,
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ReasoningStepTriggerProps = $props();
</script>

<CollapsibleTrigger {...restProps} bind:element {children} data-reasoning-step-trigger="true" />
