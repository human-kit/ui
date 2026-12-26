<script lang="ts">
	import DateRangePicker from '../index.js';

	let selectedValue = $state('');
</script>

<DateRangePicker.Root
	defaultValue={{ start: '2026-02-10', end: '2026-02-12' }}
	onChange={(nextValue) => {
		selectedValue = nextValue ? `${nextValue.start}/${nextValue.end}` : '';
	}}
>
	<DateRangePicker.Input part="start" aria-label="Start date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="start" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<DateRangePicker.Input part="end" aria-label="End date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="end" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<DateRangePicker.Trigger>Open calendar</DateRangePicker.Trigger>

	<DateRangePicker.Popover aria-label="Calendar">
		<DateRangePicker.Calendar>
			<DateRangePicker.TriggerPrevious>Previous</DateRangePicker.TriggerPrevious>
			<DateRangePicker.ViewTrigger />
			<DateRangePicker.TriggerNext>Next</DateRangePicker.TriggerNext>
			<DateRangePicker.Grid>
				<DateRangePicker.GridHeader />
				<DateRangePicker.GridBody />
			</DateRangePicker.Grid>
			<DateRangePicker.YearGrid style="height: 160px" cellClass="cell" />
			<DateRangePicker.MonthGrid cellClass="cell" />
		</DateRangePicker.Calendar>
	</DateRangePicker.Popover>
</DateRangePicker.Root>

<output data-testid="value">{selectedValue}</output>

<style>
	:global(.cell) {
		display: block;
		height: 40px;
		width: 48px;
	}
</style>
