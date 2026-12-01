<script lang="ts" module>
	// The bits of the rendered `view`.
	const SELECTED = 1;
	const DISABLED = 2;
	const FOCUSED = 4;
	const FOCUS_VISIBLE = 8;
	const TABBABLE = 16;
</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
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
		onmousedown: onMouseDownExternal,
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
			(tabs.isFocused(value) ? FOCUSED : 0) |
			(tabs.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
			(tabs.getTabIndex(value) === 0 ? TABBABLE : 0)
	);
	const ids = $derived({ tab: tabs.getTabId(value), panel: tabs.getPanelId(value) });

	// One handler for every event that the tab adds to the button: one closure per tab rather
	// than one per event.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		switch (event.type) {
			case 'click': {
				const click = event as TabsTabEvent<MouseEvent>;
				if (tabs.isTabDisabled(value)) {
					event.preventDefault();
				} else {
					tabs.setFocusVisible(false);
					tabs.setFocusedValue(value);
					tabs.activateTab(value);
				}
				onClickExternal?.(click);
				return;
			}
			case 'focusin':
				if (event.target !== button) return;
				if (!tabs.isTabDisabled(value)) {
					tabs.setFocusedValue(value);
					tabs.setFocusVisible(shouldShowFocusVisible(button));
				}
				return;
			case 'focusout':
				if (event.target !== button) return;
				if (tabs.isFocused(value)) {
					tabs.setFocusedValue(null);
					tabs.setFocusVisible(false);
				}
				return;
			case 'keydown': {
				const keyboard = event as TabsTabEvent<KeyboardEvent>;
				trackInteractionModality(event, button);
				if (tabs.isFocused(value)) tabs.setFocusVisible(true);
				onKeyDownExternal?.(keyboard);
				return;
			}
			case 'mousedown': {
				const mouse = event as TabsTabEvent<MouseEvent>;
				trackInteractionModality(event, button);
				tabs.setFocusVisible(false);
				onMouseDownExternal?.(mouse);
				return;
			}
		}
	}
</script>

<ButtonRoot
	{...restProps}
	bind:element
	id={ids.tab}
	type="button"
	role="tab"
	aria-selected={view & SELECTED ? 'true' : 'false'}
	aria-controls={ids.panel}
	tabindex={view & TABBABLE ? 0 : -1}
	disabled={(view & DISABLED) !== 0}
	class={className}
	data-tabs-tab="true"
	data-tabs-value={`${value}`}
	data-tabs-value-type={typeof value}
	data-selected={(view & SELECTED) !== 0 || undefined}
	data-disabled={(view & DISABLED) !== 0 || undefined}
	data-focused={(view & FOCUSED) !== 0 || undefined}
	data-focus-visible={(view & FOCUS_VISIBLE) !== 0 || undefined}
	data-orientation={tabs.orientation}
	data-activation-direction={tabs.activationDirection ?? undefined}
	onclick={handleEvent}
	onfocusin={handleEvent}
	onfocusout={handleEvent}
	onkeydown={handleEvent}
	onmousedown={handleEvent}
>
	{@render children?.()}
</ButtonRoot>
