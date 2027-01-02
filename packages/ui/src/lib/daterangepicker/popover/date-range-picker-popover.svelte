<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { useDateRangePickerContext } from '../root/context.js';
	import { Popover } from '../../popover/index.js';
	import type { PopoverOpenChangeDetails } from '../../popover/root/context.js';
	import { composeEventHandlers, sanitizeDateRangePickerProps } from '../internal/strict-props.js';
	import { DATE_PICKER_CALENDAR, localize } from '../../internal/localized-strings.js';
	import {
		getInteractionModality,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { fieldAnchor } from '../../internal/field-anchor.js';
	import { keepFocusInPanel } from '../../internal/panel-focus.svelte.js';
	import { applyTriggerSelectionCloseState } from '../../datepicker/root/focus-controller.js';

	type ForbiddenPopoverProp = 'open' | 'triggerRef' | 'onOpenChange' | 'id';

	type DateRangePickerPopoverProps = Omit<
		ComponentProps<typeof Popover.Content>,
		ForbiddenPopoverProp
	>;

	const forbiddenPopoverProps: ForbiddenPopoverProp[] = [
		'open',
		'triggerRef',
		'onOpenChange',
		'id'
	];

	let {
		class: className = '',
		children,
		'aria-label': ariaLabel,
		initialFocus,
		placement = 'bottom-start',
		anchorRef,
		onmousedown: onMouseDownExternal,
		onkeydowncapture: onKeydownCaptureExternal,
		...unsafeRestProps
	}: DateRangePickerPopoverProps = $props();

	const dateRangePicker = useDateRangePickerContext();
	const dialogId = `${dateRangePicker.id}-popover`;
	const resolvedAriaLabel = $derived(
		ariaLabel ?? localize(dateRangePicker.locale, DATE_PICKER_CALENDAR)
	);
	const restProps = $derived.by(
		() =>
			sanitizeDateRangePickerProps(
				'Popover',
				unsafeRestProps as Record<string, unknown>,
				forbiddenPopoverProps
			) as Omit<ComponentProps<typeof Popover.Content>, ForbiddenPopoverProp>
	);
	const anchor = $derived.by(() => {
		if (anchorRef) return anchorRef;
		const { inputRef, endInputRef, triggerRef } = dateRangePicker;
		// A new text in the end input moves the trigger and does not change the start input, which is
		// the element that the panel watches.
		void dateRangePicker.getSegments('end');
		return fieldAnchor(inputRef, endInputRef, triggerRef);
	});
	const resolvedInitialFocus = $derived.by(() => {
		if (typeof initialFocus === 'function') {
			return () => initialFocus() ?? resolveInitialCalendarFocus();
		}
		if (initialFocus !== undefined) {
			return initialFocus;
		}
		return resolveInitialCalendarFocus;
	});

	function handleOpenChange(nextOpen: boolean, details: PopoverOpenChangeDetails) {
		dateRangePicker.onOpenChange(nextOpen, details);
		// A read-only picker has no trigger: the focus goes back to the input. After a scroll it would
		// move the page to the input again.
		if (!nextOpen && !dateRangePicker.triggerRef && details.reason !== 'scroll') {
			applyTriggerSelectionCloseState(dateRangePicker.inputRef, getInteractionModality());
		}
	}

	keepFocusInPanel(
		() => dateRangePicker.open && dateRangePicker.isDisabled,
		() => document.getElementById(dialogId)
	);

	function resolveInitialCalendarFocus(): HTMLElement | null {
		const dialog = document.getElementById(dialogId);
		const activeDayCell = dialog?.querySelector<HTMLElement>(
			'[role="button"][tabindex="0"]:is([data-date], [data-year], [data-month])'
		);
		return activeDayCell ?? null;
	}

	function handlePointerDown(event: MouseEvent) {
		trackInteractionModality(event);
	}

	function handleKeydown(event: KeyboardEvent) {
		trackInteractionModality(event);
	}
</script>

<Popover.Root
	open={dateRangePicker.open}
	triggerRef={dateRangePicker.triggerRef}
	onOpenChange={handleOpenChange}
>
	<Popover.Content
		id={dialogId}
		{placement}
		anchorRef={anchor}
		class={className}
		aria-label={resolvedAriaLabel}
		onmousedown={composeEventHandlers(handlePointerDown, onMouseDownExternal ?? undefined)}
		onkeydowncapture={composeEventHandlers(handleKeydown, onKeydownCaptureExternal ?? undefined)}
		initialFocus={resolvedInitialFocus}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{/if}
	</Popover.Content>
</Popover.Root>
