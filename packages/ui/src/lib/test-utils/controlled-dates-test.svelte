<!-- The date fields with a parent that holds the value and answers each change. -->
<script lang="ts" module>
	export type PickerName = 'DatePicker' | 'DateRangePicker' | 'TimePicker';
</script>

<script lang="ts">
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { TimePicker } from '../timepicker/index.js';

	/* eslint-disable @typescript-eslint/no-explicit-any */
	type Props = {
		picker: PickerName;
		first: any;
		/** Gives the next value of the parent. */
		answer: (next: any, value: any) => any;
		closeOnSelect?: boolean;
	};
	let { picker, first, answer, closeOnSelect = true }: Props = $props();

	// svelte-ignore state_referenced_locally
	let value = $state.raw(first);
	const root = $derived({
		controlledValue: true,
		value,
		onChange: async (next: any) => {
			const answered = answer(next, value);
			// A parent that answers later, for example after its server.
			value = answered instanceof Promise ? await answered : answered;
		}
	});
</script>

{#snippet grid(Part: any)}
	<Part.Calendar>
		<Part.Grid>
			<Part.GridBody>
				{#snippet children(date: string)}<Part.BodyCell {date} />{/snippet}
			</Part.GridBody>
		</Part.Grid>
	</Part.Calendar>
{/snippet}

<form data-testid="form">
	{#if picker === 'DatePicker'}
		<DatePicker.Root {...root} {closeOnSelect}>
			<DatePicker.Input name="value" aria-label="Date">
				{#snippet children(segment)}<DatePicker.Segment {segment} />{/snippet}
			</DatePicker.Input>
			<DatePicker.Trigger>Open</DatePicker.Trigger>
			<DatePicker.Popover>{@render grid(DatePicker)}</DatePicker.Popover>
		</DatePicker.Root>
	{:else if picker === 'DateRangePicker'}
		<DateRangePicker.Root {...root} {closeOnSelect}>
			{#each ['start', 'end'] as const as part (part)}
				<DateRangePicker.Input {part} name={part} aria-label={part}>
					{#snippet children(segment)}<DateRangePicker.Segment {part} {segment} />{/snippet}
				</DateRangePicker.Input>
			{/each}
			<DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
			<DateRangePicker.Popover>{@render grid(DateRangePicker)}</DateRangePicker.Popover>
		</DateRangePicker.Root>
	{:else}
		<TimePicker.Root {...root} hourCycle={24}>
			<TimePicker.Input name="value" aria-label="Time">
				{#snippet children(segment)}<TimePicker.Segment {segment} />{/snippet}
			</TimePicker.Input>
			<TimePicker.Trigger>Open</TimePicker.Trigger>
			<TimePicker.Popover><TimePicker.Clock /></TimePicker.Popover>
		</TimePicker.Root>
	{/if}
</form>
<button type="button">Next</button>
<output data-testid="value">{JSON.stringify(value)}</output>
