<script lang="ts" module>
	// The bits of the rendered `view`.
	const SELECTED = 1;
	const DISABLED = 2;
	const TABBABLE = 4;
</script>

<script lang="ts">
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { onDestroy, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { LateProps } from '../../primitives/late-props.js';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED
	} from '../../primitives/button-interaction.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useTabsContext } from '../root/context.svelte.js';
	import type { TabsTabProps } from '../types.js';

	type TabsTabEvent<T extends Event> = T & { currentTarget: EventTarget & HTMLButtonElement };

	// No defaults in the destructuring (but the bindable `element`): each default costs a prop
	// signal per tab. The `onfocus` / `onblur` of the consumer go to the button through
	// `restProps`; the tab itself listens to `focusin` / `focusout`, which Svelte delegates.
	let {
		value,
		disabled: disabledProp,
		children,
		class: className,
		element = $bindable<HTMLButtonElement | null>(null),
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onmousedown: onMouseDownExternal,
		onmouseup: onMouseUpExternal,
		onpointerdown: onPointerDownExternal,
		onpointerup: onPointerUpExternal,
		onpointerover: onPointerOverExternal,
		onpointerout: onPointerOutExternal,
		onfocusin: onFocusInExternal,
		onfocusout: onFocusOutExternal,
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
		tabs.registerTab(registeredValue, { isDisabled: Boolean(disabledProp), element });
	});

	onDestroy(() => {
		tabs.unregisterTab(registeredValue);
	});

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
	// the handler of the consumer: the order that a `Button.Root` around the tab gave.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		interaction.update(event, (view & DISABLED) !== 0, handleEvent);
		switch (event.type) {
			case 'click': {
				if (event.defaultPrevented) return;
				if (tabs.isTabDisabled(value)) {
					event.preventDefault();
				} else {
					tabs.setFocusVisible(false);
					tabs.setFocusedValue(value);
					tabs.activateTab(value);
				}
				onClickExternal?.(event as TabsTabEvent<MouseEvent>);
				return;
			}
			case 'focusin':
				if (event.target === button && !tabs.isTabDisabled(value)) {
					tabs.setFocusedValue(value);
					tabs.setFocusVisible(shouldShowFocusVisible(button));
				}
				onFocusInExternal?.(event as TabsTabEvent<FocusEvent>);
				return;
			case 'focusout':
				if (event.target === button && tabs.isFocused(value)) {
					tabs.setFocusedValue(null);
					tabs.setFocusVisible(false);
				}
				onFocusOutExternal?.(event as TabsTabEvent<FocusEvent>);
				return;
			case 'keydown':
				if (event.defaultPrevented) return;
				trackInteractionModality(event, button);
				if (tabs.isFocused(value)) tabs.setFocusVisible(true);
				onKeyDownExternal?.(event as TabsTabEvent<KeyboardEvent>);
				return;
			case 'keyup':
				if (!event.defaultPrevented) onKeyUpExternal?.(event as TabsTabEvent<KeyboardEvent>);
				return;
			case 'mousedown':
				if (event.defaultPrevented) return;
				trackInteractionModality(event, button);
				tabs.setFocusVisible(false);
				onMouseDownExternal?.(event as TabsTabEvent<MouseEvent>);
				return;
			case 'pointerdown':
				if (!event.defaultPrevented) {
					onPointerDownExternal?.(event as TabsTabEvent<PointerEvent>);
				}
				return;
			case 'pointerup':
				onPointerUpExternal?.(event as TabsTabEvent<PointerEvent>);
				return;
			case 'mouseup':
				onMouseUpExternal?.(event as TabsTabEvent<MouseEvent>);
				return;
			case 'pointerover':
				onPointerOverExternal?.(event as TabsTabEvent<PointerEvent>);
				return;
			case 'pointerout':
				onPointerOutExternal?.(event as TabsTabEvent<PointerEvent>);
				return;
		}
	}

	// The children render inside the effect that hands the element to the tab (see
	// `hostContent`): one effect for both, and a different snippet later renders too.
	const host: ContentHost = {
		get content() {
			return children as ContentHost['content'];
		},
		connect(node) {
			element = node as HTMLButtonElement | null;
		}
	};

	// Two copies of the button: with the spread of `restProps`, and without it when nothing is left
	// to spread. Which copy is chosen at mount; an attribute whose name appears later (a parent
	// spread that gains a key) reaches the plain copy through `late`, without a block to
	// switch copies. The server always renders the spread.
	const render = untrack(() => browser && Reflect.ownKeys(restProps).length === 0)
		? tabPlain
		: tabWithSpread;
	const late = new LateProps(
		() => element,
		() => restProps,
		new Set()
	);
</script>

{#snippet tabWithSpread()}
	<button
		{...restProps}
		id={ids.tab}
		type="button"
		role="tab"
		aria-selected={view & SELECTED ? 'true' : 'false'}
		aria-controls={ids.panel}
		tabindex={view & TABBABLE ? 0 : -1}
		disabled={(view & DISABLED) !== 0}
		class={className || undefined}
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

{#snippet tabPlain()}
	<button
		data-late-props={late.track}
		id={ids.tab}
		type="button"
		role="tab"
		aria-selected={view & SELECTED ? 'true' : 'false'}
		aria-controls={ids.panel}
		tabindex={view & TABBABLE ? 0 : -1}
		disabled={(view & DISABLED) !== 0}
		class={className || undefined}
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

{@render render()}
