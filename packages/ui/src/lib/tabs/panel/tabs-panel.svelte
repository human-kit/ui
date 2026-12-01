<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { useTabsContext } from '../root/context.svelte.js';
	import type { TabsPanelProps } from '../types.js';

	// No defaults in the destructuring (but the bindable `element`): each default costs a prop
	// signal per panel.
	let {
		value,
		forceMount,
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		tabindex,
		...restProps
	}: TabsPanelProps = $props();

	const tabs = useTabsContext();
	let registeredValue = untrack(() => value);

	untrack(() => {
		tabs.registerPanel(registeredValue);
	});

	$effect(() => {
		if (!Object.is(registeredValue, value)) {
			tabs.unregisterPanel(registeredValue);
			registeredValue = value;
		}
		if (element) {
			tabs.registerPanel(registeredValue, element);
		}
	});

	onDestroy(() => {
		tabs.unregisterPanel(registeredValue);
	});
</script>

<div
	{...restProps}
	bind:this={element}
	id={tabs.getPanelId(value)}
	role="tabpanel"
	aria-labelledby={tabs.getTabId(value)}
	tabindex={tabindex ?? 0}
	hidden={!tabs.isSelected(value) || undefined}
	inert={!tabs.isSelected(value)}
	class={className}
	data-tabs-panel="true"
	data-tabs-value={String(value)}
	data-tabs-value-type={typeof value}
	data-selected={tabs.isSelected(value) || undefined}
	data-hidden={!tabs.isSelected(value) || undefined}
>
	{#if tabs.isSelected(value) || forceMount}
		{@render children?.()}
	{/if}
</div>
