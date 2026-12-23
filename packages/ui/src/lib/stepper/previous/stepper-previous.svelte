<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { STEPPER_PREVIOUS, localize } from '../../internal/localized-strings.js';
	import { focusPressed } from '../../primitives/focus-pressed.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useStepperContext } from '../root/context.svelte.js';

	type StepperPreviousProps = Omit<
		ComponentProps<typeof ButtonRoot>,
		'children' | 'class' | 'type' | 'pending' | 'pressed' | 'focusableWhenDisabled'
	> & {
		/** The content. The default is `Back`, in the language of `LocaleProvider`, or in English without it. */
		children?: Snippet;
		/** The CSS class names of the button. */
		class?: string;
	};

	/**
	 * Stepper.Previous — goes to the step before, with no check. It is disabled in the first step.
	 */
	let {
		children,
		class: className,
		disabled,
		onclick,
		...restProps
	}: StepperPreviousProps = $props();

	const ctx = useStepperContext('Stepper.Previous');
</script>

<ButtonRoot
	{...restProps}
	type="button"
	disabled={disabled || ctx.options.disabled || !ctx.previousStep}
	class={className}
	data-stepper-previous="true"
	onclick={composeEventHandlers((event: MouseEvent) => {
		focusPressed(event);
		void ctx.previous();
	}, onclick ?? undefined)}
>
	{#if children}
		{@render children()}
	{:else}
		{localize(ctx.options.locale, STEPPER_PREVIOUS)}
	{/if}
</ButtonRoot>
