<script lang="ts">
	import CollapsiblePanel from '../../collapsible/panel/collapsible-panel.svelte';
	import { onMount } from 'svelte';
	import { panelsOf } from '../../collapsible/root/panel-registry.svelte.js';
	import { useCollapsibleContext } from '../../collapsible/root/context.js';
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

	// The trigger of the step does not announce a state while there is no content to control.
	const panels = panelsOf(useCollapsibleContext());
	onMount(() => panels.add());
</script>

<CollapsiblePanel
	{...restProps}
	bind:element
	{forceMount}
	{children}
	data-reasoning-step-content="true"
/>
