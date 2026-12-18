<script lang="ts">
	import type { ReasoningStepsProps } from '../types.js';

	/**
	 * Reasoning.Steps — the timeline of what the agent did, as a list.
	 *
	 * It is `role="list"`, and each `Reasoning.Step` is a `listitem`. The arrow keys, `Home` and
	 * `End` move the focus between the step triggers. `Tab` goes through them too: a list is not
	 * one stop in the tab order, as a toolbar is.
	 */
	let {
		loop = true,
		children,
		onkeydown,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ReasoningStepsProps = $props();

	/** The triggers of the steps of this list, not of their blocks or of a list inside them. */
	function stepTriggers(list: HTMLElement): HTMLButtonElement[] {
		const triggers = list.querySelectorAll<HTMLButtonElement>('[data-reasoning-step-trigger]');
		const result: HTMLButtonElement[] = [];
		for (const trigger of triggers) {
			if (trigger.disabled || trigger.closest('[data-reasoning-steps]') !== list) continue;
			if (trigger.closest('[data-collapsible-root]')?.hasAttribute('data-reasoning-step')) {
				result.push(trigger);
			}
		}
		return result;
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		const key = event.key;
		if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return;
		const triggers = stepTriggers(event.currentTarget);
		const index = triggers.indexOf(event.target as HTMLButtonElement);
		if (index === -1) return;
		const last = triggers.length - 1;
		let next = key === 'Home' ? 0 : key === 'End' ? last : index + (key === 'ArrowDown' ? 1 : -1);
		if (next < 0) next = loop ? last : 0;
		else if (next > last) next = loop ? 0 : last;
		event.preventDefault();
		triggers[next].focus();
	}
</script>

<!-- The keys come from the step triggers in the list: the list itself takes no focus. -->
<div
	{...restProps}
	bind:this={element}
	role="list"
	onkeydown={handleKeyDown}
	data-reasoning-steps="true"
>
	{@render children?.()}
</div>
