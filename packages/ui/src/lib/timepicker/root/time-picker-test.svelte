<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import TimePicker from '../index.js';

	type Props = {
		defaultValue?: string;
		defaultOpen?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		hourCycle?: 12 | 24;
		granularity?: 'hour' | 'minute' | 'second';
		required?: boolean;
		minValue?: string;
		maxValue?: string;
		minuteStep?: number;
		showAxis?: boolean;
		popoverAriaLabel?: string;
		popoverPlacement?: ComponentProps<typeof TimePicker.Popover>['placement'];
		rootAriaLabel?: string;
		inputId?: string;
		inputName?: string;
		inputLabel?: string;
		inputAriaInvalid?: boolean;
	};

	let {
		defaultValue = '14:30',
		defaultOpen = false,
		disabled = false,
		readonly = false,
		hourCycle = 24,
		granularity = 'minute',
		required = false,
		minValue,
		maxValue,
		minuteStep = 1,
		showAxis = false,
		popoverAriaLabel = 'Time picker',
		popoverPlacement,
		rootAriaLabel,
		inputId,
		inputName,
		inputLabel,
		inputAriaInvalid
	}: Props = $props();

	let selectedValue = $state<string | null>('');
	let openState = $state((() => defaultOpen)());
	let openReason = $state('');
</script>

<TimePicker.Root
	{defaultValue}
	{defaultOpen}
	{disabled}
	{readonly}
	{hourCycle}
	{granularity}
	{required}
	{minValue}
	{maxValue}
	{minuteStep}
	aria-label={rootAriaLabel}
	onChange={(nextValue) => {
		selectedValue = nextValue;
	}}
	onOpenChange={(nextOpen, details) => {
		openState = nextOpen;
		openReason = details.reason;
	}}
>
	{#if inputLabel && inputId}
		<label for={inputId}>{inputLabel}</label>
	{/if}

	<TimePicker.Input
		id={inputId}
		name={inputName}
		aria-invalid={inputAriaInvalid}
		class="time-picker-input"
		aria-label="Time input"
	>
		{#snippet children(segment)}
			<TimePicker.Segment class="time-picker-segment" {segment} />
		{/snippet}
	</TimePicker.Input>
	<TimePicker.Trigger class="time-picker-trigger">Open time picker</TimePicker.Trigger>

	<TimePicker.Popover
		class="time-picker-popover"
		aria-label={popoverAriaLabel}
		placement={popoverPlacement}
		data-wanted={popoverPlacement}
	>
		<TimePicker.Clock class="time-picker-columns">
			{#snippet column(col)}
				<TimePicker.WheelColumn type={col.type} class="time-picker-column h-44" />
			{/snippet}
			{#if showAxis}
				<TimePicker.Axis class="h-8" />
			{/if}
		</TimePicker.Clock>
	</TimePicker.Popover>
</TimePicker.Root>

<p data-testid="time-picker-value">{selectedValue}</p>
<p data-testid="time-picker-open">{String(openState)}</p>
<p data-testid="time-picker-open-reason">{openReason}</p>
<button type="button" data-testid="outside-button">Outside</button>
