<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { focusPressed } from '../../primitives/focus-pressed.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useStepperContext, useStepperStep } from '../root/context.svelte.js';

	type StepperTriggerProps = Omit<
		ComponentProps<typeof ButtonRoot>,
		| 'children'
		| 'class'
		| 'type'
		| 'id'
		| 'disabled'
		| 'pending'
		| 'pressed'
		| 'focusableWhenDisabled'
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
		element: elementProp = $bindable(),
		onclick,
		onkeydown,
		...restProps
	}: StepperTriggerProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLButtonElement | null>(null);

	const ctx = useStepperContext('Stepper.Trigger');
	const step = useStepperStep('Stepper.Trigger');

	registerAtSetup(
		() => step.mark('hasTrigger'),
		() => null
	);

	const describedBy = $derived(
		[step.hasDescription && `${step.id}-description`, step.status && `${step.id}-status`]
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
	bind:element={() => element, (node) => (elementProp = element = node ?? null)}
	id="{step.id}-trigger"
	type="button"
	disabled={!step.isReachable}
	aria-current={step.isCurrent ? 'step' : undefined}
	aria-labelledby={step.hasTitle ? `${step.id}-title` : undefined}
	aria-describedby={describedBy}
	class={className}
	data-stepper-trigger="true"
	data-state={step.state}
	data-invalid={step.isInvalid || undefined}
	onclick={composeEventHandlers((event: MouseEvent) => {
		focusPressed(event);
		void ctx.goTo(step.value, 'trigger');
	}, onclick ?? undefined)}
	onkeydown={composeEventHandlers(ctx.handleTriggerKeydown, onkeydown ?? undefined)}
>
	{@render children?.()}
</ButtonRoot>
{#if step.status}
	<span id="{step.id}-status" hidden>{step.status}</span>
{/if}
