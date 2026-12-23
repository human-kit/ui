<script lang="ts">
	import { untrack } from 'svelte';
	import CollapsibleRoot from '../../collapsible/root/collapsible-root.svelte';
	import { setReasoningSourcesContext, type ReasoningSourcesContext } from '../root/context.js';
	import { OpenState } from '../root/open-state.svelte.js';
	import type { ReasoningSource, ReasoningSourcesProps } from '../types.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Reasoning.Sources — the sources of the run or of a step.
	 *
	 * It is a `Collapsible.Root`: `Reasoning.SourcesTrigger` shows a short row of chips, and opens
	 * the full list of `Reasoning.SourcesContent`. It shows the open state in `data-expanded`,
	 * and the number of sources in `data-count`.
	 */
	let {
		sources = [],
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		children,
		element = $bindable(),
		...restProps
	}: ReasoningSourcesProps = $props();

	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const openState = new OpenState(
		untrack(() => defaultOpen),
		() => keptOpen.value,
		() => controlledOpen,
		(next) => (keptOpen.value = next),
		() => onOpenChange
	);

	const context: ReasoningSourcesContext = {
		get sources(): ReasoningSource[] {
			return sources;
		},
		get count() {
			return sources.length;
		},
		get open() {
			return openState.current;
		}
	};
	setReasoningSourcesContext(context);
</script>

<CollapsibleRoot
	{...restProps}
	bind:element
	open={openState.current}
	controlledOpen
	onOpenChange={(next: boolean) => openState.set(next)}
	{children}
	data-reasoning-sources="true"
	data-expanded={openState.current || undefined}
	data-count={sources.length}
/>
