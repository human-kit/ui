<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { Calendar } from '../../calendar/index.js';
	import { sanitizeDateRangePickerProps } from '../internal/strict-props.js';
	import { useDateRangePickerContext } from '../root/context.js';
	import type { CalendarRangeValue } from '../../calendar/root/context.svelte.js';

	type ForbiddenCalendarProp =
		| 'selectionMode'
		| 'value'
		| 'defaultValue'
		| 'onChange'
		| 'disabled'
		| 'readonly'
		| 'isDateUnavailable';

	type DateRangePickerCalendarProps = Omit<
		ComponentProps<typeof Calendar.Root>,
		ForbiddenCalendarProp
	> & {
		class?: string;
		children?: Snippet;
	};

	const forbiddenCalendarProps: ForbiddenCalendarProp[] = [
		'selectionMode',
		'value',
		'defaultValue',
		'onChange',
		'disabled',
		'readonly',
		'isDateUnavailable'
	];

	let {
		class: className = '',
		children,
		...unsafeRestProps
	}: DateRangePickerCalendarProps = $props();

	const dateRangePicker = useDateRangePickerContext();
	const restProps = $derived.by(
		() =>
			sanitizeDateRangePickerProps(
				'Calendar',
				unsafeRestProps as Record<string, unknown>,
				forbiddenCalendarProps
			) as Omit<ComponentProps<typeof Calendar.Root>, ForbiddenCalendarProp>
	);
	// `null` means "controlled and empty" for the calendar; `undefined` would
	// make it uncontrolled and keep a stale selection after the picker clears.
	const calendarValue = $derived<CalendarRangeValue | null>(
		dateRangePicker.value
			? { start: dateRangePicker.value.start, end: dateRangePicker.value.end }
			: null
	);

	function handleChange(nextValue: CalendarRangeValue | null | undefined) {
		if (!nextValue?.start || !nextValue.end) return;
		dateRangePicker.setValue({ start: nextValue.start, end: nextValue.end }, 'calendar');
	}
</script>

<Calendar.Root
	selectionMode="range"
	showOutsideDays={false}
	bind:value={() => calendarValue, handleChange}
	disabled={dateRangePicker.isDisabled}
	readonly={dateRangePicker.isReadOnly}
	minValue={dateRangePicker.minValue}
	maxValue={dateRangePicker.maxValue}
	isDateUnavailable={dateRangePicker.isDateUnavailable}
	class={className}
	{...restProps}
>
	{#if children}
		{@render children()}
	{/if}
</Calendar.Root>
