<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-accordion-item',
		'data-accordion-value',
		'data-accordion-value-type',
		'data-open',
		'data-disabled',
		'data-orientation'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AccordionItemProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { setAccordionItemContext } from './context.js';

	let {
		value,
		disabled: disabledProp = false,
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: AccordionItemProps = $props();

	const accordion = useAccordionContext();

	// Getters, not functions: Svelte memoizes each template expression that calls a function in a
	// derived of its own, and an item renders many of them.
	const state = {
		get open() {
			return accordion.isOpen(value);
		},
		get disabled() {
			return accordion.isItemDisabled(value);
		}
	};

	setAccordionItemContext({
		get value() {
			return value;
		},
		get isDisabled() {
			return disabledProp;
		},
		get triggerId() {
			return accordion.getTriggerId(value);
		},
		get panelId() {
			return accordion.getPanelId(value);
		}
	});

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => (element = node as typeof element),
		() => children
	);
	const render = BROWSER ? partClient : partServer;
</script>

{#snippet partClient()}
	<div
		data-sync={host.sync}
		data-accordion-item="true"
		data-accordion-value={`${value}`}
		data-accordion-value-type={typeof value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-orientation={accordion.orientation}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<div
		{...restProps}
		data-accordion-item="true"
		data-accordion-value={`${value}`}
		data-accordion-value-type={typeof value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-orientation={accordion.orientation}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
