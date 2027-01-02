<script lang="ts" module>
	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-collapsible-root',
		'data-open',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { CollapsibleRootProps } from '../types.js';
	import { setCollapsibleContext, type CollapsibleContext } from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	const generatedId = $props.id();

	let {
		id,
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		disabled = false,
		children,
		// `class` is not taken out: it reaches the element with the other props (see `syncRest`),
		// which keeps the class handling of Svelte out of the bundle.
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: CollapsibleRootProps = $props();

	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const instanceId = untrack(() => id) ?? generatedId;

	let internalOpen = $state.raw(untrack(() => defaultOpen));

	// `open` wins whenever it is supplied — that covers both `bind:open` and a plain
	// `open={...}` — and the internal state only carries the fully uncontrolled case.
	// Controlled-ness is NOT inferred from `open` being defined: `bind:open={value}` and
	// `open={value}` are indistinguishable at runtime, so inferring it silently broke
	// every `bind:open` seeded with `false`. It is opt-in via `controlledOpen` instead.
	// A getter, not a derived: it is cheap to read again, and a page of collapsibles saves one
	// derived each.
	const isOpen = () =>
		controlledOpen ? Boolean(keptOpen.value) : (keptOpen.value ?? internalOpen);

	function setOpen(next: boolean) {
		if (disabled || next === isOpen()) return;
		if (!controlledOpen) {
			// Apply the change and keep `bind:open` in sync.
			internalOpen = next;
			keptOpen.value = next;
		}
		// Controlled: request the change and let the parent apply it via the prop.
		onOpenChange?.(next);
	}

	function toggle() {
		setOpen(!isOpen());
	}

	const collapsible: CollapsibleContext = setCollapsibleContext({
		get isOpen() {
			return isOpen();
		},
		get isDisabled() {
			return disabled;
		},
		triggerId: `${instanceId}-trigger`,
		panelId: `${instanceId}-panel`,
		setOpen,
		toggle
	});

	context = collapsible;

	// The client renders the root without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `browser` is a constant of the build, read here
	// so that a bundler drops the server copy.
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
		id={instanceId}
		data-sync={host.sync}
		data-collapsible-root="true"
		data-open={collapsible.isOpen || undefined}
		data-disabled={disabled || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet rootServer()}
	<div
		{...restProps}
		id={instanceId}
		data-collapsible-root="true"
		data-open={collapsible.isOpen || undefined}
		data-disabled={disabled || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
