<script lang="ts">
	import StepBlock from './step-block.svelte';
	import type { ReasoningStepInputProps } from '../types.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Reasoning.StepInput — the input of a tool call, as a block that is closed at the start.
	 *
	 * It is a `Collapsible.Root`: `Reasoning.StepTrigger` opens `Reasoning.StepContent` in it.
	 * `Reasoning.StepCopy` in it calls `onCopy` with `value`. The component does not write to
	 * the clipboard.
	 */
	let {
		open: openProp = $bindable(),
		element = $bindable(),
		...restProps
	}: ReasoningStepInputProps = $props();

	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);
</script>

<StepBlock {...restProps} bind:open={keptOpen.value} bind:element block="input" />
