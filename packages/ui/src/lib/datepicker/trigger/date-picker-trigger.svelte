<script lang="ts">
	import { isRtl } from '../../internal/rtl.js';
	import { focusSegmentAtSide } from '../../internal/segment-direction.svelte.js';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { DATE_PICKER_CHOOSE_DATE, localize } from '../../internal/localized-strings.js';
	import { createDefaultTriggerName } from '../../internal/default-trigger-name.svelte.js';
	import { useDatePickerContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	type DatePickerTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'children' | 'class' | 'onclick' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
		/** The button of the trigger, for example for the `triggerRef` of a `Drawer`. */
		element?: HTMLButtonElement | null;
	};

	let {
		children,
		class: className = '',
		element: buttonRef = $bindable(),
		'aria-label': ariaLabelProp,
		...restProps
	}: DatePickerTriggerProps = $props();

	let isFocused = $state(false);
	const datePicker = useDatePickerContext();

	// A trigger whose content has no name of its own (an icon) gets a default, in the locale of
	// the picker. An `aria-label` of the consumer replaces it.
	const triggerName = createDefaultTriggerName(() => buttonRef ?? null);
	const defaultLabel = $derived(
		triggerName.needsName ? localize(datePicker.locale, DATE_PICKER_CHOOSE_DATE) : undefined
	);

	$effect(() => {
		if (datePicker.isReadOnly) {
			datePicker.setTriggerRef(null);
			return;
		}
		if (buttonRef) {
			datePicker.setTriggerRef(buttonRef);
		}
		const registeredRef = buttonRef;
		return () => {
			if (registeredRef && datePicker.triggerRef === registeredRef) {
				datePicker.setTriggerRef(null);
			}
		};
	});

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		if (datePicker.isDisabled) {
			isFocused = false;
			return;
		}
		if (buttonRef) {
			datePicker.setTriggerRef(buttonRef);
			datePicker.setActiveSegment(null);
			isFocused = true;
			datePicker.syncFocusWithin();
			datePicker.setFocusVisible(shouldShowFocusVisible(buttonRef));
		}
	}

	function handleBlur(event: FocusEvent) {
		if (consumerPrevents(restProps.onblur, event)) return;
		isFocused = false;
		queueMicrotask(() => {
			datePicker.syncFocusWithin();
		});
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		if (datePicker.isDisabled || datePicker.isReadOnly) return;
		trackInteractionModality(event, buttonRef);
		datePicker.setFocusVisible(false);
		event.preventDefault();
	}

	function handleClick(event: MouseEvent) {
		if (datePicker.isDisabled || datePicker.isReadOnly) return;
		if (event.detail > 0) {
			trackInteractionModality(event, buttonRef);
		}
		if (buttonRef) {
			datePicker.setTriggerRef(buttonRef);
		}
		datePicker.togglePopover('trigger-press', event);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (datePicker.isDisabled) return;
		trackInteractionModality(event, buttonRef);
		if (event.key === 'Enter' || event.key === ' ') {
			datePicker.setFocusVisible(true);
			return;
		}
		const rtl = isRtl(buttonRef);
		if (event.key !== (rtl ? 'ArrowRight' : 'ArrowLeft')) return;
		datePicker.setFocusVisible(true);

		event.preventDefault();
		if (rtl) focusSegmentAtSide(event, datePicker.id);
		else datePicker.focusLastSegment();
	}
</script>

{#if !datePicker.isReadOnly}
	<ButtonRoot
		bind:element={buttonRef}
		type="button"
		disabled={datePicker.isDisabled}
		pressed={datePicker.open || undefined}
		class={className}
		aria-label={ariaLabelProp ?? defaultLabel}
		aria-haspopup="dialog"
		aria-expanded={datePicker.open}
		data-focused={isFocused || undefined}
		data-focus-visible={isFocused && datePicker.focusVisible ? 'true' : undefined}
		onclick={handleClick}
		{...restProps}
		onmousedown={handleMouseDown}
		onfocus={handleFocus}
		onblur={handleBlur}
		onkeydown={handleKeydown}
	>
		{#if children}
			{@render children()}
		{/if}
	</ButtonRoot>
{/if}
