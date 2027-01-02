<script lang="ts" module>
	// The props that the root reads or renders itself: the others go to the element. The names of
	// Svelte too: the root reads the props object itself (see `Button.Root`).
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'id',
		'value',
		'defaultValue',
		'controlledValue',
		'onChange',
		'selectionMode',
		'disabled',
		'orientation',
		'disallowEmptySelection',
		'loop',
		'children',
		'element',
		'context',
		'data-accordion-root',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { givenValue } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';
	import { untrack } from 'svelte';
	import type { AccordionRootProps } from '../types.js';
	import { createAccordionContext, setAccordionContext } from './context.svelte.js';

	const generatedId = $props.id();

	// `value`, `element` and `context` are named only to declare them bindable. The root never
	// assigns them, so Svelte makes no prop signal for them; `writeBindable` writes the bindings.
	let {
		value = $bindable(),
		element = $bindable(),
		context = $bindable(),
		...props
	}: AccordionRootProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`): the root reads every prop
	// from it, and `OWN_PROPS` names the ones that do not go to the element.
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as AccordionRootProps & Record<string | symbol, unknown>;

	// Controlled-ness is NOT inferred from `value` being defined: `bind:value={items}` and
	// `value={items}` are indistinguishable at runtime, so inferring it silently broke
	// every `bind:value`. It is opt-in via `controlledValue` instead.
	const isControlled = untrack(() => own.controlledValue ?? false);
	const instanceId = untrack(() => own.id) ?? generatedId;

	const accordion = setAccordionContext(
		createAccordionContext({
			instanceId,
			isControlled,
			// `value` seeds the initial state whenever it is supplied, bound or not.
			// On the server, `own` has no prop that the `$props` line names.
			initialValue: untrack(() => (browser ? own.value : value) ?? own.defaultValue),
			selectionMode: untrack(() => own.selectionMode),
			isDisabled: untrack(() => own.disabled),
			orientation: untrack(() => own.orientation),
			disallowEmptySelection: untrack(() => own.disallowEmptySelection),
			loop: untrack(() => own.loop),
			onValueChange: (nextValue) => {
				if (!isControlled) writeBindable(own, 'value', nextValue);
				own.onChange?.(nextValue);
			}
		})
	);

	writeBindable(own, 'context', accordion);

	// One effect for the five props: each setter does nothing when its value did not change,
	// and one effect per prop cost five effects per accordion at mount.
	$effect(() => {
		accordion.setSelectionMode(own.selectionMode ?? 'single');
		accordion.setDisabled(own.disabled ?? false);
		accordion.setOrientation(own.orientation ?? 'vertical');
		accordion.setDisallowEmptySelection(own.disallowEmptySelection ?? false);
		accordion.setLoop(own.loop ?? true);
	});

	// Whether to adopt an incoming `value` is a separate question from who owns the state,
	// so it is latched at init off the prop rather than off `controlledValue`: a parent
	// that supplies `value` drives the accordion, bound or not. Latched, not reactive —
	// re-checking `value !== undefined` would switch this on the moment our own write-back
	// defines it, and the component would then re-adopt the echo of its own change.
	const adoptsValueProp = untrack(() => (browser ? own.value : value) !== undefined);

	// Made only when it has something to do: an accordion without `value` saves the effect.
	if (adoptsValueProp) {
		// A derived stops a spread that changes and gives the same value.
		const given = $derived.by(givenValue<typeof own.value>(own, 'value', sameContent));
		$effect(() => {
			accordion.setOpenValues(given);
		});
	}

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
		id={instanceId}
		data-sync={host.sync}
		data-accordion-root="true"
		data-orientation={accordion.orientation}
		data-disabled={accordion.isDisabled || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<div
		{...serverRest(own, OWN_PROPS)}
		id={instanceId}
		data-accordion-root="true"
		data-orientation={accordion.orientation}
		data-disabled={accordion.isDisabled || undefined}
	>
		{@render own.children?.()}
	</div>
{/snippet}

{@render render()}
