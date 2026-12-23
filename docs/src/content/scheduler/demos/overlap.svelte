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

	// The time of the clock, for an event that has no room for two.
	const clock = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'UTC' });
	const startOf = (value: string) => clock.format(new Date(value));
	const line = 'border-neutral-200 dark:border-neutral-800';
	// The last event starts at 55% of the width, and each event goes to the end of the column.
	// A grip on the edge of the event that a finger or a mouse selects. The handle itself is only the
	// place that takes the press: it has no color, and it reaches 0.5rem outside of the event.
	const grip =
		"after:pointer-events-none after:absolute after:left-1/2 after:hidden after:size-3.5 after:-translate-x-1/2 after:rounded-full after:border-2 after:border-blue-600 after:bg-white after:content-[''] group-data-handles-active:after:block data-[scheduler-resize=start]:after:top-px data-[scheduler-resize=end]:after:bottom-px dark:after:bg-neutral-950";
	// Padding at the end of the time: an event with an event after it keeps its time in the part that stays visible.
	// The percent is of the width of the event, which goes from its start to the end of the column.
	// The part that stays visible is `0.55 / (columns - 1 - 0.55 * column)` of the event, and the
	// padding is the rest. The last column has none.
	const room =
		'pe-[calc(100%_*_min(1,var(--scheduler-event-columns)_-_1_-_var(--scheduler-event-column))_*_(1_-_0.55_/_(max(var(--scheduler-event-columns)_-_1,1)_-_0.55_*_var(--scheduler-event-column))))]';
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
			resizeHandle: grip
		}}
		class="w-full max-w-90 border bg-white text-sm text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 {line}"
	>
		<Scheduler.TimeGrid
			hideAllDay
			class="h-88 [--scheduler-axis-width:3.5rem] [--scheduler-slot-height:1.375rem] pointer-coarse:[--scheduler-slot-height:1.75rem]"
		/>
		{#snippet event(item)}
			<Scheduler.Event
				{item}
				class="{overlap} group border-s-2 border-blue-600 bg-blue-100 px-1.5 py-0.5 text-xs text-blue-950 outline-none select-none hover:bg-blue-200 data-dragging:opacity-40 data-pressed:bg-blue-300 data-editable:cursor-grab data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-preview:shadow-lg dark:bg-blue-950 dark:text-blue-100 dark:hover:bg-blue-900 dark:data-pressed:bg-blue-800"
			>
				<div class="truncate font-medium">{item.event.title}</div>
				<!-- Only the time keeps out of the event after it: the title has the whole line. -->
				<div class="times {room}">
					<div class="range truncate opacity-75">{item.timeText}</div>
					<div class="start truncate opacity-75">{startOf(item.event.start)}</div>
				</div>
			</Scheduler.Event>
		{/snippet}
	</Scheduler.Root>
</LocaleProvider>

<style>
	.times {
		container: evtime / inline-size;
	}
	.start {
		display: none;
	}
	/* Not much width: the start time only, thus no time is cut in the middle of a letter. */
	@container evtime (width < 8rem) {
		.range {
			display: none;
		}
		.start {
			display: block;
		}
	}
	/* A very narrow event, one of many that overlap: the title only. */
	@container evtime (width < 4.5rem) {
		.range,
		.start {
			display: none !important;
		}
	}
	/* A short event: the title only. */
	@container scheduler-event (height < 2.25rem) {
		.range,
		.start {
			display: none !important;
		}
	}
</style>
