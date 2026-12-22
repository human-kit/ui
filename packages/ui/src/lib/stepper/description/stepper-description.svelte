<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { useStepperStep } from '../root/context.svelte.js';

	type StepperDescriptionProps = Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'id'> & {
		/** The CSS class names of the element. */
		class?: string;
	};

	/**
	 * Stepper.Description — more about the step. It describes the trigger.
	 */
	let { children, class: className, ...restProps }: StepperDescriptionProps = $props();

	const step = useStepperStep('Stepper.Description');
	registerAtSetup(
		() => {
			step.hasDescription = true;
			return () => (step.hasDescription = false);
		},
		() => null
	);
</script>

<span {...restProps} id="{step.id}-description" class={className} data-stepper-description="true">
	{@render children?.()}
</span>
