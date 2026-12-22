<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useStepperStep, type StepperStepState } from '../root/context.svelte.js';

	type StepperIndicatorProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/**
		 * The content. The default is the number of the step, a check for a completed step, or an
		 * exclamation mark for an error. The snippet gets `{ index, state, isInvalid }`.
		 */
		children?: Snippet<[{ index: number; state: StepperStepState; isInvalid: boolean }]>;
		/** The CSS class names of the element. */
		class?: string;
	};

	/**
	 * Stepper.Indicator — the number or the icon of the step. A screen reader ignores it, because the
	 * trigger tells the same with its attributes.
	 */
	let { children, class: className, ...restProps }: StepperIndicatorProps = $props();

	const step = useStepperStep('Stepper.Indicator');
</script>

<span
	{...restProps}
	aria-hidden="true"
	class={className}
	data-stepper-indicator="true"
	data-state={step.state}
	data-invalid={step.isInvalid || undefined}
	data-pending={step.isPending || undefined}
>
	{#if children}
		{@render children({ index: step.index, state: step.state, isInvalid: step.isInvalid })}
	{:else if step.isInvalid}
		!
	{:else if step.state === 'completed'}
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="14"
			height="14"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d="M20 6 9 17l-5-5" />
		</svg>
	{:else}
		{step.index + 1}
	{/if}
</span>
