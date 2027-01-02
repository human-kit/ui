<script lang="ts">
	import type { Snippet } from 'svelte';
	import { reverseSegmentRow } from '../../internal/segment-direction.svelte.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import {
		useDateRangePickerContext,
		type DateRangePickerRangePart,
		type DatePickerSegmentPart
	} from '../root/context.js';
	import DateRangePickerSegment from '../segment/date-range-picker-segment.svelte';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { isClosingRefusalMessage, placeRefusalMessage } from '../../primitives/refused-submit.js';
	import { openOnTouch } from '../../internal/open-on-touch.js';

	type DateRangePickerInputProps = Omit<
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
		part: DateRangePickerRangePart;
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
		part,
		id,
		name,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		'aria-invalid': ariaInvalid,
		onblur,
		...restProps
	}: DateRangePickerInputProps = $props();

	let groupRef: HTMLDivElement | null = $state(null);

	const dateRangePicker = useDateRangePickerContext();

	// The popover hangs from the start input, and the end input is a part of the width of the field.
	$effect(() => {
		const element = groupRef;
		const own = part;
		if (!element) return;
		dateRangePicker.setInputRef(element, own);
		return () => {
			const current = own === 'start' ? dateRangePicker.inputRef : dateRangePicker.endInputRef;
			if (current === element) dateRangePicker.setInputRef(null, own);
		};
	});
	$effect(() => {
		if (!groupRef || !dateRangePicker.opensOnTouch) return;
		return openOnTouch(groupRef, (event) => dateRangePicker.openPopover('trigger-press', event));
	});
	const segments = $derived(dateRangePicker.getSegments(part));
	const rowStyle = reverseSegmentRow(
		() => groupRef,
		() => segments,
		() => dateRangePicker.locale
	);
	const field = dateRangePicker.field;
	const formName = $derived(name ?? (field?.name && `${field.name}.${part}`));
	// svelte-ignore state_referenced_locally
	const attributes = field?.named(restProps) ?? restProps;
	const groupId = $derived(
		part === 'start' && field && !id
			? field.id
			: id
				? `${id}-group`
				: `${dateRangePicker.id}-${part}-input`
	);
	const proxyValue = $derived(dateRangePicker.value?.[part] ?? '');
	const isInvalid = $derived(
		field?.invalid ||
			ariaInvalid === true ||
			ariaInvalid === 'true' ||
			dateRangePicker.isPartInvalid(part)
	);
	const shouldRenderProxyInput = $derived(Boolean(id || formName || dateRangePicker.isRequired));
	const proxyInputStyle =
		'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

	function handleMouseDown(event: MouseEvent) {
		if (dateRangePicker.isDisabled) {
			event.preventDefault();
			return;
		}
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		dateRangePicker.setFocusVisible(false);

		const target = event.target as HTMLElement | null;
		if (target?.closest('[data-date-range-picker-segment="true"]')) {
			return;
		}

		event.preventDefault();
		dateRangePicker.focusNextPlaceholderOrLastSegment(part);
	}

	function handleFocus(event: FocusEvent) {
		if (dateRangePicker.isDisabled) {
			(event.currentTarget as HTMLElement | null)?.blur();
			dateRangePicker.syncFocusWithin();
			dateRangePicker.setFocusVisible(false);
			return;
		}
		dateRangePicker.syncFocusWithin();
		dateRangePicker.setFocusVisible(shouldShowFocusVisible(event.target as HTMLElement | null));
		// Focus arriving FROM a segment (Shift+Tab moving backwards) must not be
		// recaptured — redirecting here trapped keyboard users inside the group.
		const related = event.relatedTarget as Node | null;
		const group = event.currentTarget as HTMLElement | null;
		if (related && group && group.contains(related)) {
			return;
		}
		// Keyboard entry (Tab) and programmatic focus land on the first segment, as in the
		// RAC and Bits date fields. A click on the empty area goes through handleMouseDown.
		dateRangePicker.focusFirstSegment(part);
	}

	function handleProxyFocus(event: FocusEvent) {
		if (isClosingRefusalMessage()) return;
		if (dateRangePicker.isDisabled) {
			(event.currentTarget as HTMLElement | null)?.blur();
			dateRangePicker.syncFocusWithin();
			dateRangePicker.setFocusVisible(false);
			return;
		}
		if (groupRef) placeRefusalMessage(event.currentTarget as HTMLInputElement, groupRef);
		dateRangePicker.setFocusVisible(shouldShowFocusVisible(event.currentTarget as HTMLElement));
		dateRangePicker.focusNextPlaceholderOrLastSegment(part);
	}

	function handleBlur() {
		queueMicrotask(() => {
			dateRangePicker.syncFocusWithin();
		});
	}

	function handleFocusOut(event: FocusEvent) {
		queueMicrotask(() => {
			dateRangePicker.syncFocusWithin();
			const root = document.getElementById(dateRangePicker.id);
			const activeElement = document.activeElement;
			if (root && activeElement && root.contains(activeElement)) return;
			onblur?.(event);
		});
	}

	function handleKeydown(event: KeyboardEvent) {
		if (dateRangePicker.isDisabled) return;
		if (event.key !== 'Enter' && event.key !== ' ') return;
		// Keys bubbling up from a segment already got handled (or deliberately
		// ignored) there — re-focusing another segment on Space/Enter inside a
		// spinbutton was surprising and non-standard.
		if (event.defaultPrevented) return;
		if ((event.target as HTMLElement | null)?.closest('[data-date-range-picker-segment="true"]')) {
			return;
		}
		trackInteractionModality(event, event.currentTarget as HTMLElement);
		dateRangePicker.setFocusVisible(true);
		event.preventDefault();
		dateRangePicker.focusNextPlaceholderOrLastSegment(part);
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
		readonly={!dateRangePicker.isRequired || dateRangePicker.isReadOnly}
		required={dateRangePicker.isPartRequired(part)}
		tabindex="-1"
		autocomplete="off"
		disabled={dateRangePicker.isDisabled || undefined}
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
	aria-labelledby={field?.labelledBy && ariaLabel
		? `${field.labelledBy} ${groupId}`
		: attributes['aria-labelledby']}
	tabindex={dateRangePicker.isDisabled || dateRangePicker.focusWithin ? -1 : 0}
	data-date-range-picker-input={part}
	data-disabled={dateRangePicker.isDisabled || undefined}
	data-readonly={dateRangePicker.isReadOnly || undefined}
	data-open={dateRangePicker.open || undefined}
	data-focus-visible={dateRangePicker.focusVisible || undefined}
	data-focus-within={dateRangePicker.focusWithin || undefined}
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
			<DateRangePickerSegment {part} {segment} />
		{/if}
	{/each}
</div>
