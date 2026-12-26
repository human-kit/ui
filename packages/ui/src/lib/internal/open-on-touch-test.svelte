<script lang="ts">
	import DatePicker from '../datepicker/index.js';
	import DateRangePicker from '../daterangepicker/index.js';
	import TimePicker from '../timepicker/index.js';

	type Props = {
		kind: 'date' | 'range' | 'time';
		openOnTouch?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		onOpenChange?: (open: boolean, details: { reason: string }) => void;
	};
	let { kind, ...root }: Props = $props();
</script>

{#if kind === 'date'}
	<DatePicker.Root {...root}>
		<DatePicker.Input aria-label="Date" />
		<DatePicker.Trigger>Open</DatePicker.Trigger>
		<DatePicker.Popover>
			<DatePicker.Calendar>
				<DatePicker.Grid><DatePicker.GridHeader /><DatePicker.GridBody /></DatePicker.Grid>
			</DatePicker.Calendar>
		</DatePicker.Popover>
	</DatePicker.Root>
{:else if kind === 'range'}
	<DateRangePicker.Root {...root}>
		<DateRangePicker.Input part="start" aria-label="Start" />
		<DateRangePicker.Input part="end" aria-label="End" />
		<DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
		<DateRangePicker.Popover>
			<DateRangePicker.Calendar>
				<DateRangePicker.Grid>
					<DateRangePicker.GridHeader /><DateRangePicker.GridBody />
				</DateRangePicker.Grid>
			</DateRangePicker.Calendar>
		</DateRangePicker.Popover>
	</DateRangePicker.Root>
{:else}
	<TimePicker.Root {...root}>
		<TimePicker.Input aria-label="Time" />
		<TimePicker.Trigger>Open</TimePicker.Trigger>
		<TimePicker.Popover aria-label="Time"><TimePicker.Clock /></TimePicker.Popover>
	</TimePicker.Root>
{/if}
