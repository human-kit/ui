<script lang="ts">
	import CollapsiblePanel from '../../collapsible/panel/collapsible-panel.svelte';
	import type { ReasoningStepContentProps } from '../types.js';

	/**
	 * Reasoning.StepContent — the detail of a step, or the text of a block of
	 * `Reasoning.StepInput` or `Reasoning.StepOutput`.
	 *
	 * It is a `Collapsible.Panel` of the closest step or block. It is closed at the start.
	 */
	let {
		forceMount = false,
		children,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ReasoningStepContentProps = $props();
</script>

<CollapsiblePanel
	{...restProps}
	bind:element
	{forceMount}
	{children}
	data-reasoning-step-content="true"
/>
