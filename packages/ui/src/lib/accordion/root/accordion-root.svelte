<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-accordion-root',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { untrack } from 'svelte';
	import type { AccordionRootProps } from '../types.js';
	import { createAccordionContext, setAccordionContext } from './context.svelte.js';

	const generatedId = $props.id();

	let {
		id,
		value = $bindable(),
		defaultValue,
		controlledValue = false,
		onChange,
		selectionMode = 'single',
		disabled: disabledProp = false,
		orientation = 'vertical',
		disallowEmptySelection = false,
		loop = true,
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		element = $bindable<HTMLDivElement | null>(null),
		context = $bindable(),
		...restProps
	}: AccordionRootProps = $props();

	// Controlled-ness is NOT inferred from `value` being defined: `bind:value={items}` and
	// `value={items}` are indistinguishable at runtime, so inferring it silently broke
	// every `bind:value`. It is opt-in via `controlledValue` instead.
	const isControlled = untrack(() => controlledValue);
	const instanceId = untrack(() => id) ?? generatedId;

	const accordion = setAccordionContext(
		createAccordionContext({
			instanceId,
			isControlled,
			// `value` seeds the initial state whenever it is supplied, bound or not.
			initialValue: untrack(() => value) ?? untrack(() => defaultValue),
			selectionMode: (() => selectionMode)(),
			isDisabled: (() => disabledProp)(),
			orientation: (() => orientation)(),
			disallowEmptySelection: (() => disallowEmptySelection)(),
			loop: (() => loop)(),
			onValueChange: (nextValue) => {
				if (!isControlled) {
					value = nextValue;
				}
				onChange?.(nextValue);
			}
		})
	);

	context = accordion;

	// One effect for the five props: each setter does nothing when its value did not change,
	// and one effect per prop cost five effects per accordion at mount.
	$effect(() => {
		accordion.setSelectionMode(selectionMode);
		accordion.setDisabled(disabledProp);
		accordion.setOrientation(orientation);
		accordion.setDisallowEmptySelection(disallowEmptySelection);
		accordion.setLoop(loop);
	});

	// Whether to adopt an incoming `value` is a separate question from who owns the state,
	// so it is latched at init off the prop rather than off `controlledValue`: a parent
	// that supplies `value` drives the accordion, bound or not. Latched, not reactive —
	// re-checking `value !== undefined` would switch this on the moment our own write-back
	// defines it, and the component would then re-adopt the echo of its own change.
	const adoptsValueProp = untrack(() => value !== undefined);

	// Made only when it has something to do: an accordion without `value` saves the effect.
	if (adoptsValueProp) {
		$effect(() => {
			accordion.setOpenValues(value);
		});
	}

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
		{...restProps}
		id={instanceId}
		data-accordion-root="true"
		data-orientation={accordion.orientation}
		data-disabled={accordion.isDisabled || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
