<script lang="ts">
	import { isRtl } from '../../internal/rtl.js';
	import { focusSegmentAtSide } from '../../internal/segment-direction.svelte.js';
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { DATE_PICKER_CHOOSE_DATE, localize } from '../../internal/localized-strings.js';
	import { createDefaultTriggerName } from '../../internal/default-trigger-name.svelte.js';
	import { useDateRangePickerContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	type DateRangePickerTriggerProps = Omit<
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
	}: DateRangePickerTriggerProps = $props();

	let isFocused = $state(false);
	const dateRangePicker = useDateRangePickerContext();

	// A trigger whose content has no name of its own (an icon) gets a default, in the locale of
	// the picker. An `aria-label` of the consumer replaces it.
	const triggerName = createDefaultTriggerName(() => buttonRef ?? null);
	const defaultLabel = $derived(
		triggerName.needsName ? localize(dateRangePicker.locale, DATE_PICKER_CHOOSE_DATE) : undefined
	);

	$effect(() => {
		if (dateRangePicker.isReadOnly) {
			dateRangePicker.setTriggerRef(null);
			return;
		}
		if (buttonRef) {
			dateRangePicker.setTriggerRef(buttonRef);
		}
		const registeredRef = buttonRef;
		return () => {
			if (registeredRef && dateRangePicker.triggerRef === registeredRef) {
				dateRangePicker.setTriggerRef(null);
			}
		};
	});

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		if (dateRangePicker.isDisabled) {
			isFocused = false;
			return;
		}
		if (buttonRef) {
			dateRangePicker.setTriggerRef(buttonRef);
			dateRangePicker.setActiveSegment('end', null);
			isFocused = true;
			dateRangePicker.syncFocusWithin();
			dateRangePicker.setFocusVisible(shouldShowFocusVisible(buttonRef));
		}
	}

	function handleBlur(event: FocusEvent) {
		if (consumerPrevents(restProps.onblur, event)) return;
		isFocused = false;
		queueMicrotask(() => {
			dateRangePicker.syncFocusWithin();
		});
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		if (dateRangePicker.isDisabled || dateRangePicker.isReadOnly) return;
		trackInteractionModality(event, buttonRef);
		dateRangePicker.setFocusVisible(false);
		event.preventDefault();
	}

	function handleClick(event: MouseEvent) {
		if (dateRangePicker.isDisabled || dateRangePicker.isReadOnly) return;
		if (event.detail > 0) {
			trackInteractionModality(event, buttonRef);
		}
		if (buttonRef) {
			dateRangePicker.setTriggerRef(buttonRef);
		}
		dateRangePicker.togglePopover('trigger-press', event);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (dateRangePicker.isDisabled) return;
		trackInteractionModality(event, buttonRef);
		if (event.key === 'Enter' || event.key === ' ') {
			dateRangePicker.setFocusVisible(true);
			return;
		}
		const rtl = isRtl(buttonRef);
		if (event.key !== (rtl ? 'ArrowRight' : 'ArrowLeft')) return;
		dateRangePicker.setFocusVisible(true);

		event.preventDefault();
		if (rtl) focusSegmentAtSide(event, dateRangePicker.id);
		else dateRangePicker.focusLastSegment('end');
	}
</script>

{#if !dateRangePicker.isReadOnly}
	<ButtonRoot
		bind:element={buttonRef}
		type="button"
		disabled={dateRangePicker.isDisabled}
		pressed={dateRangePicker.open || undefined}
		class={className}
		aria-label={ariaLabelProp ?? defaultLabel}
		aria-haspopup="dialog"
		aria-expanded={dateRangePicker.open}
		data-focused={isFocused || undefined}
		data-focus-visible={isFocused && dateRangePicker.focusVisible ? 'true' : undefined}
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
