<script lang="ts">
	import StepBlock from './step-block.svelte';
	import type { ReasoningStepOutputProps } from '../types.js';

	/**
	 * Reasoning.StepOutput — the output of a tool call, as a block that is closed at the start.
	 *
	 * It is a `Collapsible.Root`: `Reasoning.StepTrigger` opens `Reasoning.StepContent` in it.
	 * `Reasoning.StepCopy` in it calls `onCopy` with `value`. The component does not write to
	 * the clipboard.
	 */
	let {
		open = $bindable(),
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ReasoningStepOutputProps = $props();
</script>

<StepBlock {...restProps} bind:open bind:element block="output" />
