<script>
	import { Calendar } from '@human-kit/ui/calendar';

	let { tick = 0 } = $props();
	const value = $derived(`2026-03-${15 + (tick % 10)}`);
</script>

<Calendar.Root {value} selectionMode="single" aria-label="Appointment">
	<div>
		<Calendar.TriggerPrevious aria-label="Previous month">‹</Calendar.TriggerPrevious>
		<Calendar.Heading />
		<Calendar.TriggerNext aria-label="Next month">›</Calendar.TriggerNext>
	</div>
	<Calendar.Grid>
		<Calendar.GridHeader>
			{#snippet children(day)}
				<Calendar.HeaderCell>{day}</Calendar.HeaderCell>
			{/snippet}
		</Calendar.GridHeader>
		<Calendar.GridBody>
			{#snippet children(date)}
				<Calendar.BodyCell {date} />
			{/snippet}
		</Calendar.GridBody>
	</Calendar.Grid>
</Calendar.Root>
