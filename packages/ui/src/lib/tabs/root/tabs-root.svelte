<script lang="ts" module>
	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-tabs-root',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { TabsRootProps } from '../types.js';
	import { createTabsContext, setTabsContext } from './context.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	const generatedId = $props.id();

	let {
		keyboardActivation = 'automatic',
		orientation = 'horizontal',
		disabled = false,
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue = false,
		disabledKeys,
		onChange,
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		id,
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: TabsRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	// Controlled-ness is opt-in, not inferred from `value` being defined: `bind:value` and
	// `value={...}` are indistinguishable at runtime. It used to be inferred here, and the
	// write-back below then ignored the result — so a genuinely controlled parent could
	// not reject a change; the tab moved regardless of what `onChange` decided.
	const isValueControlled = untrack(() => controlledValue);
	const instanceId = untrack(() => id) ?? generatedId;

	const tabs = setTabsContext(
		createTabsContext({
			instanceId,
			isControlled: isValueControlled,
			keyboardActivation: (() => keyboardActivation)(),
			orientation: (() => orientation)(),
			isDisabled: (() => disabled)(),
			disabledKeys: (() => disabledKeys)(),
			// `value` seeds the initial selection whenever it is supplied, bound or not.
			initialValue: untrack(() => keptValue.value) ?? untrack(() => defaultValue),
			onValueChange: (nextValue) => {
				if (!isValueControlled) {
					keptValue.value = nextValue;
				}
				onChange?.(nextValue);
			},
			onValueSync: (nextValue) => {
				if (isValueControlled) return;
				keptValue.value = nextValue;
			}
		})
	);

	context = tabs;

	// One effect for the three setters, which do nothing when the value is the same: an effect
	// each cost three effects per `Tabs.Root` for props that rarely change.
	// The setters run untracked: what they read of the tabs' own state must not make the effect
	// run again.
	$effect(() => {
		const nextKeyboardActivation = keyboardActivation;
		const nextOrientation = orientation;
		const nextDisabled = disabled;
		untrack(() => {
			tabs.setKeyboardActivation(nextKeyboardActivation);
			tabs.setOrientation(nextOrientation);
			tabs.setDisabled(nextDisabled);
		});
	});

	$effect(() => {
		tabs.setDisabledKeys(disabledKeys);
	});

	// Whether to adopt an incoming `value` is a separate question from who owns the state,
	// so it is latched at init off the prop rather than off `controlledValue`: a parent
	// that supplies `value` drives the selection, bound or not. Latched, not reactive —
	// re-checking `value !== undefined` would switch this on the moment our own write-back
	// defines it, and the component would then re-adopt the echo of its own change.
	const adoptsValueProp = untrack(() => keptValue.value !== undefined);

	// Controlled tabs move only by the prop, thus they also follow a value that comes later.
	if (adoptsValueProp || isValueControlled) {
		$effect(() => {
			const value = keptValue.value;
			// Before a first value, the tab that the component selected stays.
			if (value === undefined && !adoptsValueProp) return;
			tabs.setSelectedValue(value ?? null);
		});
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => (element = node as HTMLDivElement | null),
		() => children
	);
	const render = browser ? rootClient : rootServer;
</script>

{#snippet rootClient()}
	<!-- `data-sync` reads a getter: a call there would be a derived per element. -->
	<div
		data-sync={host.sync}
		id={instanceId}
		data-tabs-root="true"
		data-orientation={orientation}
		data-disabled={disabled || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet rootServer()}
	<div
		{...restProps}
		id={instanceId}
		data-tabs-root="true"
		data-orientation={orientation}
		data-disabled={disabled || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
