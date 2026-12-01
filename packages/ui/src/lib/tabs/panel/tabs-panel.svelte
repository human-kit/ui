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

	// What the template shows from the tabs. The template reads these with plain expressions:
	// Svelte puts an expression that calls a function in a derived of its own, and a panel paid
	// one for each call into the tabs.
	const selected = $derived(tabs.isSelected(value));
	const ids = $derived({ tab: tabs.getTabId(value), panel: tabs.getPanelId(value) });
</script>

<div
	{...restProps}
	bind:this={element}
	id={ids.panel}
	role="tabpanel"
	aria-labelledby={ids.tab}
	tabindex={tabindex ?? 0}
	hidden={!selected || undefined}
	inert={!selected}
	class={className}
	data-tabs-panel="true"
	data-tabs-value={`${value}`}
	data-tabs-value-type={typeof value}
	data-selected={selected || undefined}
	data-hidden={!selected || undefined}
>
	{#if selected || forceMount}
		{@render children?.()}
	{/if}
</div>
