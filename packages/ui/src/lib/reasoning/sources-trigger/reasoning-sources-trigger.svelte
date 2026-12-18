<script lang="ts">
	import CollapsibleTrigger from '../../collapsible/trigger/collapsible-trigger.svelte';
	import { useReasoningSourcesContext } from '../root/context.js';
	import type { ReasoningSourcesTriggerProps } from '../types.js';

	/**
	 * Reasoning.SourcesTrigger — the short row of the sources, as the button that opens the list.
	 *
	 * It is a `Collapsible.Trigger`. Its children get the sources, their number and the open
	 * state. Put the icons and the number in it, such as "3 sources": the text is the name of the
	 * button.
	 */
	let {
		children,
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ReasoningSourcesTriggerProps = $props();

	const sources = useReasoningSourcesContext('Reasoning.SourcesTrigger');
</script>

<CollapsibleTrigger
	{...restProps}
	bind:element
	data-reasoning-sources-trigger="true"
	data-expanded={sources.open || undefined}
	data-count={sources.count}>{@render children?.(sources)}</CollapsibleTrigger
>
