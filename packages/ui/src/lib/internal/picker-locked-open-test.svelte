<script lang="ts">
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { TimePicker } from '../timepicker/index.js';

	type Props = {
		picker: 'date' | 'range' | 'time';
		disabled?: boolean;
		readonly?: boolean;
		nonModal?: boolean;
	};

	let { picker, disabled = false, readonly = false, nonModal = false }: Props = $props();
</script>

{#if picker === 'date'}
	<DatePicker.Root defaultValue="2026-02-10" {disabled} {readonly}>
		<DatePicker.Input aria-label="Date" />
		<DatePicker.Trigger>Open</DatePicker.Trigger>
		<DatePicker.Popover {nonModal} aria-label="Panel">
			<DatePicker.Calendar>
				<DatePicker.TriggerNext>Next</DatePicker.TriggerNext>
				<DatePicker.Grid><DatePicker.GridBody /></DatePicker.Grid>
			</DatePicker.Calendar>
		</DatePicker.Popover>
	</DatePicker.Root>
{:else if picker === 'range'}
	<DateRangePicker.Root
		defaultValue={{ start: '2026-02-10', end: '2026-02-12' }}
		{disabled}
		{readonly}
	>
		<DateRangePicker.Input part="start" aria-label="Start" />
		<DateRangePicker.Input part="end" aria-label="End" />
		<DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
		<DateRangePicker.Popover {nonModal} aria-label="Panel">
			<DateRangePicker.Calendar>
				<DateRangePicker.TriggerNext>Next</DateRangePicker.TriggerNext>
				<DateRangePicker.Grid><DateRangePicker.GridBody /></DateRangePicker.Grid>
			</DateRangePicker.Calendar>
		</DateRangePicker.Popover>
	</DateRangePicker.Root>
{:else}
	<TimePicker.Root defaultValue="10:30" {disabled} {readonly}>
		<TimePicker.Input aria-label="Time" />
		<TimePicker.Trigger>Open</TimePicker.Trigger>
		<TimePicker.Popover {nonModal} aria-label="Panel"><TimePicker.Clock /></TimePicker.Popover>
	</TimePicker.Root>
{/if}
