<script lang="ts" module>
	// The attributes that the panel renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'role',
		'aria-labelledby',
		'hidden',
		'inert',
		'data-tabs-panel',
		'data-tabs-value',
		'data-tabs-value-type',
		'data-selected',
		'data-hidden'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { useTabsContext } from '../root/context.svelte.js';
	import type { TabsPanelProps } from '../types.js';

	// No defaults in the destructuring (but the bindable `element`): each default costs a prop
	// signal per panel. `class` reaches the element with the other props (see `syncRest`).
	let {
		value,
		forceMount,
		children,
		element = $bindable(),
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
		if (host.element) {
			tabs.registerPanel(registeredValue, host.element as HTMLDivElement);
		}
	});

	// The teardown of an effect that reads nothing runs when the part goes: `onDestroy`, without
	// its code in the bundle.
	$effect(() => () => tabs.unregisterPanel(registeredValue));

	// What the template shows from the tabs. The template reads these with plain expressions:
	// Svelte puts an expression that calls a function in a derived of its own, and a panel paid
	// one for each call into the tabs.
	const selected = $derived(tabs.isSelected(value));
	const ids = $derived({ tab: tabs.getTabId(value), panel: tabs.getPanelId(value) });
	// A derived, so that a selection that changes does not render the same content again.
	const content = $derived(selected || forceMount ? children : undefined);

	// The client renders the panel without a spread, a binding or a block for its content (see
	// `ElementPart`); the server renders a spread. `browser` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => (element = node as HTMLDivElement | null),
		() => content
	);
	const render = browser ? panelClient : panelServer;
</script>

{#snippet panelClient()}
	<!-- `data-sync` reads a getter: a call there would be a derived per element. -->
	<div
		data-sync={host.sync}
		id={ids.panel}
		role="tabpanel"
		aria-labelledby={ids.tab}
		tabindex={tabindex ?? 0}
		hidden={!selected || undefined}
		inert={!selected}
		data-tabs-panel="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={selected || undefined}
		data-hidden={!selected || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet panelServer()}
	<div
		{...restProps}
		id={ids.panel}
		role="tabpanel"
		aria-labelledby={ids.tab}
		tabindex={tabindex ?? 0}
		hidden={!selected || undefined}
		inert={!selected}
		data-tabs-panel="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={selected || undefined}
		data-hidden={!selected || undefined}
	>
		{@render content?.()}
	</div>
{/snippet}

{@render render()}
