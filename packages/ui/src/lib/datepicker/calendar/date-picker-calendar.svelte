<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { Calendar } from '../../calendar/index.js';
	import { sanitizeDatePickerProps } from '../internal/strict-props.js';
	import { useDatePickerContext } from '../root/context.js';

	type ForbiddenCalendarProp =
		| 'selectionMode'
		| 'value'
		| 'defaultValue'
		| 'onChange'
		| 'disabled'
		| 'readonly'
		| 'isDateUnavailable';

	type DatePickerCalendarProps = Omit<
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

	let { class: className = '', children, ...unsafeRestProps }: DatePickerCalendarProps = $props();

	const datePicker = useDatePickerContext();
	const restProps = $derived.by(
		() =>
			sanitizeDatePickerProps(
				'Calendar',
				unsafeRestProps as Record<string, unknown>,
				forbiddenCalendarProps
			) as Omit<ComponentProps<typeof Calendar.Root>, ForbiddenCalendarProp>
	);

	function handleChange(nextValue: string | null | undefined) {
		if (!nextValue) return;
		datePicker.setValue(nextValue, 'calendar');
	}
</script>

<Calendar.Root
	selectionMode="single"
	showOutsideDays={false}
	bind:value={() => datePicker.value ?? null, handleChange}
	disabled={datePicker.isDisabled}
	readonly={datePicker.isReadOnly}
	minValue={datePicker.minValue}
	maxValue={datePicker.maxValue}
	isDateUnavailable={datePicker.isDateUnavailable}
	class={className}
	{...restProps}
>
	{#if children}
		{@render children()}
	{/if}
</Calendar.Root>
