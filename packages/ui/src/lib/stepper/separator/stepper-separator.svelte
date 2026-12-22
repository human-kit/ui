<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { useStepperContext, useStepperStep } from '../root/context.svelte.js';

	type StepperSeparatorProps = Omit<HTMLAttributes<HTMLSpanElement>, 'class'> & {
		/** The CSS class names of the element. */
		class?: string;
	};

	/**
	 * Stepper.Separator — the line from its step to the next one.
	 */
	let { children, class: className, ...restProps }: StepperSeparatorProps = $props();

	const { options } = useStepperContext('Stepper.Separator');
	const step = useStepperStep('Stepper.Separator');
</script>

<span
	{...restProps}
	aria-hidden="true"
	class={className}
	data-stepper-separator="true"
	data-orientation={options.orientation}
	data-state={step.isPast || step.isFinished ? 'completed' : 'upcoming'}
>
	{@render children?.()}
</span>
