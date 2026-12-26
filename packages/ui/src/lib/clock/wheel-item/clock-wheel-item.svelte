<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { useClockContext, type ClockEditableSegmentType } from '../root/context.js';

	type TimePickerWheelOption = {
		value: string;
		label: string;
		disabled: boolean;
	};

	type TimePickerWheelItemProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'onclick'
	> & {
		type: ClockEditableSegmentType;
		option: TimePickerWheelOption;
		selected?: boolean;
		onRequestCenter?: () => void;
		class?: string;
	};

	let {
		type,
		option,
		selected = false,
		onRequestCenter,
		class: className = '',
		...restProps
	}: TimePickerWheelItemProps = $props();

	/**
	 * The server cannot scroll the wheel to the selected item, and it does not know the height of an
	 * item. It moves each item up by that height for each item before the selected one: the wheel
	 * then looks as after the scroll. The first render of the client takes it away and scrolls.
	 */
	const serverTranslate = browser ? undefined : centerOnServer(useClockContext());

	function centerOnServer(clock: ReturnType<typeof useClockContext>) {
		return () => {
			const selectedValue =
				clock.getSelectedWheelValue(type) ?? clock.getPlaceholderWheelValue(type);
			const index = clock.getWheelOptions(type).findIndex(({ value }) => value === selectedValue);
			return `0 ${-100 * Math.max(index, 0) - 50}%`;
		};
	}

	function handleClick(event: MouseEvent) {
		if (!onRequestCenter) return;
		// Mark the click as handled so the wheel-column container (which also
		// listens for clicks to support custom snippet items) doesn't issue a
		// duplicate center request for the same click.
		event.preventDefault();
		onRequestCenter();
	}
</script>

<div
	data-wheel-item
	data-type={type}
	data-value={option.value}
	data-disabled={option.disabled || undefined}
	data-selected={selected || undefined}
	data-centered={selected || undefined}
	aria-hidden="true"
	class={className}
	onclick={handleClick}
	{...restProps}
	style:translate={serverTranslate?.()}
>
	{option.label}
</div>
