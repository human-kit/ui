<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { useStepperStep } from '../root/context.svelte.js';

	type StepperTitleProps = Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'id'> & {
		/** The CSS class names of the element. */
		class?: string;
	};

	/**
	 * Stepper.Title — the name of the step. It also names the trigger and the panel.
	 */
	let { children, class: className, ...restProps }: StepperTitleProps = $props();

	const step = useStepperStep('Stepper.Title');
	registerAtSetup(
		() => {
			step.hasTitle = true;
			return () => (step.hasTitle = false);
		},
		() => null
	);
</script>

<span {...restProps} id="{step.id}-title" class={className} data-stepper-title="true">
	{@render children?.()}
</span>
