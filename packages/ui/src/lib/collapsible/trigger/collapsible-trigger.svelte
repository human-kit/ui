<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The props that the trigger renders or handles itself: a prop of the same name does not
	// replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'id',
		'type',
		'disabled',
		'aria-expanded',
		'aria-controls',
		'data-button-root',
		'data-collapsible-trigger',
		'data-open',
		'data-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { useCollapsibleContext } from '../root/context.js';
	import type { CollapsibleTriggerProps } from '../types.js';

	let {
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: CollapsibleTriggerProps = $props();

	const collapsible = useCollapsibleContext();

	// The hover, press and focus state of a `Button.Root`, without its component.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, collapsible.isDisabled, handleEvent);
		if (event.type === 'click' && !event.defaultPrevented) collapsible.toggle();
		forwardButtonEvent(restProps, event);
	}

	// The client renders the trigger without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `browser` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => (element = node as HTMLButtonElement | null),
		() => children
	);
	const render = browser ? triggerClient : triggerServer;
</script>

{#snippet triggerClient()}
	<!-- `data-sync` reads a getter: a call there would be a derived per element. A string for
	     `aria-expanded` is set as it is; a boolean is looked up among the properties first. -->
	<button
		id={collapsible.triggerId}
		data-sync={host.sync}
		type="button"
		disabled={collapsible.isDisabled}
		aria-expanded={collapsible.panels?.missing ? undefined : collapsible.isOpen ? 'true' : 'false'}
		aria-controls={collapsible.panels?.missing ? undefined : collapsible.panelId}
		data-button-root="true"
		data-collapsible-trigger="true"
		data-open={collapsible.isOpen || undefined}
		data-disabled={collapsible.isDisabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !collapsible.isDisabled) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !collapsible.isDisabled) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !collapsible.isDisabled) ||
			undefined}
		onclick={handleEvent}
		onkeydown={handleEvent}
		onkeyup={handleEvent}
		onpointerdown={handleEvent}
		onpointerup={handleEvent}
		onpointerover={handleEvent}
		onpointerout={handleEvent}
		onmousedown={handleEvent}
		onmouseup={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}>{@render hostContent(host)}</button
	>
{/snippet}

{#snippet triggerServer()}
	<button
		{...restProps}
		id={collapsible.triggerId}
		type="button"
		disabled={collapsible.isDisabled}
		aria-expanded={collapsible.panels?.missing ? undefined : collapsible.isOpen}
		aria-controls={collapsible.panels?.missing ? undefined : collapsible.panelId}
		data-button-root="true"
		data-collapsible-trigger="true"
		data-open={collapsible.isOpen || undefined}
		data-disabled={collapsible.isDisabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !collapsible.isDisabled) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !collapsible.isDisabled) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !collapsible.isDisabled) ||
			undefined}
	>
		{@render children?.()}
	</button>
{/snippet}

{@render render()}
