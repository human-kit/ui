<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { useDatePickerContext } from '../root/context.js';
	import { Popover } from '../../popover/index.js';
	import type { PopoverOpenChangeDetails } from '../../popover/root/context.js';
	import { composeEventHandlers, sanitizeDatePickerProps } from '../internal/strict-props.js';
	import { DATE_PICKER_CALENDAR, localize } from '../../internal/localized-strings.js';
	import {
		getInteractionModality,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { fieldAnchor } from '../../internal/field-anchor.js';
	import { keepFocusInPanel } from '../../internal/panel-focus.svelte.js';
	import { applyTriggerSelectionCloseState } from '../root/focus-controller.js';

	type ForbiddenPopoverProp = 'open' | 'triggerRef' | 'onOpenChange' | 'id';

	type DatePickerPopoverProps = Omit<ComponentProps<typeof Popover.Content>, ForbiddenPopoverProp>;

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
	}: DatePickerPopoverProps = $props();

	const datePicker = useDatePickerContext();
	const dialogId = `${datePicker.id}-popover`;
	const resolvedAriaLabel = $derived(
		ariaLabel ?? localize(datePicker.locale, DATE_PICKER_CALENDAR)
	);
	const restProps = $derived.by(
		() =>
			sanitizeDatePickerProps(
				'Popover',
				unsafeRestProps as Record<string, unknown>,
				forbiddenPopoverProps
			) as Omit<ComponentProps<typeof Popover.Content>, ForbiddenPopoverProp>
	);
	const anchor = $derived(anchorRef ?? fieldAnchor(datePicker.inputRef, datePicker.triggerRef));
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
		datePicker.onOpenChange(nextOpen, details);
		// A read-only picker has no trigger: the focus goes back to the input. After a scroll it would
		// move the page to the input again.
		if (!nextOpen && !datePicker.triggerRef && details.reason !== 'scroll') {
			applyTriggerSelectionCloseState(datePicker.inputRef, getInteractionModality());
		}
	}

	keepFocusInPanel(
		() => datePicker.open && datePicker.isDisabled,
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
	open={datePicker.open}
	triggerRef={datePicker.triggerRef}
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
