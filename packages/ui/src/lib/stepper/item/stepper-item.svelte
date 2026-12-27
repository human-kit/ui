<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLLiAttributes } from 'svelte/elements';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { visuallyHiddenStyle } from '../../primitives/visually-hidden.js';
	import {
		StepperStep,
		setStepperStep,
		useStepperContext,
		type StepperStepState,
		type StepperValidate,
		type StepperValue
	} from '../root/context.svelte.js';

	type StepperItemProps = Omit<HTMLLiAttributes, 'children' | 'class' | 'value'> & {
		/** The value of the step. `Stepper.Content` has the same one. */
		value: StepperValue;
		/** The user cannot go to the step, and `Stepper.Next` goes past it. */
		disabled?: boolean;
		/** The user can go past the step. */
		optional?: boolean;
		/** Marks the step as not correct, for example after an answer of the server. */
		invalid?: boolean;
		/**
		 * The check of the step before the user goes forward. Return `false` or a message to stay in
		 * the step. It can be async: the stepper is then pending.
		 */
		validate?: StepperValidate;
		/** The parts of the step. The snippet gets `{ index, state, isInvalid }`. */
		children?: Snippet<[{ index: number; state: StepperStepState; isInvalid: boolean }]>;
		/** The CSS class names of the element. */
		class?: string;
		/** A bindable reference to the element. */
		element?: HTMLLIElement | null;
	};

	/**
	 * Stepper.Item — one step of the list.
	 */
	let {
		value,
		disabled = false,
		optional = false,
		invalid = false,
		validate,
		children,
		class: className,
		element = $bindable(),
		...restProps
	}: StepperItemProps = $props();

	const ctx = useStepperContext('Stepper.Item');
	const step = new StepperStep(ctx, {
		get value() {
			return value;
		},
		get disabled() {
			return disabled;
		},
		get optional() {
			return optional;
		},
		get invalid() {
			return invalid;
		},
		get validate() {
			return validate;
		}
	});
	setStepperStep(step);
	// Derived: new props with the same value must not register the step again.
	const key = $derived(value);
	registerAtSetup(
		(next) => ctx.register(step, next),
		() => key
	);
</script>

<li
	{...restProps}
	bind:this={() => element, (node) => (step.element = element = node)}
	aria-current={step.isCurrent && !step.hasTrigger ? 'step' : undefined}
	class={className}
	data-stepper-item="true"
	data-orientation={ctx.options.orientation}
	data-state={step.state}
	data-completed={step.isCompleted || undefined}
	data-invalid={step.isInvalid || undefined}
	data-optional={optional || undefined}
	data-disabled={disabled || ctx.options.disabled || undefined}
	data-pending={step.isPending || undefined}
>
	{@render children?.({ index: step.index, state: step.state, isInvalid: step.isInvalid })}
	<!-- With no trigger to describe, the text is in the step. -->
	{#if !step.hasTrigger && step.status}
		<span style={visuallyHiddenStyle}>{step.status}</span>
	{/if}
</li>
