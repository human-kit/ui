<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { DATE_PICKER_CHOOSE_DATE, localize } from '../../internal/localized-strings.js';
	import { useDatePickerContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';

	type DatePickerTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'children' | 'class' | 'onclick' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
	};

	let {
		children,
		class: className = '',
		'aria-label': ariaLabelProp,
		...restProps
	}: DatePickerTriggerProps = $props();

	let buttonRef: HTMLButtonElement | null = $state(null);
	let isFocused = $state(false);
	const datePicker = useDatePickerContext();

	// A trigger with an icon and no text has no name. The default is in the locale of the picker.
	// A trigger with text keeps that text as its name, and an `aria-label` of the consumer, set
	// after the default, replaces it.
	// Read once the button is in the page; the text of a trigger does not change under it.
	const hasText = $derived(((buttonRef as HTMLElement | null)?.textContent ?? '').trim() !== '');
	const defaultLabel = $derived(
		hasText ? undefined : localize(datePicker.locale, DATE_PICKER_CHOOSE_DATE)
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

	function handleFocus() {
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

	function handleBlur() {
		isFocused = false;
		queueMicrotask(() => {
			datePicker.syncFocusWithin();
		});
	}

	function handleMouseDown(event: MouseEvent) {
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
		if (datePicker.isDisabled) return;
		trackInteractionModality(event, buttonRef);
		if (event.key === 'Enter' || event.key === ' ') {
			datePicker.setFocusVisible(true);
			return;
		}
		if (event.key !== 'ArrowLeft') return;
		datePicker.setFocusVisible(true);

		event.preventDefault();
		datePicker.focusLastSegment();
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
		onmousedown={handleMouseDown}
		onfocus={handleFocus}
		onblur={handleBlur}
		onkeydown={handleKeydown}
		onclick={handleClick}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{/if}
	</ButtonRoot>
{/if}
