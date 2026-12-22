<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The bits of the rendered `view`.
	const SELECTED = 1;
	const DISABLED = 2;
	const TABBABLE = 4;

	// The props that the tab renders or handles itself: a prop of the same name does not replace
	// them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'id',
		'type',
		'role',
		'aria-selected',
		'aria-controls',
		'tabindex',
		'disabled',
		'data-button-root',
		'data-tabs-tab',
		'data-tabs-value',
		'data-tabs-value-type',
		'data-selected',
		'data-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible',
		'data-orientation',
		'data-activation-direction'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { untrack } from 'svelte';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useTabsContext } from '../root/context.svelte.js';
	import type { TabsTabProps } from '../types.js';

	// No defaults in the destructuring (but the bindable `element`): each default costs a prop
	// signal per tab. `class`, `onfocus` and `onblur` of the consumer go to the button through
	// `restProps` (see `syncRest`); the tab itself listens to `focusin` / `focusout`, which Svelte
	// delegates. The handlers of the events of the tab stay in `restProps` too, and the tab calls
	// them (see `forwardButtonEvent`).
	let {
		value,
		disabled: disabledProp,
		children,
		element = $bindable(),
		...restProps
	}: TabsTabProps = $props();

	const tabs = useTabsContext();
	let registeredValue = untrack(() => value);

	untrack(() => {
		tabs.registerTab(registeredValue, { isDisabled: Boolean(disabledProp) });
	});

	$effect(() => {
		if (!Object.is(registeredValue, value)) {
			tabs.unregisterTab(registeredValue);
			registeredValue = value;
		}
		tabs.registerTab(registeredValue, {
			isDisabled: Boolean(disabledProp),
			element: host.element as HTMLButtonElement | null
		});
	});

	// The teardown of an effect that reads nothing runs when the part goes: `onDestroy`, without
	// its code in the bundle.
	$effect(() => () => tabs.unregisterTab(registeredValue));

	// What the template shows from the tabs, in one number and one pair of ids. The template reads
	// them with plain expressions: Svelte puts an expression that calls a function in a derived of
	// its own, and a tab paid one for each call into the tabs.
	const view = $derived(
		(tabs.isSelected(value) ? SELECTED : 0) |
			(tabs.isTabDisabled(value) ? DISABLED : 0) |
			(tabs.getTabIndex(value) === 0 ? TABBABLE : 0)
	);
	const ids = $derived({ tab: tabs.getTabId(value), panel: tabs.getPanelId(value) });

	// The tab renders its own `<button>` with the state of a `Button.Root`, rather than a
	// `Button.Root`: one component less per tab, and no spread of the attributes of the tab
	// through the props of another component.
	const interaction = new ButtonInteraction();

	// One handler for every event of the tab. The button state updates first, then the tab, then
	// the handler of the consumer: the order that a `Button.Root` around the tab gave. A disabled
	// tab gets its activations prevented by `interaction`.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		interaction.update(event, (view & DISABLED) !== 0, handleEvent);
		const allowed = !event.defaultPrevented;
		switch (event.type) {
			case 'click':
				if (allowed) {
					tabs.setFocusVisible(false);
					tabs.setFocusedValue(value);
					tabs.activateTab(value);
				}
				break;
			case 'focusin':
				if (event.target === button && !(view & DISABLED)) {
					tabs.setFocusedValue(value);
					tabs.setFocusVisible(shouldShowFocusVisible(button));
				}
				break;
			case 'focusout':
				if (event.target === button && tabs.isFocused(value)) {
					tabs.setFocusedValue(null);
					tabs.setFocusVisible(false);
				}
				break;
			case 'keydown':
				if (allowed) {
					trackInteractionModality(event, button);
					if (tabs.isFocused(value)) tabs.setFocusVisible(true);
				}
				break;
			case 'mousedown':
				if (allowed) {
					trackInteractionModality(event, button);
					tabs.setFocusVisible(false);
				}
				break;
		}
		forwardButtonEvent(restProps, event);
	}

	// The client renders the button without a spread, a binding or a block for the children (see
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
	const render = browser ? tabClient : tabServer;
</script>

{#snippet tabClient()}
	<!-- `data-sync` reads a getter: a call there would be a derived per element. -->
	<button
		data-sync={host.sync}
		id={ids.tab}
		type="button"
		role="tab"
		aria-selected={view & SELECTED ? 'true' : 'false'}
		aria-controls={ids.panel}
		tabindex={view & TABBABLE ? 0 : -1}
		disabled={(view & DISABLED) !== 0}
		data-button-root="true"
		data-tabs-tab="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={(view & SELECTED) !== 0 || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !(view & DISABLED)) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !(view & DISABLED)) ||
			(restProps['data-pressed-when-expanded'] === 'true' &&
				(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true')) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !(view & DISABLED)) ||
			undefined}
		data-orientation={tabs.orientation}
		data-activation-direction={tabs.activationDirection ?? undefined}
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
		onfocusout={handleEvent}
	>
		{@render hostContent(host)}
	</button>
{/snippet}

{#snippet tabServer()}
	<button
		{...restProps}
		id={ids.tab}
		type="button"
		role="tab"
		aria-selected={view & SELECTED ? 'true' : 'false'}
		aria-controls={ids.panel}
		tabindex={view & TABBABLE ? 0 : -1}
		disabled={(view & DISABLED) !== 0}
		data-button-root="true"
		data-tabs-tab="true"
		data-tabs-value={`${value}`}
		data-tabs-value-type={typeof value}
		data-selected={(view & SELECTED) !== 0 || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !(view & DISABLED)) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !(view & DISABLED)) ||
			(restProps['data-pressed-when-expanded'] === 'true' &&
				(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true')) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !(view & DISABLED)) ||
			undefined}
		data-orientation={tabs.orientation}
		data-activation-direction={tabs.activationDirection ?? undefined}
	>
		{@render children?.()}
	</button>
{/snippet}

{@render render()}
