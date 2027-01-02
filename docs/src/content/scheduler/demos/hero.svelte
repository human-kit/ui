<script lang="ts">
	import {
		Button,
		LocaleProvider,
		Scheduler,
		ToggleGroup,
		type SchedulerChange,
		type SchedulerView
	} from '@human-kit/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let view = $state<SchedulerView>('week');
	let events = $state.raw([
		{ id: 8, title: 'Standup', start: '2026-03-11T09:00:00Z', end: '2026-03-11T09:45:00Z' },
		{ id: 9, title: 'Planning', start: '2026-03-11T09:15:00Z', end: '2026-03-11T10:30:00Z' },
		{ id: 1, title: 'Team sync', start: '2026-03-09T09:00:00Z', end: '2026-03-09T10:00:00Z' },
		{ id: 2, title: 'Design review', start: '2026-03-09T09:30:00Z', end: '2026-03-09T11:00:00Z' },
		{ id: 3, title: 'Lunch with Ana', start: '2026-03-10T12:00:00Z', end: '2026-03-10T13:00:00Z' },
		{ id: 4, title: 'Conference', start: '2026-03-10', end: '2026-03-12' },
		{ id: 5, title: 'Release', start: '2026-03-13', end: '2026-03-13' },
		{ id: 6, title: 'Interview', start: '2026-03-12T10:00:00Z', end: '2026-03-12T11:30:00Z' },
		{ id: 7, title: 'Retro', start: '2026-03-13T14:00:00Z', end: '2026-03-13T15:00:00Z' }
	]);
	let nextId = 10;

	// A drop with a finger is easy to do by mistake. The demo keeps the events from before the last
	// change, and a message offers them back. The new event is marked.
	let last = $state.raw<{ events: typeof events; text: string } | null>(null);
	let added = $state<number | null>(null);

	function add({ start, end }: SchedulerChange) {
		last = { events, text: 'New event added.' };
		picked = null;
		added = nextId++;
		events = [...events, { id: added, title: 'New event', start, end }];
	}

	function undo() {
		if (last) events = last.events;
		last = added = null;
	}

	// A tap on an event shows its details in the same row. A phone has no room for a panel next to it.
	let picked = $state.raw<(typeof events)[number] | null>(null);
	const when = new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'UTC'
	});
	const day = new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	});
	const describe = (event: (typeof events)[number]) =>
		event.start.includes('T')
			? when.format(new Date(event.start))
			: `${day.format(new Date(event.start))}, all day`;

	const views: SchedulerView[] = ['day', 'week', 'month', 'agenda'];
	// A heading that stays on one line, also in a small box.
	const format = {
		day: { weekday: 'short', month: 'short', day: 'numeric' },
		week: { month: 'short', day: 'numeric' },
		agenda: { month: 'short', day: 'numeric' }
	} as const;
	const control =
		'inline-flex h-8 pointer-coarse:h-10 min-w-8 pointer-coarse:min-w-10 items-center justify-center px-2 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-blue-600 dark:text-neutral-200 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700';
	const tab =
		'data-selected:bg-neutral-900 data-selected:text-white data-selected:data-hovered:bg-neutral-900 data-selected:data-pressed:bg-neutral-700 dark:data-selected:bg-white dark:data-selected:text-neutral-900 dark:data-selected:data-hovered:bg-white dark:data-selected:data-pressed:bg-neutral-300';
	const line = 'border-neutral-200 dark:border-neutral-800';
	// A grip on the edge of the event that a finger or a mouse selects. The handle itself is only the
	// place that takes the press: it has no color, and it reaches 0.5rem outside of the event.
	const grip =
		"after:pointer-events-none after:absolute after:hidden after:size-3.5 after:rounded-full after:border-2 after:border-blue-600 after:bg-white after:content-[''] group-data-handles-active:after:block dark:after:bg-neutral-950 " +
		'not-group-data-bar:after:left-1/2 not-group-data-bar:after:-translate-x-1/2 not-group-data-bar:data-[scheduler-resize=start]:after:top-px not-group-data-bar:data-[scheduler-resize=end]:after:bottom-px ' +
		'group-data-bar:after:top-1/2 group-data-bar:after:-translate-y-1/2 group-data-bar:data-[scheduler-resize=start]:after:start-px group-data-bar:data-[scheduler-resize=end]:after:end-px';
	// Equal columns are too narrow for a title when the week has little room: each event then goes
	// partly over the one before it. The scheduler measures its own width (`@container`).
	// Padding at the end: a card with a card after it keeps its text in the part that stays visible.
	const room =
		'@max-5xl:@min-lg:data-[view=week]:pe-[calc((100%_-_55%_*_(var(--scheduler-event-column)_+_1)_/_max(var(--scheduler-event-columns)_-_1,1))_*_min(1,var(--scheduler-event-columns)_-_1_-_var(--scheduler-event-column)))]';
	const overlap =
		'@max-5xl:@min-lg:data-[view=week]:z-(--scheduler-event-column) @max-5xl:@min-lg:data-[view=week]:ring-1 @max-5xl:@min-lg:data-[view=week]:ring-white @max-5xl:@min-lg:data-[view=week]:[--scheduler-event-inset:calc(55%_*_var(--scheduler-event-column)_/_max(var(--scheduler-event-columns)_-_1,1))] @max-5xl:@min-lg:data-[view=week]:[--scheduler-event-width:auto] @max-5xl:@min-lg:data-[view=week]:active:z-20 dark:@max-5xl:@min-lg:data-[view=week]:ring-neutral-950';
	// The time of the clock, for a card that has no room for two.
	const clock = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'UTC' });
	const startOf = (value: string) => clock.format(new Date(value));
