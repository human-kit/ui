<script lang="ts">
	import type { Snippet } from 'svelte';
	import { reverseSegmentRow } from '../../internal/segment-direction.svelte.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useDatePickerContext, type DatePickerSegmentPart } from '../root/context.js';
	import DatePickerSegment from '../segment/date-picker-segment.svelte';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { isClosingRefusalMessage, placeRefusalMessage } from '../../primitives/refused-submit.js';
	import { openOnTouch } from '../../internal/open-on-touch.js';

	type DatePickerInputProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		| 'children'
		| 'class'
		| 'id'
		| 'role'
		| 'tabindex'
		| 'onmousedown'
		| 'onfocus'
		| 'onblur'
		| 'onfocusout'
		| 'onkeydown'
		| 'aria-invalid'
	> & {
		id?: string;
		/**
		 * The name of the hidden input for the form submission. That input only holds the value. It does
		 * not accept an autofill: it has `autocomplete="off"`, thus a browser and a password manager do
		 * not write in it. The user types the date in the segments.
		 */
		name?: string;
		children?: Snippet<[DatePickerSegmentPart]>;
		class?: string;
		'aria-label'?: string;
		'aria-invalid'?: HTMLAttributes<HTMLDivElement>['aria-invalid'];
		onblur?: (event: FocusEvent) => void;
	};

	let {
		id,
		name,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-invalid': ariaInvalid,
		onblur,
		...restProps
	}: DatePickerInputProps = $props();

	let groupRef: HTMLDivElement | null = $state(null);

	const datePicker = useDatePickerContext();

	// The popover hangs from the input, not from the small trigger button.
	$effect(() => {
		const element = groupRef;
		if (!element) return;
		datePicker.setInputRef(element);
		return () => {
			if (datePicker.inputRef === element) datePicker.setInputRef(null);
		};
	});
	$effect(() => {
		if (!groupRef || !datePicker.opensOnTouch) return;
		return openOnTouch(groupRef, (event) => datePicker.openPopover('trigger-press', event));
	});
	const segments = $derived(datePicker.getSegments());
	const rowStyle = reverseSegmentRow(
		() => groupRef,
		() => segments,
		() => datePicker.locale
	);
	const field = datePicker.field;
	const formName = $derived(name ?? field?.name);
	// svelte-ignore state_referenced_locally
	const attributes = field?.named(restProps) ?? restProps;
	const groupId = $derived(field && !id ? field.id : id ? `${id}-group` : `${datePicker.id}-input`);
	const proxyValue = $derived(datePicker.value ?? '');
	// The text that the user typed is invalid when the segments do not make a date that the picker
	// accepts. The part reports it, as the range picker does, and `aria-invalid` can still force it.
	const isInvalid = $derived(
		field?.invalid || ariaInvalid === true || ariaInvalid === 'true' || datePicker.isRejectedDraft
	);
	const shouldRenderProxyInput = $derived(Boolean(id || formName || datePicker.isRequired));
	const proxyInputStyle =
		'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

	function handleMouseDown(event: MouseEvent) {
		if (datePicker.isDisabled) {
			event.preventDefault();
			return;
		}
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		datePicker.setFocusVisible(false);

		const target = event.target as HTMLElement | null;
		if (target?.closest('[data-date-picker-segment="true"]')) {
			return;
		}

		event.preventDefault();
		datePicker.focusNextPlaceholderOrLastSegment();
	}

	function handleFocus(event: FocusEvent) {
		if (datePicker.isDisabled) {
			(event.currentTarget as HTMLElement | null)?.blur();
			datePicker.syncFocusWithin();
			datePicker.setFocusVisible(false);
			return;
		}
		datePicker.syncFocusWithin();
		datePicker.setFocusVisible(shouldShowFocusVisible(event.target as HTMLElement | null));
		// Focus arriving FROM a segment (Shift+Tab moving backwards) must not be
		// recaptured — redirecting here trapped keyboard users inside the group.
		const related = event.relatedTarget as Node | null;
		const group = event.currentTarget as HTMLElement | null;
		if (related && group && group.contains(related)) {
			return;
		}
		// Keyboard entry (Tab) and programmatic focus land on the first segment, as in the
		// RAC and Bits date fields. A click on the empty area goes through handleMouseDown.
		datePicker.focusFirstSegment();
	}

	function handleProxyFocus(event: FocusEvent) {
		if (isClosingRefusalMessage()) return;
		if (datePicker.isDisabled) {
			(event.currentTarget as HTMLElement | null)?.blur();
			datePicker.syncFocusWithin();
			datePicker.setFocusVisible(false);
			return;
		}
		if (groupRef) placeRefusalMessage(event.currentTarget as HTMLInputElement, groupRef);
		datePicker.setFocusVisible(shouldShowFocusVisible(event.currentTarget as HTMLElement));
		datePicker.focusNextPlaceholderOrLastSegment();
	}

	function handleBlur() {
		queueMicrotask(() => {
			datePicker.syncFocusWithin();
		});
	}

	function handleFocusOut(event: FocusEvent) {
		queueMicrotask(() => {
			datePicker.syncFocusWithin();
			const root = document.getElementById(datePicker.id);
			const activeElement = document.activeElement;
			if (root && activeElement && root.contains(activeElement)) return;
			onblur?.(event);
		});
	}

	function handleKeydown(event: KeyboardEvent) {
		if (datePicker.isDisabled) return;
		if (event.key !== 'Enter' && event.key !== ' ') return;
		// Keys bubbling up from a segment already got handled (or deliberately
		// ignored) there — re-focusing another segment on Space/Enter inside a
		// spinbutton was surprising and non-standard.
		if (event.defaultPrevented) return;
		if ((event.target as HTMLElement | null)?.closest('[data-date-picker-segment="true"]')) return;
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		datePicker.setFocusVisible(true);
		event.preventDefault();
		datePicker.focusNextPlaceholderOrLastSegment();
	}
	// A required input cannot be `readonly`: the browser does not validate it then. A text that a
	// password manager writes goes away here.
	function handleProxyInput(event: Event) {
		event.stopPropagation();
		(event.currentTarget as HTMLInputElement).value = proxyValue;
	}
