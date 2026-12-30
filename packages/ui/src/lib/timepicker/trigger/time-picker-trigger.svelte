<script lang="ts">
	import { isRtl } from '../../internal/rtl.js';
	import { focusSegmentAtSide } from '../../internal/segment-direction.svelte.js';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { TIME_PICKER_CHOOSE_TIME, localize } from '../../internal/localized-strings.js';
	import { createDefaultTriggerName } from '../../internal/default-trigger-name.svelte.js';
	import { useTimePickerContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { composeEventHandlers } from '../internal/strict-props.js';

	type TimePickerTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'children' | 'class' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
		/** The button of the trigger, for example for the `triggerRef` of a `Drawer`. */
		element?: HTMLButtonElement | null;
	};

	const generatedId = $props.id();

	let {
		children,
		class: className = '',
		element: buttonRef = $bindable(),
		onmousedown: onMouseDownExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeydownExternal,
		onclick: onClickExternal,
		...restProps
	}: TimePickerTriggerProps = $props();

	const timePicker = useTimePickerContext();

	$effect(() => {
		if (timePicker.isReadOnly) {
			timePicker.setTriggerRef(null);
			return;
		}
		if (buttonRef) {
			timePicker.setTriggerRef(buttonRef);
		}
		const registeredRef = buttonRef;
		return () => {
			if (registeredRef && timePicker.triggerRef === registeredRef) {
				timePicker.setTriggerRef(null);
			}
		};
	});

	function handleFocus() {
		if (timePicker.isDisabled) return;
		if (!buttonRef) return;
		timePicker.setTriggerRef(buttonRef);
		timePicker.setActiveSegment(null);
		timePicker.syncFocusWithin();
		timePicker.setFocusVisible(shouldShowFocusVisible(buttonRef));
	}

	function handleBlur() {
		queueMicrotask(() => {
			timePicker.syncFocusWithin();
		});
	}

	function handleMouseDown(event: MouseEvent) {
		if (timePicker.isDisabled || timePicker.isReadOnly) return;
		trackInteractionModality(event, buttonRef);
		timePicker.setFocusVisible(false);
		event.preventDefault();
	}

	function handleClick(event: MouseEvent) {
		if (timePicker.isDisabled || timePicker.isReadOnly) return;
		if (event.detail > 0) {
			trackInteractionModality(event, buttonRef);
		}
		if (buttonRef) {
			timePicker.setTriggerRef(buttonRef);
		}
		timePicker.togglePopover('trigger-press', event);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (timePicker.isDisabled) return;
		trackInteractionModality(event, buttonRef);
		if (event.key === 'Enter' || event.key === ' ') {
			timePicker.setFocusVisible(true);
			return;
		}
		const rtl = isRtl(buttonRef);
		if (event.key !== (rtl ? 'ArrowRight' : 'ArrowLeft')) return;
		timePicker.setFocusVisible(true);
		event.preventDefault();
		if (rtl) focusSegmentAtSide(event, timePicker.id);
		else timePicker.focusLastSegment();
	}

	// The hover, press and focus state of a `Button.Root`, without its component: the trigger is
	// never pending, and the full button is weight that every time picker would carry.
	const interaction = new ButtonInteraction();
	// The handlers of the trigger run first, then the one of the consumer, as they did through the
	// props of `ButtonRoot`. An external handler is read at the event, not at the mount.
	const ownHandlers: Record<string, unknown> = {
		onmousedown: composeEventHandlers(handleMouseDown, (event) =>
			onMouseDownExternal?.(event as never)
		),
		onkeydown: composeEventHandlers(handleKeydown, (event) => onKeydownExternal?.(event as never), {
			skipExternalOnDefaultPrevented: true
		}),
		onclick: composeEventHandlers(handleClick, (event) => onClickExternal?.(event as never), {
			skipExternalOnDefaultPrevented: true
		})
	};

	function handleEvent(event: Event) {
		interaction.update(event, () => timePicker.isDisabled);
		forwardButtonEvent(`on${event.type}` in ownHandlers ? ownHandlers : restProps, event);
	}

	// A trigger whose content has no name of its own (an icon) gets a default, in the locale of
	// the picker. An `aria-label` of the consumer replaces it.
	const triggerName = createDefaultTriggerName(() => buttonRef ?? null);
	const label = $derived(
		restProps['aria-label'] ??
			(triggerName.needsName ? localize(timePicker.locale, TIME_PICKER_CHOOSE_TIME) : undefined)
	);
</script>

{#if !timePicker.isReadOnly}
	<button
		{...restProps}
		bind:this={buttonRef}
		id={restProps.id ?? generatedId}
		type="button"
		disabled={timePicker.isDisabled}
		class={className}
		aria-label={label}
		aria-haspopup="dialog"
		aria-expanded={timePicker.open}
		data-button-root="true"
		data-disabled={timePicker.isDisabled || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !timePicker.isDisabled) || undefined}
		data-pressed={timePicker.open ||
			((interaction.flags & PRESSED) !== 0 && !timePicker.isDisabled) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !timePicker.isDisabled) ||
			undefined}
		onfocus={composeEventHandlers(handleFocus, onFocusExternal ?? undefined)}
		onblur={composeEventHandlers(handleBlur, onBlurExternal ?? undefined)}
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
		{#if children}
			{@render children()}
		{/if}
	</button>
{/if}
