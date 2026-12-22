<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import {
		STEPPER_COMPLETED,
		STEPPER_ERROR,
		STEPPER_OPTIONAL,
		localize
	} from '../../internal/localized-strings.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useStepperContext, useStepperStep } from '../root/context.svelte.js';

	type StepperTriggerProps = Omit<
		ComponentProps<typeof ButtonRoot>,
		'children' | 'class' | 'type' | 'id' | 'disabled' | 'pending' | 'pressed'
	> & {
		/** The indicator, the title and the description of the step. */
		children?: Snippet;
		/** The CSS class names of the button. */
		class?: string;
	};

	/**
	 * Stepper.Trigger — the button that goes to its step.
	 */
	let {
		children,
		class: className,
		element = $bindable(null),
		onclick,
		onkeydown,
		...restProps
	}: StepperTriggerProps = $props();

	const ctx = useStepperContext('Stepper.Trigger');
	const step = useStepperStep('Stepper.Trigger');

	/** What the colors and the icon tell. The current step has `aria-current`. */
	const status = $derived(
		step.hasError
			? STEPPER_ERROR
			: step.isCompleted
				? STEPPER_COMPLETED
				: step.optional
					? STEPPER_OPTIONAL
					: null
	);
	const describedBy = $derived(
		[step.hasDescription && `${step.id}-description`, status && `${step.id}-status`]
			.filter(Boolean)
			.join(' ') || undefined
	);

	$effect(() => {
		step.trigger = element;
		return () => (step.trigger = null);
	});
</script>

<ButtonRoot
	{...restProps}
	bind:element
	id="{step.id}-trigger"
	type="button"
	disabled={!step.isReachable}
	aria-current={step.isCurrent ? 'step' : undefined}
	aria-labelledby={step.hasTitle ? `${step.id}-title` : undefined}
	aria-describedby={describedBy}
	class={className}
	data-stepper-trigger="true"
	data-state={step.state}
	data-error={step.hasError || undefined}
	onclick={composeEventHandlers(() => ctx.goTo(step.value, 'trigger'), onclick ?? undefined)}
	onkeydown={composeEventHandlers(ctx.handleTriggerKeydown, onkeydown ?? undefined)}
>
	{@render children?.()}
</ButtonRoot>
{#if status}
	<span id="{step.id}-status" hidden>{localize(ctx.options.locale, status)}</span>
{/if}
