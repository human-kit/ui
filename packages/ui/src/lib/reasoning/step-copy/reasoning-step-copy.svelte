<script lang="ts">
	import { followPress, pressable } from '../../primitives/press.js';
	import { getReasoningStepBlockContext } from '../root/context.js';
	import type { ReasoningStepCopyProps } from '../types.js';

	/**
	 * Reasoning.StepCopy — a button that gives the text of its block to `onCopy`.
	 *
	 * Put it in `Reasoning.StepInput` or `Reasoning.StepOutput`, next to the trigger and not in
	 * it. The component does not write to the clipboard: `onCopy` of the block does.
	 */
	let { children, onclick, element = $bindable(), ...restProps }: ReasoningStepCopyProps = $props();

	const block = getReasoningStepBlockContext();
	if (!block) {
		throw new Error(
			'Reasoning.StepCopy must be used within Reasoning.StepInput or Reasoning.StepOutput.'
		);
	}

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) block?.copy();
	}
</script>

<button
	{...restProps}
	bind:this={() => element, (node) => (element = pressable(node, followPress))}
	type="button"
	onclick={handleClick}
	data-reasoning-step-copy="true"
>
	{@render children?.()}
</button>
