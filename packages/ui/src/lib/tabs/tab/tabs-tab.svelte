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
	id={tabs.getTabId(value)}
	type="button"
	role="tab"
	aria-selected={tabs.isSelected(value) ? 'true' : 'false'}
	aria-controls={tabs.getPanelId(value)}
	tabindex={tabs.getTabIndex(value)}
	disabled={tabs.isTabDisabled(value)}
	class={className}
	data-tabs-tab="true"
	data-tabs-value={String(value)}
	data-tabs-value-type={typeof value}
	data-selected={tabs.isSelected(value) || undefined}
	data-disabled={tabs.isTabDisabled(value) || undefined}
	data-focused={tabs.isFocused(value) || undefined}
	data-focus-visible={tabs.isFocusVisible(value) || undefined}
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