</script>

{#if shouldRenderProxyInput}
	<input
		{id}
		name={formName}
		value={proxyValue}
		readonly={!datePicker.isRequired || datePicker.isReadOnly}
		required={datePicker.isRequired}
		tabindex="-1"
		autocomplete="off"
		disabled={datePicker.isDisabled || undefined}
		aria-hidden="true"
		aria-invalid={ariaInvalid}
		style={proxyInputStyle}
		onfocus={handleProxyFocus}
		oninput={handleProxyInput}
	/>
{/if}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={groupRef}
	id={groupId}
	class={className}
	{...attributes}
	style={rowStyle(attributes.style)}
	role="group"
	aria-label={ariaLabel}
	aria-labelledby={attributes['aria-labelledby'] ?? (ariaLabel ? undefined : field?.labelledBy)}
	tabindex={datePicker.isDisabled || datePicker.focusWithin ? -1 : 0}
	data-disabled={datePicker.isDisabled || undefined}
	data-readonly={datePicker.isReadOnly || undefined}
	data-open={datePicker.open || undefined}
	data-focus-visible={datePicker.focusVisible || undefined}
	data-focus-within={datePicker.focusWithin || undefined}
	data-invalid={isInvalid || undefined}
	onmousedown={handleMouseDown}
	onfocus={handleFocus}
	onblur={handleBlur}
	onfocusout={handleFocusOut}
	onkeydown={handleKeydown}
>
	{#each segments as segment, index (segment.type === 'literal' ? `literal-${index}` : segment.type)}
		{#if children}
			{@render children(segment)}
		{:else}
			<DatePickerSegment {segment} />
		{/if}
	{/each}
</div>
