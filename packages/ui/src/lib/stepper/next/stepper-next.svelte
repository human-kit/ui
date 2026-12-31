<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { STEPPER_FINISH, STEPPER_NEXT, localize } from '../../internal/localized-strings.js';
	import { focusPressed } from '../../primitives/focus-pressed.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useStepperContext } from '../root/context.svelte.js';

	type StepperNextProps = Omit<
		ComponentProps<typeof ButtonRoot>,
		'children' | 'class' | 'type' | 'pending' | 'pressed' | 'focusableWhenDisabled'
	> & {
		/**
		 * The content. The default is `Next`, or `Finish` in the last step, in the language of
		 * `LocaleProvider`, or in English without it. The snippet gets `{ isLast }`.
		 */
		children?: Snippet<[{ isLast: boolean }]>;
		/** The CSS class names of the button. */
		class?: string;
	};

	/**
	 * Stepper.Next — checks the step and goes to the next one. In the last step, it completes the
	 * stepper and submits the form around it.
	 */
	let { children, class: className, disabled, onclick, ...restProps }: StepperNextProps = $props();

	const ctx = useStepperContext('Stepper.Next');
	const isLast = $derived(!ctx.nextStep);
</script>

<ButtonRoot
	{...restProps}
	type="button"
	disabled={disabled || ctx.options.disabled}
	pending={ctx.pending !== null}
	class={className}
	data-stepper-next="true"
	data-last={isLast || undefined}
	onclick={composeEventHandlers((event: MouseEvent) => {
		focusPressed(event);
		ctx.press(event);
	}, onclick ?? undefined)}
>
	{#if children}
		{@render children({ isLast })}
	{:else}
		{localize(ctx.options.locale, isLast ? STEPPER_FINISH : STEPPER_NEXT)}
	{/if}
</ButtonRoot>
