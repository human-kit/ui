<script lang="ts">
	import CollapsibleTrigger from '../../collapsible/trigger/collapsible-trigger.svelte';
	import ShimmerRoot from '../../shimmer/root/shimmer-root.svelte';
	import { useReasoningContext } from '../root/context.js';
	import type { ReasoningTriggerProps, ReasoningTriggerState } from '../types.js';

	/**
	 * Reasoning.Trigger — the status line of the run, such as "Thinking" or "Thought for 12s".
	 *
	 * It is a `Collapsible.Trigger` in a `Shimmer.Root`. The shimmer is active while the run
	 * streams, thus `Shimmer.Text` and `Shimmer.Elapsed` work in the children. The shimmer is the
	 * live region, around the button and not in it: the content of a button is not a region of
	 * its own for a screen reader.
	 */
	let {
		children,
		duration,
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ReasoningTriggerProps = $props();

	const reasoning = useReasoningContext('Reasoning.Trigger');

	const state: ReasoningTriggerState = {
		get streaming() {
			return reasoning.streaming;
		},
		get open() {
			return reasoning.open;
		},
		get label() {
			return reasoning.label;
		}
	};
</script>

<ShimmerRoot active={reasoning.streaming} {duration} data-reasoning-status="true">
	<CollapsibleTrigger
		{...restProps}
		bind:element
		data-reasoning-trigger="true"
		data-streaming={reasoning.streaming || undefined}
		>{@render children?.(state)}</CollapsibleTrigger
	>
</ShimmerRoot>
