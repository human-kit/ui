<script lang="ts">
	import {
		LocaleProvider,
		Scheduler,
		type SchedulerChange,
		type SchedulerView
	} from '@human-kit/ui';
	import { onMount } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	// A phone has no room for seven columns, so the demo starts with one day there.
	let view = $state<SchedulerView>('week');
	onMount(() => {
		if (window.matchMedia('(max-width: 39.99rem)').matches) view = 'day';
	});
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

	function add({ start, end }: SchedulerChange) {
		events = [...events, { id: nextId++, title: 'New event', start, end }];
	}

	const views: SchedulerView[] = ['day', 'week', 'month', 'agenda'];
	const button =
		'inline-flex h-8 items-center justify-center px-2 pointer-coarse:h-10 pointer-coarse:min-w-10 text-sm text-neutral-700 outline-none transition-colors hover:bg-neutral-100 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-blue-600 dark:text-neutral-200 dark:hover:bg-neutral-800';
	const line = 'border-neutral-200 dark:border-neutral-800';
	// Equal columns are too narrow for a title on a phone: each event goes partly over the one before it.
	const overlap =
		'max-sm:z-(--scheduler-event-column) max-sm:ring-1 max-sm:ring-white max-sm:[--scheduler-event-inset:calc(55%_*_var(--scheduler-event-column)_/_max(var(--scheduler-event-columns)_-_1,1))] max-sm:[--scheduler-event-width:auto] max-sm:active:z-20 dark:max-sm:ring-neutral-950';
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
		classes={{
			header: `border-b bg-white dark:bg-neutral-950 ${line}`,
			columnHeader: `border-s p-1.5 text-center text-xs text-neutral-500 data-today:font-semibold data-today:text-blue-600 ${line}`,
			allDayCell: `border-s border-t ${line}`,
			allDayLabel: 'px-1.5 text-end text-[0.6875rem] text-neutral-500',
			axis: 'bg-white dark:bg-neutral-950',
			timeLabel: 'px-1.5 text-end text-[0.6875rem] text-neutral-500',
			slot: 'border-t border-transparent data-hour:border-neutral-100 dark:data-hour:border-neutral-900',
			column: `border-s ${line}`,
			hover: 'bg-neutral-500/10',
			selection: 'bg-blue-500/20 p-1 text-xs outline-none ring-1 ring-inset ring-blue-600',
			resizeHandle: 'group-data-handles-active:bg-blue-600/40',
			now: 'z-10 h-0.5 bg-red-500',
			weekday: 'p-1.5 text-center text-xs text-neutral-500',
			day: `border-s border-t outline-none data-focus-visible:ring-2 data-focus-visible:ring-inset data-focus-visible:ring-blue-600 data-outside-month:text-neutral-400 dark:data-outside-month:text-neutral-600 ${line}`,
			dayLabel:
				'inline-flex cursor-pointer items-center justify-center p-1.5 text-xs pointer-coarse:size-10',
			more: 'px-1.5 text-xs text-neutral-500 hover:underline',
			agendaDay: `flex flex-col gap-1 border-b p-2 ${line}`,
			agendaHeader: 'text-xs text-neutral-500'
		}}
		class="w-full border bg-white text-sm text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 {line}"
	>
		<div class="flex flex-wrap items-center gap-1 border-b p-2 [&_h2]:m-0 {line}">
			<Scheduler.TriggerPrevious class={button}
				><ChevronLeft class="size-4" /></Scheduler.TriggerPrevious
			>
			<Scheduler.TriggerNext class={button}><ChevronRight class="size-4" /></Scheduler.TriggerNext>
			<Scheduler.Heading class="px-2 text-sm font-medium" />
			<div class="ms-auto flex">
				{#each views as name (name)}
					<button
						type="button"
						class="{button} capitalize aria-pressed:bg-neutral-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-neutral-900"
						aria-pressed={view === name}
						onclick={() => (view = name)}
					>
						{name}
					</button>
				{/each}
			</div>
		</div>

		<Scheduler.TimeGrid
			class="h-96 [--scheduler-axis-width:3.5rem] [--scheduler-slot-height:1.375rem] max-sm:[--scheduler-column-width:5rem]"
		/>
		<Scheduler.MonthGrid
			class="h-[30rem] overflow-auto pointer-coarse:[--scheduler-day-label-height:2.5rem]"
		/>
		<Scheduler.Agenda class="h-96 overflow-auto" />

		{#snippet event(item)}
			<Scheduler.Event
				{item}
				class="{overlap} group overflow-hidden border-s-2 border-blue-600 bg-blue-100 px-1.5 py-0.5 text-xs text-blue-950 outline-none select-none data-dragging:z-20 data-dragging:opacity-40 data-editable:cursor-grab data-focus-visible:z-20 data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-invalid:border-red-600 data-invalid:bg-red-100 data-invalid:text-red-950 data-preview:z-20 data-preview:shadow-lg dark:bg-blue-950 dark:text-blue-100 dark:data-invalid:bg-red-950 dark:data-invalid:text-red-100"
			>
				<div class="truncate font-medium">{item.event.title}</div>
				{#if !item.bar && item.view !== 'month'}
					<div class="truncate opacity-75">{item.timeText}</div>
				{/if}
			</Scheduler.Event>
		{/snippet}
	</Scheduler.Root>
</LocaleProvider>
