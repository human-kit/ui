<script lang="ts">
	import { LocaleProvider, Scheduler, type SchedulerChange } from '@human-kit/ui';

	const at = (id: number, title: string, start: string, end: string) => ({
		id,
		title,
		start: `2026-03-11T${start}:00Z`,
		end: `2026-03-11T${end}:00Z`
	});
	let events = $state.raw([
		at(1, 'Team sync', '08:00', '09:30'),
		at(2, 'Planning', '08:30', '09:30'),
		at(3, 'Interview with Ana', '10:00', '12:00'),
		at(4, 'Design review', '10:30', '11:30'),
		at(5, 'Budget', '11:00', '12:00'),
		at(6, 'Workshop', '12:30', '15:00'),
		at(7, 'Lunch', '13:00', '14:30'),
		at(8, 'Release notes', '13:30', '15:00'),
		at(9, 'Call with Leo', '14:00', '15:00')
	]);
	let nextId = 10;

	function add({ start, end }: SchedulerChange) {
		events = [...events, { id: nextId++, title: 'New event', start, end }];
	}

	const line = 'border-neutral-200 dark:border-neutral-800';
	// The last event starts at 55% of the width, and each event goes to the end of the column.
	const overlap =
		'z-(--scheduler-event-column) ring-1 ring-white [--scheduler-event-width:auto] [--scheduler-event-inset:calc(55%_*_var(--scheduler-event-column)_/_max(var(--scheduler-event-columns)_-_1,1))] active:z-20 data-dragging:z-20 data-focus-visible:z-20 data-preview:z-20 dark:ring-neutral-950';
</script>

<LocaleProvider locale="en-US">
	<Scheduler.Root
		bind:events
		view="day"
		date="2026-03-11"
		timeZone="UTC"
		dayStart="08:00"
		dayEnd="16:00"
		onCreate={add}
		classes={{
			columnHeader: 'hidden',
			timeLabel: 'px-1.5 text-end text-[0.6875rem] text-neutral-500',
			slot: 'border-t border-transparent data-hour:border-neutral-100 dark:data-hour:border-neutral-900',
			column: `border-s ${line}`,
			hover: 'bg-neutral-500/10',
			selection: 'bg-blue-500/20 p-1 text-xs outline-none ring-1 ring-inset ring-blue-600',
			resizeHandle: 'group-data-handles-active:bg-blue-600/40'
		}}
		class="w-full max-w-90 border bg-white text-sm text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 {line}"
	>
		<Scheduler.TimeGrid
			hideAllDay
			class="h-88 [--scheduler-axis-width:3.5rem] [--scheduler-slot-height:1.375rem]"
		/>
		{#snippet event(item)}
			<Scheduler.Event
				{item}
				class="{overlap} group border-s-2 border-blue-600 bg-blue-100 px-1.5 py-0.5 text-xs text-blue-950 outline-none select-none hover:bg-blue-200 data-dragging:opacity-40 data-editable:cursor-grab data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-preview:shadow-lg dark:bg-blue-950 dark:text-blue-100"
			>
				<div class="truncate font-medium">{item.event.title}</div>
				<div class="truncate opacity-75">{item.timeText}</div>
			</Scheduler.Event>
		{/snippet}
	</Scheduler.Root>
</LocaleProvider>
