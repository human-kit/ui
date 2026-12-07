<script lang="ts">
	import Calendar from '../calendar/index.js';

	type Range = { start?: string; end?: string };
	type Props = {
		selectionMode?: 'single' | 'range';
		value?: string | Range | null;
		defaultValue?: string | Range;
		minValue?: string;
		maxValue?: string;
		/** Dates the calendar cannot pick. */
		unavailable?: string[];
		visibleMonths?: number;
		disabled?: boolean;
		readonly?: boolean;
		onChange?: (value: unknown) => void;
	};

	let {
		selectionMode = 'single',
		value = $bindable(),
		defaultValue,
		minValue,
		maxValue,
		unavailable = [],
		visibleMonths = 1,
		disabled = false,
		readonly = false,
		onChange
	}: Props = $props();
</script>

{#snippet parts()}
	<Calendar.TriggerPrevious>Previous</Calendar.TriggerPrevious>
	<Calendar.Heading />
	<Calendar.TriggerNext>Next</Calendar.TriggerNext>
	<Calendar.Grid>
		<Calendar.GridHeader />
		<Calendar.GridBody />
	</Calendar.Grid>
{/snippet}

{#if selectionMode === 'range'}
	<Calendar.Root
		selectionMode="range"
		aria-label="Range calendar"
		bind:value={value as Range | null | undefined}
		defaultValue={defaultValue as Range | undefined}
		{minValue}
		{maxValue}
		{visibleMonths}
		{disabled}
		{readonly}
		isDateUnavailable={(date) => unavailable.includes(date)}
		onChange={(next) => onChange?.(next)}
	>
		{@render parts()}
	</Calendar.Root>
{:else}
	<Calendar.Root
		aria-label="Calendar"
		bind:value={value as string | null | undefined}
		defaultValue={defaultValue as string | undefined}
		{minValue}
		{maxValue}
		{visibleMonths}
		{disabled}
		{readonly}
		isDateUnavailable={(date) => unavailable.includes(date)}
		onChange={(next: string) => onChange?.(next)}
	>
		{@render parts()}
	</Calendar.Root>
{/if}
<output data-testid="bound">{JSON.stringify(value)}</output>
