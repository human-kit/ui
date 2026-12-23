<script lang="ts">
	import { followPress, pressable } from '../../primitives/press.js';
	import { useReasoningStepContext } from '../root/context.js';
	import type { ReasoningStepRetryProps } from '../types.js';

	/**
	 * Reasoning.StepRetry — a button that calls `onRetry` of its step.
	 *
	 * It is in the page only while the step has the `error` status. When it goes and it has the
	 * focus, the focus goes to the trigger of the step, or to the content: it is never lost.
	 */
	let {
		children,
		onclick,
		element: elementProp = $bindable(),
		...restProps
	}: ReasoningStepRetryProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLButtonElement | null>(null);

	const step = useReasoningStepContext('Reasoning.StepRetry');

	const visible = $derived(step.status === 'error');

	/** The trigger of the step, or the content around the steps. */
	function focusTarget(button: HTMLElement): HTMLElement | null {
		const item = button.closest('[data-reasoning-step]');
		if (item) {
			for (const trigger of item.querySelectorAll<HTMLButtonElement>(
				'[data-reasoning-step-trigger]'
			)) {
				if (trigger.closest('[data-collapsible-root]') === item && !trigger.disabled) {
					return trigger;
				}
			}
		}
		return button.closest<HTMLElement>('[data-reasoning-content]');
	}

	// Before the button goes from the page: a focus in a removed element goes to the body.
	$effect.pre(() => {
		if (visible || !element || element.ownerDocument.activeElement !== element) return;
		focusTarget(element)?.focus({ preventScroll: true });
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) step.retry();
	}
</script>

{#if visible}
	<button
		{...restProps}
		bind:this={() => element, (node) => (elementProp = element = node)}
		use:pressable={followPress}
		type="button"
		onclick={handleClick}
		data-reasoning-step-retry="true"
		data-status={step.status}>{@render children?.()}</button
	>
{/if}
