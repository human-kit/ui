<script lang="ts">
	import CollapsibleTrigger from '../../collapsible/trigger/collapsible-trigger.svelte';
	import { onMount } from 'svelte';
	import { panelsOf } from '../../collapsible/root/panel-registry.svelte.js';
	import { useCollapsibleContext } from '../../collapsible/root/context.js';
	import type { ReasoningStepTriggerProps } from '../types.js';

	/**
	 * Reasoning.StepTrigger — the button that opens and closes the detail of a step, or a block
	 * of `Reasoning.StepInput` or `Reasoning.StepOutput`.
	 *
	 * It is a `Collapsible.Trigger` of the closest step or block. While the step or block has no
	 * `Reasoning.StepContent`, the button does not set `aria-expanded` and `aria-controls`: it
	 * controls nothing.
	 */
	let {
		children,
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ReasoningStepTriggerProps = $props();

	const panels = panelsOf(useCollapsibleContext());
	// After the mount of the step, so that a content in the same step has registered.
	onMount(() => panels.check());
</script>

<CollapsibleTrigger {...restProps} bind:element {children} data-reasoning-step-trigger="true" />
