<script lang="ts">
	import { untrack } from 'svelte';
	import CollapsibleRoot from '../../collapsible/root/collapsible-root.svelte';
	import { setReasoningStepBlockContext } from '../root/context.js';
	import { OpenState } from '../root/open-state.svelte.js';
	import type { ReasoningStepInputProps } from '../types.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	// The block of `Reasoning.StepInput` and `Reasoning.StepOutput`: a `Collapsible.Root`, closed
	// at the start, that holds a text for `Reasoning.StepCopy`.
	let {
		block,
		value = '',
		onCopy,
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		children,
		element = $bindable(),
		...restProps
	}: ReasoningStepInputProps & { block: 'input' | 'output' } = $props();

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

	setReasoningStepBlockContext({
		get value() {
			return value;
		},
		copy() {
			onCopy?.(value);
		}
	});
</script>

<CollapsibleRoot
	{...restProps}
	bind:element
	open={openState.current}
	controlledOpen
	onOpenChange={(next: boolean) => openState.set(next)}
	{children}
	data-reasoning-step-input={block === 'input' ? 'true' : undefined}
	data-reasoning-step-output={block === 'output' ? 'true' : undefined}
/>
