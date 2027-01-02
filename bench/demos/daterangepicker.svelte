<script>
	import { DateRangePicker } from '@human-kit/ui/daterangepicker';

	let { tick = 0 } = $props();
	const value = $derived({ start: '2026-03-10', end: `2026-03-${15 + (tick % 10)}` });
</script>

<DateRangePicker.Root {value}>
	<DateRangePicker.Input part="start" aria-label="Start date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="start" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<span aria-hidden="true">-</span>
	<DateRangePicker.Input part="end" aria-label="End date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="end" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<DateRangePicker.Trigger aria-label="Open calendar">▾</DateRangePicker.Trigger>
	<DateRangePicker.Popover placement="bottom">
		<DateRangePicker.Calendar>
			<div>
				<DateRangePicker.TriggerPrevious aria-label="Previous month">
					‹
				</DateRangePicker.TriggerPrevious>
				<DateRangePicker.Heading />
				<DateRangePicker.TriggerNext aria-label="Next month">›</DateRangePicker.TriggerNext>
			</div>
			<DateRangePicker.Grid>
				<DateRangePicker.GridHeader>
					{#snippet children(day)}
						<DateRangePicker.HeaderCell>{day}</DateRangePicker.HeaderCell>
					{/snippet}
				</DateRangePicker.GridHeader>
				<DateRangePicker.GridBody>
					{#snippet children(date)}
						<DateRangePicker.BodyCell {date} />
					{/snippet}
				</DateRangePicker.GridBody>
			</DateRangePicker.Grid>
		</DateRangePicker.Calendar>
	</DateRangePicker.Popover>
</DateRangePicker.Root>
