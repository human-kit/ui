<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The props that the trigger renders or handles itself: a prop of the same name does not
	// replace them. The names of Svelte too: the trigger reads the props object itself (see
	// `Button.Root`).
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'element',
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
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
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

	// `class`, `onfocus` and `onblur` reach the button with the other props (see `syncRest`); the
	// trigger itself listens to `focusin` / `focusout`, which Svelte delegates. The handlers of
	// the events of the trigger stay in the props too, and the trigger calls them (see
	// `forwardButtonEvent`). `element` is named only to declare it bindable: `writeBindable`
	// writes the binding, and Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: AccordionTriggerProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`).
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as AccordionTriggerProps & Record<string | symbol, unknown>;

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	// Not reactive: the effect below reads it after the element is in place, and the handlers
	// read it as they run.
	let buttonRef: HTMLButtonElement | null = null;
	let registeredValue = untrack(() => item.value);

	untrack(() => {
		accordion.registerItem(registeredValue, { isDisabled: item.isDisabled });
	});

	// Getters, not functions: Svelte memoizes each template expression that calls a function in a
	// derived of its own, and an item renders many of them.
	const state = {
		get open() {
			return accordion.isOpen(item.value);
		},
		get disabled() {
			return accordion.isItemDisabled(item.value);
		}
	};

	// The hover, press and focus state of a `Button.Root`, without its component. The trigger
	// handles the event after it, then the handler of the consumer runs; a disabled trigger gets
	// its activations prevented by `interaction`.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, state.disabled, handleEvent);
		const allowed = !event.defaultPrevented;
		switch (event.type) {
			case 'click':
				if (allowed) {
					accordion.setFocusVisible(false);
					accordion.setFocusedValue(item.value);
					accordion.toggleValue(item.value);
				}
				break;
			case 'keydown':
				if (allowed) handleKeyDown(event as KeyboardEvent);
				break;
			case 'mousedown':
				if (allowed) {
					trackInteractionModality(event, buttonRef);
					accordion.setFocusVisible(false);
				}
				break;
			case 'focusin':
				if (event.target === buttonRef && !state.disabled) {
					accordion.setFocusedValue(item.value);
					accordion.setFocusVisible(shouldShowFocusVisible(buttonRef));
				}
				break;
			case 'focusout':
				if (event.target === buttonRef && accordion.isFocused(item.value)) {
					accordion.setFocusedValue(null);
					accordion.setFocusVisible(false);
				}
				break;
		}
		forwardButtonEvent(own, event);
	}

	$effect(() => {
		if (!Object.is(registeredValue, item.value)) {
			accordion.unregisterItem(registeredValue);
			registeredValue = item.value;
		}
		accordion.registerItem(registeredValue, { isDisabled: item.isDisabled, element: buttonRef });
	});

	// The teardown of an effect that reads nothing runs when the part goes: `onDestroy`, without
	// its code in the bundle.
	$effect(() => () => accordion.unregisterItem(registeredValue));

	function moveFocus(value: ReturnType<typeof accordion.getFirstEnabledValue>) {
		if (value === null) return;
		accordion.setFocusVisible(true);
		accordion.focusValue(value);
	}

	// A key that moves the focus is prevented: the handler of the consumer does not get it.
	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, buttonRef);
		if (accordion.isFocused(item.value)) {
			accordion.setFocusVisible(true);
		}

		if (state.disabled || accordion.isDisabled) return;
		// In horizontal orientation the arrows are physical: under RTL the visual "next" trigger
		// is the previous one in DOM order (APG).
		const horizontal = accordion.orientation === 'horizontal';
		const rtl = horizontal && isRtl(buttonRef);
		const key = event.key;
		const target =
			key === (horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown')
				? accordion.getNextEnabledValue(item.value, 1)
				: key === (horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp')
					? accordion.getNextEnabledValue(item.value, -1)
					: key === 'Home'
						? accordion.getFirstEnabledValue()
						: key === 'End'
							? accordion.getLastEnabledValue()
							: undefined;
		if (target === undefined) return;
		event.preventDefault();
		moveFocus(target);
	}

	// The client renders the trigger without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `browser` is a constant of the build, read here
	// so that a bundler drops the server copy.
	const host = new ElementPart(own, OWN_PROPS, undefined, (node) => {
		buttonRef = node as HTMLButtonElement | null;
		writeBindable(own, 'element', node);
	});
	const render = browser ? triggerClient : triggerServer;
</script>

{#snippet triggerClient()}
	<button
		id={item.triggerId}
		data-sync={host.sync}
		type="button"
		aria-expanded={state.open ? 'true' : 'false'}
		aria-controls={item.panelId}
		disabled={state.disabled}
		data-button-root="true"
		data-accordion-trigger="true"
		data-accordion-value={`${item.value}`}
		data-accordion-value-type={typeof item.value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !state.disabled) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !state.disabled) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !state.disabled) || undefined}
		data-orientation={accordion.orientation}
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
		{...serverRest(own, OWN_PROPS)}
		id={item.triggerId}
		type="button"
		aria-expanded={state.open ? 'true' : 'false'}
		aria-controls={item.panelId}
		disabled={state.disabled}
		data-button-root="true"
		data-accordion-trigger="true"
		data-accordion-value={`${item.value}`}
		data-accordion-value-type={typeof item.value}
		data-open={state.open || undefined}
		data-disabled={state.disabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !state.disabled) || undefined}
		data-pressed={((interaction.flags & PRESSED) !== 0 && !state.disabled) || undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !state.disabled) || undefined}
		data-orientation={accordion.orientation}
	>
		{@render own.children?.()}
	</button>
{/snippet}

{@render render()}
