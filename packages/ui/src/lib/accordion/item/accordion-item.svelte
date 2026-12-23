<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	// The names of Svelte too: the item reads the props object itself (see `Button.Root`).
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'value',
		'disabled',
		'children',
		'element',
		'data-accordion-item',
		'data-accordion-value',
		'data-accordion-value-type',
		'data-open',
		'data-disabled',
		'data-orientation'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { AccordionItemProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { setAccordionItemContext } from './context.js';

	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it. `class` reaches the element with the other props (see
	// `syncRest`).
	let { element = $bindable(), ...props }: AccordionItemProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`).
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as AccordionItemProps & Record<string | symbol, unknown>;

	const accordion = useAccordionContext();

	// Getters, not functions: Svelte memoizes each template expression that calls a function in a
	// derived of its own, and an item renders many of them.
	const state = {
		get open() {
			return accordion.isOpen(own.value);
		},
		get disabled() {
			// The trigger registers the item with this value, but on the server it renders after it.
			return own.disabled || accordion.isItemDisabled(own.value);
		}
	};

	setAccordionItemContext({
		get value() {
			return own.value;
		},
		get isDisabled() {
			return own.disabled ?? false;
		},
		get triggerId() {
			return accordion.getTriggerId(own.value);
		},
		get panelId() {
			return accordion.getPanelId(own.value);
		}
	});

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	const host = new ElementPart(own, OWN_PROPS, undefined, (node) =>
		writeBindable(own, 'element', node)
	);
	const render = browser ? partClient : partServer;
</script>

{#snippet partClient()}
	<div
		data-sync={host.sync}
		data-accordion-item="true"
		data-accordion-value={`${own.value}`}
		data-accordion-value-type={typeof own.value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-orientation={accordion.orientation}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<div
		{...serverRest(own, OWN_PROPS)}
		data-accordion-item="true"
		data-accordion-value={`${own.value}`}
		data-accordion-value-type={typeof own.value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-orientation={accordion.orientation}
	>
		{@render own.children?.()}
	</div>
{/snippet}

{@render render()}
