<script lang="ts">
	import CollapsiblePanel from '../../collapsible/panel/collapsible-panel.svelte';
	import { useReasoningSourcesContext } from '../root/context.js';
	import type { ReasoningSourcesContentProps } from '../types.js';

	/**
	 * Reasoning.SourcesContent — the full list of the sources.
	 *
	 * It is a `Collapsible.Panel`, closed at the start. Its children get the sources: make a list
	 * of links in it.
	 */
	let {
		forceMount = false,
		children,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ReasoningSourcesContentProps = $props();

	const sources = useReasoningSourcesContext('Reasoning.SourcesContent');
</script>

<CollapsiblePanel
	{...restProps}
	bind:element
	{forceMount}
	data-reasoning-sources-content="true"
	data-expanded={sources.open || undefined}>{@render children?.(sources)}</CollapsiblePanel
>