</script>

<!-- One language for the dates and the buttons of the demo, not the language of the browser. -->
<LocaleProvider locale="en-US">
	<Scheduler.Root
		bind:events
		bind:view
		date="2026-03-11"
		timeZone="UTC"
		firstDayOfWeek="mon"
		onCreate={add}
		onEventPress={(event) => (picked = event)}
		onEventChange={() => {
			last = { events, text: 'Event changed.' };
			added = picked = null;
		}}
		classes={{
			header: `border-b bg-white dark:bg-neutral-950 ${line}`,
			columnHeader: `border-s p-1.5 text-center @max-lg:text-start text-xs text-neutral-500 data-today:font-semibold data-today:text-blue-600 ${line}`,
			allDayCell: `border-s border-t ${line}`,
			allDayLabel: 'bg-white px-1.5 text-end text-[0.6875rem] text-neutral-500 dark:bg-neutral-950',
			axis: 'bg-white dark:bg-neutral-950',
			timeLabel: 'px-1.5 text-end text-[0.6875rem] text-neutral-500',
			slot: 'border-t border-transparent data-hour:border-neutral-100 dark:data-hour:border-neutral-900',
			column: `border-s @max-lg:snap-start ${line}`,
			hover: 'bg-neutral-500/10',
			selection: 'bg-blue-500/20 p-1 text-xs outline-none ring-1 ring-inset ring-blue-600',
			resizeHandle: grip,
			now: 'z-10 h-0.5 bg-red-500',
			weekday: 'p-1.5 text-center text-xs text-neutral-500',
			day: `border-s border-t outline-none data-focus-visible:ring-2 data-focus-visible:ring-inset data-focus-visible:ring-blue-600 data-outside-month:text-neutral-400 dark:data-outside-month:text-neutral-600 ${line}`,
			dayLabel:
				'inline-flex cursor-pointer items-center justify-center p-1.5 text-xs pointer-coarse:size-10',
			more: 'px-1.5 text-xs text-neutral-500 hover:underline',
			agendaDay: `flex flex-col gap-1 border-b p-2 ${line}`,
			agendaHeader: 'text-xs text-neutral-500'
		}}
		class="@container w-full border bg-white text-sm text-neutral-900 data-dragging:cursor-grabbing data-dragging:**:cursor-grabbing dark:bg-neutral-950 dark:text-neutral-100 {line}"
	>
		<!-- A small box has two rows: the dates and the arrows, then the views. -->
		<div class="flex flex-wrap items-center gap-x-1 gap-y-1 border-b p-2 @xl:flex-nowrap {line}">
			<Scheduler.Heading
				{format}
				class="order-1 m-0 min-w-0 flex-1 truncate ps-1 text-sm font-medium @xl:order-2 @xl:ps-2"
			/>
			<div class="order-2 flex items-center gap-1 @xl:order-1">
				<Scheduler.TriggerToday class="{control} border {line}">Today</Scheduler.TriggerToday>
				<Scheduler.TriggerPrevious class={control}>
					<ChevronLeft class="size-4 rtl:-scale-x-100" />
				</Scheduler.TriggerPrevious>
				<Scheduler.TriggerNext class={control}>
					<ChevronRight class="size-4 rtl:-scale-x-100" />
				</Scheduler.TriggerNext>
			</div>
			<ToggleGroup.Root
				value={[view]}
				onChange={(next) => next[0] && (view = next[0] as SchedulerView)}
				disallowEmptySelection
				aria-label="View"
				class="order-3 grid w-full grid-cols-4 border {line} @xl:flex @xl:w-auto"
			>
				{#each views as name (name)}
					<ToggleGroup.Item value={name} class="{control} capitalize {tab}">
						{name}
					</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>

		<!-- One row that is always there: a message must not push the calendar away from the finger.
		     It is one live region, thus a screen reader hears the message when it gets text. -->
		<div
			role="status"
			class="flex h-9 items-center gap-2 border-b ps-2 text-xs pointer-coarse:h-11 {line}"
		>
			{#if picked}
				<span class="min-w-0 flex-1 truncate">
					<span class="font-medium">{picked.title}</span>
					{describe(picked)}
				</span>
				<Button.Root class={control} onclick={() => (picked = null)}>Close</Button.Root>
			{:else if last}
				<span class="min-w-0 truncate">{last.text}</span>
				<Button.Root
					class="{control} font-medium text-blue-700 underline dark:text-blue-300"
					onclick={undo}
				>
					Undo
				</Button.Root>
			{:else}
				<span class="min-w-0 truncate text-neutral-500">Move an event, or add one.</span>
			{/if}
		</div>

		<!-- In a box as narrow as a phone the grid shows one day, and the next one starts at the edge: it scrolls, and a swipe stops at the start of a day. -->
		<Scheduler.TimeGrid
			class="h-[min(32rem,70svh)] @max-lg:snap-x @max-lg:snap-mandatory @max-lg:scroll-ps-(--scheduler-axis-width) [--scheduler-axis-width:3rem] [--scheduler-slot-height:1.375rem] @max-lg:[--scheduler-column-width:calc(100cqw_-_var(--scheduler-axis-width)_-_1.5rem)] @max-lg:[--scheduler-slot-height:2rem] @xl:[--scheduler-axis-width:3.5rem]"
		/>
		<Scheduler.MonthGrid
			class="h-[30rem] overflow-auto pointer-coarse:[--scheduler-day-label-height:2.5rem]"
		/>
		<Scheduler.Agenda class="h-96 overflow-auto" />

		{#snippet event(item)}
			<Scheduler.Event
				{item}
				data-new={item.event.id === added ? 'true' : undefined}
				class="{overlap} {room} data-preview:[--scheduler-event-inset:0px]! data-preview:[--scheduler-event-width:calc(100%_-_var(--scheduler-event-gap,1px))]! data-preview:pe-1.5! group border-s-2 border-blue-600 bg-blue-100 data-[new=true]:ring-2 data-[new=true]:ring-blue-600 px-1.5 py-0.5 text-xs text-blue-950 outline-none select-none hover:bg-blue-200 data-pressed:bg-blue-300 data-dragging:z-20 data-dragging:opacity-40 data-editable:cursor-grab data-focus-visible:z-20 data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-invalid:border-red-600 data-invalid:bg-red-100 data-invalid:text-red-950 data-preview:z-20 data-preview:cursor-grabbing data-preview:shadow-lg dark:bg-blue-950 dark:text-blue-100 dark:hover:bg-blue-900 dark:data-pressed:bg-blue-800 dark:data-invalid:bg-red-950 dark:data-invalid:text-red-100"
			>
				<!-- A bar that starts before the screen keeps its title in sight, at the edge of the hours. -->
				<div
					class={item.bar || item.view === 'month'
						? 'w-fit max-w-full truncate font-medium ' +
							(item.bar ? 'sticky start-[calc(var(--scheduler-axis-width)_+_0.375rem)]' : '')
						: 'title font-medium'}
				>
					{item.event.title}
				</div>
				{#if !item.bar && item.view !== 'month'}
					<!-- A card of the time grid tells its size: the time takes what room there is. -->
					<div class="range truncate opacity-75">{item.timeText}</div>
					<div class="start truncate opacity-75">{startOf(item.event.start)}</div>
				{/if}
				{#if item.preview}
					<!-- The new time stays whole, also over a card that is too small for it. -->
					<div
						class="absolute start-1/2 top-1/2 z-30 w-max max-w-[calc(100%_-_4px)] -translate-x-1/2 -translate-y-1/2 rounded bg-neutral-900 px-1.5 py-0.5 text-center text-[0.6875rem] leading-tight font-medium text-white shadow-md dark:bg-white dark:text-neutral-900"
					>
						{item.timeText}
					</div>
				{/if}
			</Scheduler.Event>
		{/snippet}
	</Scheduler.Root>
</LocaleProvider>

<style>
	.title {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.start {
		display: none;
	}
	/* Not much width: the start time only. */
	@container scheduler-event (width < 8rem) {
		.range {
			display: none;
		}
		.start {
			display: block;
		}
	}
	/* Not much height: one line for the title, then the time. */
	@container scheduler-event (height < 3.5rem) {
		.title {
			-webkit-line-clamp: 1;
			line-clamp: 1;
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
