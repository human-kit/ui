<script>
	import { DatePicker } from '@human-kit/ui/datepicker';

	let { tick = 0 } = $props();
	const value = $derived(`2026-03-${15 + (tick % 10)}`);
</script>

<DatePicker.Root {value}>
	<DatePicker.Input aria-label="Date">
		{#snippet children(segment)}
			<DatePicker.Segment {segment} />
		{/snippet}
	</DatePicker.Input>
	<DatePicker.Trigger aria-label="Open calendar">▾</DatePicker.Trigger>
	<DatePicker.Popover placement="bottom">
		<DatePicker.Calendar>
			<div>
				<DatePicker.TriggerPrevious aria-label="Previous month">‹</DatePicker.TriggerPrevious>
				<DatePicker.Heading />
				<DatePicker.TriggerNext aria-label="Next month">›</DatePicker.TriggerNext>
			</div>
			<DatePicker.Grid>
				<DatePicker.GridHeader>
					{#snippet children(day)}
						<DatePicker.HeaderCell>{day}</DatePicker.HeaderCell>
					{/snippet}
				</DatePicker.GridHeader>
				<DatePicker.GridBody>
					{#snippet children(date)}
						<DatePicker.BodyCell {date} />
					{/snippet}
				</DatePicker.GridBody>
			</DatePicker.Grid>
		</DatePicker.Calendar>
	</DatePicker.Popover>
</DatePicker.Root>
