<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { useTimePickerContext } from '../root/context.js';
	import { Popover } from '../../popover/index.js';
	import type { PopoverOpenChangeDetails } from '../../popover/root/context.js';
	import { composeEventHandlers, sanitizeTimePickerProps } from '../internal/strict-props.js';
	import { TIME_PICKER_NAME, localize } from '../../internal/localized-strings.js';
	import {
		getInteractionModality,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { fieldAnchor } from '../../internal/field-anchor.js';
	import { applyTriggerSelectionCloseState } from '../../datepicker/root/focus-controller.js';

	type ForbiddenPopoverProp = 'open' | 'triggerRef' | 'onOpenChange' | 'id';
	type TimePickerPopoverProps = Omit<ComponentProps<typeof Popover.Content>, ForbiddenPopoverProp>;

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
	}: TimePickerPopoverProps = $props();

	const timePicker = useTimePickerContext();
	const dialogId = `${timePicker.id}-popover`;
	const restProps = $derived.by(
		() =>
			sanitizeTimePickerProps(
				'Popover',
				unsafeRestProps as Record<string, unknown>,
				forbiddenPopoverProps
			) as Omit<ComponentProps<typeof Popover.Content>, ForbiddenPopoverProp>
	);

	const anchor = $derived(anchorRef ?? fieldAnchor(timePicker.inputRef, timePicker.triggerRef));
	const resolvedInitialFocus = $derived.by(() => {
		if (typeof initialFocus === 'function') {
			return () => initialFocus() ?? resolveInitialWheelFocus();
		}
		if (initialFocus !== undefined) {
			return initialFocus;
		}
		return resolveInitialWheelFocus;
	});

	function resolveInitialWheelFocus(): HTMLElement | null {
		const dialog = document.getElementById(dialogId);
		const firstSpinbutton = dialog?.querySelector<HTMLElement>('[role="spinbutton"]');
		return firstSpinbutton ?? null;
	}

	function handleOpenChange(nextOpen: boolean, details: PopoverOpenChangeDetails) {
		timePicker.onOpenChange(nextOpen, details);
		// A read-only picker has no trigger: the focus goes back to the input. After a scroll it would
		// move the page to the input again.
		if (!nextOpen && !timePicker.triggerRef && details.reason !== 'scroll') {
			applyTriggerSelectionCloseState(timePicker.inputRef, getInteractionModality());
		}
	}

	function handlePointerDown(event: MouseEvent) {
		trackInteractionModality(event);
	}

	function handleKeydown(event: KeyboardEvent) {
		trackInteractionModality(event);
	}
</script>

<Popover.Root
	open={timePicker.open}
	triggerRef={timePicker.triggerRef}
	onOpenChange={handleOpenChange}
>
	<Popover.Content
		id={dialogId}
		{placement}
		anchorRef={anchor}
		class={className}
		aria-label={ariaLabel ?? localize(timePicker.locale, TIME_PICKER_NAME)}
		onmousedown={composeEventHandlers(handlePointerDown, onMouseDownExternal ?? undefined)}
		onkeydowncapture={composeEventHandlers(handleKeydown, onKeydownCaptureExternal ?? undefined, {
			skipExternalOnDefaultPrevented: true
		})}
		initialFocus={resolvedInitialFocus}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{/if}
	</Popover.Content>
</Popover.Root>
