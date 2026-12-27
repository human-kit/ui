<script lang="ts">
	import { LocaleProvider, Scheduler, type SchedulerChange } from '@human-kit/ui';

	const resources = [
		{ id: 'ana', title: 'Ana Ruiz' },
		{ id: 'tom', title: 'Tom Baker' },
		{ id: 'mei', title: 'Mei Lin' }
	];

	// One range for each person, and lunch for all of them.
	const ranges = [
		{ start: '2026-03-09T12:00:00Z', end: '2026-03-09T13:00:00Z', label: 'Lunch' },
		{
			start: '2026-03-09T15:00:00Z',
			end: '2026-03-09T18:00:00Z',
			resourceId: 'tom',
			label: 'Tom is out'
		}
	];

	let events = $state.raw([
		{
			id: 1,
			title: 'Checkup',
			resourceId: 'ana',
			start: '2026-03-09T09:00:00Z',
			end: '2026-03-09T10:00:00Z'
		},
		{
			id: 2,
			title: 'X-ray',
			resourceId: 'tom',
			start: '2026-03-09T10:30:00Z',
			end: '2026-03-09T11:30:00Z'
		},
		{
			id: 3,
			title: 'Surgery (fixed)',
			resourceId: 'mei',
			disabled: true,
			start: '2026-03-09T13:00:00Z',
			end: '2026-03-09T15:30:00Z'
		}
	]);
	let nextId = 4;

	function add({ start, end, resourceId }: SchedulerChange) {
		events = [
			...events,
			{ id: nextId++, title: 'New visit', resourceId: String(resourceId), start, end }
		];
	}

	// The time of the clock, for an event that has no room for two.
	const clock = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'UTC' });
	const startOf = (value: string) => clock.format(new Date(value));
	const line = 'border-neutral-200 dark:border-neutral-800';
	// A grip on the edge of the event that a finger or a mouse selects. The handle itself is only the
	// place that takes the press: it has no color, and it reaches 0.5rem outside of the event.
	const grip =
		"after:pointer-events-none after:absolute after:left-1/2 after:hidden after:size-3.5 after:-translate-x-1/2 after:rounded-full after:border-2 after:border-emerald-600 after:bg-white after:content-[''] group-data-handles-active:after:block data-[scheduler-resize=start]:after:top-px data-[scheduler-resize=end]:after:bottom-px dark:after:bg-neutral-950";
</script>

<!-- One language for the dates and the buttons of the demo, not the language of the browser. -->
<LocaleProvider locale="en-US">
	<Scheduler.Root
		bind:events
		{resources}
		{ranges}
		view="day"
		date="2026-03-09"
		timeZone="UTC"
		dayStart="08:00"
		dayEnd="18:00"
		snapMinutes={15}
		onCreate={add}
		classes={{
			header: `border-b bg-white dark:bg-neutral-950 ${line}`,
			resourceHeader: `border-s p-2 text-center text-sm font-medium ${line}`,
			columnHeader: 'hidden',
			axis: 'bg-white dark:bg-neutral-950',
			timeLabel: 'px-1.5 text-end text-[0.6875rem] text-neutral-500',
			slot: 'border-t border-transparent data-hour:border-neutral-100 dark:data-hour:border-neutral-900',
			column: `border-s ${line}`,
			range:
				'bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(115_115_115/0.18)_4px_5px)] data-blocked:cursor-not-allowed',
			hover: 'bg-neutral-500/10',
			selection:
				'bg-emerald-500/20 p-1 text-xs outline-none ring-1 ring-inset ring-emerald-600 data-invalid:bg-red-500/20 data-invalid:ring-red-600',
			resizeHandle: grip
		}}
		class="@container w-full border bg-white text-sm text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 {line}"
	>
		<!-- In a small box the grid shows two people and a part of the third: it scrolls to the side. -->
		<Scheduler.TimeGrid
			hideAllDay
			class="h-[min(30rem,70svh)] [--scheduler-axis-width:3.5rem] [--scheduler-column-width:7rem] @max-xl:[--scheduler-axis-width:3rem] @max-xl:[--scheduler-column-width:calc((100cqw_-_var(--scheduler-axis-width))_/_2.4)] @max-xl:[--scheduler-slot-height:1.75rem]"
		/>
		{#snippet event(item)}
			<Scheduler.Event
				{item}
				class="group border-s-2 border-emerald-600 bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-950 outline-none select-none hover:bg-emerald-200 data-disabled:border-neutral-400 data-disabled:bg-neutral-200 data-disabled:text-neutral-700 data-dragging:opacity-40 data-pressed:bg-emerald-300 data-editable:cursor-grab data-focus-visible:z-2 data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-invalid:border-red-600 data-invalid:bg-red-100 data-invalid:text-red-950 data-preview:z-2 data-preview:shadow-lg dark:bg-emerald-950 dark:text-emerald-100 dark:hover:bg-emerald-900 dark:data-pressed:bg-emerald-800 dark:data-disabled:bg-neutral-800 dark:data-disabled:text-neutral-300 dark:data-invalid:bg-red-950 dark:data-invalid:text-red-100"
			>
				<div class="truncate font-medium">{item.event.title}</div>
				<div class="range truncate opacity-75">{item.timeText}</div>
				<div class="start truncate opacity-75">{startOf(item.event.start)}</div>
			</Scheduler.Event>
		{/snippet}
	</Scheduler.Root>
</LocaleProvider>

<style>
	.start {
		display: none;
	}
	/* Not much width: the start time only, thus no time is cut in the middle of a letter. */
	@container scheduler-event (width < 8rem) {
		.range {
			display: none;
		}
		.start {
			display: block;
		}
	}
	/* A very narrow event, one of many that overlap: the title only. */
	@container scheduler-event (width < 4.5rem) {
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
