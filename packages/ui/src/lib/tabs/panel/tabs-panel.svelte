<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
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

	// An action rather than `bind:this`: one effect instead of two on every panel.
	function setup(node: HTMLDivElement) {
		element = node;
		return {
			destroy() {
				element = null;
			}
		};
	}

	// Read once: a snippet prop rendered from a constant is a plain call, where a prop is a block
	// with its own effects and maps on every panel.
	const content = untrack(() => children);

	// Two copies of the panel: with the spread of `restProps`, and without it when nothing is left
	// to spread. Which copy is fixed at mount: attributes that a parent spread adds later to a
	// panel that mounted without any are not applied. The server always renders the spread.
	const render = untrack(() => browser && Reflect.ownKeys(restProps).length === 0)
		? panelPlain
		: panelWithSpread;
</script>

{#snippet panelWithSpread()}
	<div
		{...restProps}
		use:setup
		id={ids.panel}
		role="tabpanel"
		aria-labelledby={ids.tab}
		tabindex={tabindex ?? 0}
		hidden={!selected || undefined}
		inert={!selected}
		class={className || undefined}
		data-tabs-panel="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={selected || undefined}
		data-hidden={!selected || undefined}
	>
		{#if selected || forceMount}
			{@render content?.()}
		{/if}
	</div>
{/snippet}

{#snippet panelPlain()}
	<div
		use:setup
		id={ids.panel}
		role="tabpanel"
		aria-labelledby={ids.tab}
		tabindex={tabindex ?? 0}
		hidden={!selected || undefined}
		inert={!selected}
		class={className || undefined}
		data-tabs-panel="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={selected || undefined}
		data-hidden={!selected || undefined}
	>
		{#if selected || forceMount}
			{@render content?.()}
		{/if}
	</div>
{/snippet}

{@render render()}
