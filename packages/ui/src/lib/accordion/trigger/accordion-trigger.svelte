<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The props that the trigger renders or handles itself: a prop of the same name does not
	// replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'onfocus',
		'onblur',
		'id',
		'type',
		'aria-expanded',
		'aria-controls',
		'disabled',
		'data-button-root',
		'data-accordion-trigger',
		'data-accordion-value',
		'data-accordion-value-type',
		'data-open',
		'data-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible',
		'data-orientation'
	]);
</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { BROWSER } from 'esm-env';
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
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';
	import { isRtl } from '../../internal/rtl.js';
	import type { AccordionTriggerProps } from '../types.js';

	type AccordionTriggerMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};
	type AccordionTriggerFocusEvent = FocusEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};
	type AccordionTriggerKeyboardEvent = KeyboardEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};

	let {
		children,
		class: className = '',
		element = $bindable<HTMLButtonElement | null>(null),
		onclick: onClickExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		...restProps
	}: AccordionTriggerProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const triggerId = () => accordion.getTriggerId(item.value);
	const panelId = () => accordion.getPanelId(item.value);

	// Not reactive: the effect below reads it after the element is in place, and the handlers
	// read it as they run.
	let buttonRef: HTMLButtonElement | null = null;
	let registeredValue = untrack(() => item.value);

	untrack(() => {
		accordion.registerItem(registeredValue, { isDisabled: item.isDisabled });
	});

	const open = () => accordion.isOpen(item.value);
	const disabled = () => accordion.isItemDisabled(item.value);
	const orientation = () => accordion.orientation;

	// The hover, press and focus state of a `Button.Root`, without its component. The handlers of
	// the trigger run after it, and they call the handlers of the consumer.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, disabled(), handleEvent);
		switch (event.type) {
			case 'click':
				if (!event.defaultPrevented) handleClick(event as AccordionTriggerMouseEvent);
				return;
			case 'keydown':
				if (!event.defaultPrevented) handleKeyDown(event as AccordionTriggerKeyboardEvent);
				return;
			case 'mousedown':
				if (!event.defaultPrevented) handleMouseDown(event as AccordionTriggerMouseEvent);
				return;
		}
		forwardButtonEvent(restProps, event);
	}

	$effect(() => {
		if (!Object.is(registeredValue, item.value)) {
			accordion.unregisterItem(registeredValue);
			registeredValue = item.value;
		}
		accordion.registerItem(registeredValue, { isDisabled: item.isDisabled, element: buttonRef });
	});

	onDestroy(() => {
		accordion.unregisterItem(registeredValue);
	});

	function moveFocus(value: ReturnType<typeof accordion.getFirstEnabledValue>) {
		if (value === null) return;
		accordion.setFocusVisible(true);
		accordion.focusValue(value);
	}

	function handleClick(event: AccordionTriggerMouseEvent) {
		if (disabled()) {
			event.preventDefault();
			onClickExternal?.(event);
			return;
		}

		accordion.setFocusVisible(false);
		accordion.setFocusedValue(item.value);
		accordion.toggleValue(item.value);
		onClickExternal?.(event);
	}

	function handleFocus(event: AccordionTriggerFocusEvent) {
		if (!disabled()) {
			accordion.setFocusedValue(item.value);
			accordion.setFocusVisible(shouldShowFocusVisible(buttonRef));
		}
		onFocusExternal?.(event);
	}

	function handleBlur(event: AccordionTriggerFocusEvent) {
		if (accordion.isFocused(item.value)) {
			accordion.setFocusedValue(null);
			accordion.setFocusVisible(false);
		}
		onBlurExternal?.(event);
	}

	function handleKeyDown(event: AccordionTriggerKeyboardEvent) {
		trackInteractionModality(event, buttonRef);
		if (accordion.isFocused(item.value)) {
			accordion.setFocusVisible(true);
		}

		if (!disabled() && !accordion.isDisabled) {
			// In horizontal orientation the arrows are physical: under RTL the
			// visual "next" trigger is the previous one in DOM order (APG).
			const horizontal = orientation() === 'horizontal';
			const rtl = horizontal && isRtl(buttonRef);
			const nextKeys = horizontal ? [rtl ? 'ArrowLeft' : 'ArrowRight'] : ['ArrowDown'];
			const previousKeys = horizontal ? [rtl ? 'ArrowRight' : 'ArrowLeft'] : ['ArrowUp'];

			if (nextKeys.includes(event.key)) {
				event.preventDefault();
				moveFocus(accordion.getNextEnabledValue(item.value, 1));
				return;
			}

			if (previousKeys.includes(event.key)) {
				event.preventDefault();
				moveFocus(accordion.getNextEnabledValue(item.value, -1));
				return;
			}

			if (event.key === 'Home') {
				event.preventDefault();
				moveFocus(accordion.getFirstEnabledValue());
				return;
			}

			if (event.key === 'End') {
				event.preventDefault();
				moveFocus(accordion.getLastEnabledValue());
				return;
			}
		}

		onKeyDownExternal?.(event);
	}

	function handleMouseDown(event: AccordionTriggerMouseEvent) {
		trackInteractionModality(event, buttonRef);
		accordion.setFocusVisible(false);
		onMouseDownExternal?.(event);
	}

	// The client renders the trigger without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => {
			buttonRef = node as HTMLButtonElement | null;
			element = buttonRef;
		},
		() => children
	);
	const render = BROWSER ? triggerClient : triggerServer;
</script>

{#snippet triggerClient()}
	<button
		id={triggerId()}
		data-sync={host.sync}
		type="button"
		aria-expanded={open() ? 'true' : 'false'}
		aria-controls={panelId()}
		disabled={disabled()}
		class={className}
		data-button-root="true"
		data-accordion-trigger="true"
		data-accordion-value={String(item.value)}
		data-accordion-value-type={typeof item.value}
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !disabled()) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !disabled()) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabled()) || undefined}
		data-orientation={orientation()}
		onfocus={handleFocus}
		onblur={handleBlur}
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
		id={triggerId()}
		type="button"
		aria-expanded={open() ? 'true' : 'false'}
		aria-controls={panelId()}
		disabled={disabled()}
		class={className}
		data-button-root="true"
		data-accordion-trigger="true"
		data-accordion-value={String(item.value)}
		data-accordion-value-type={typeof item.value}
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !disabled()) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !disabled()) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabled()) || undefined}
		data-orientation={orientation()}
	>
		{@render children?.()}
	</button>
{/snippet}

{@render render()}
