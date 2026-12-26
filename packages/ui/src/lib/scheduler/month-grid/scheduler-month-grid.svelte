<script lang="ts">
	import { holdTouch, type DragPoint } from '../../internal/timeline/pointer-drag.js';
	import { formatDay, monthStart } from '../../internal/timeline/zoned-time.js';
	import { useSchedulerContext } from '../root/context.js';
	import { barsOf, type Aim, type Bar } from '../root/model.js';
	import RenderItem from '../root/render-item.svelte';
	import { EVENT_COUNT, MORE, MORE_LABEL } from '../root/strings.js';
	import type { SchedulerEvent, SchedulerMonthGridProps } from '../types.js';

	/**
	 * Scheduler.MonthGrid — the month view: a row for each week, and the events of each day as bars.
	 * It draws nothing in the other views.
	 */
	let {
		maxEvents = 3,
		dayLabel,
		more,
		class: className = '',
		element = $bindable(),
		style = '',
		...restProps
	}: SchedulerMonthGridProps = $props();

	const scheduler = useSchedulerContext('Scheduler.MonthGrid');
	const { classes } = scheduler;
	const options = scheduler.props;

	let gridRef: HTMLDivElement | null = $state(null);
	const shown = $derived(options.view === 'month');

	$effect(() => {
		element = gridRef;
	});

	const month = $derived(monthStart(scheduler.day));
	const weekLength = $derived(7 - new Set(options.hiddenWeekdays).size);
	const weeks = $derived.by(() => {
		if (!shown || weekLength < 1) return [];
		const { days } = scheduler;
		return Array.from({ length: Math.ceil(days.length / weekLength) }, (_, index) =>
			days.slice(index * weekLength, (index + 1) * weekLength)
		);
	});
	const tracks = $derived(
		`display:grid;grid-template-columns:repeat(${weekLength},minmax(0,1fr));`
	);

	const HEIGHT = 'var(--scheduler-event-height,1.5rem)';
	const LABEL = 'var(--scheduler-day-label-height,2rem)';
	const GAP = 'var(--scheduler-event-gap,1px)';

	const laneTop = (lane: number) => `top:calc(${LABEL} + ${lane} * (${HEIGHT} + ${GAP}));`;
	/** A bar starts in the cell of its first day, and it goes over the cells after it. */
	const barStyle = ({ start, end, lane }: Bar<SchedulerEvent>) =>
		`position:absolute;z-index:1;inset-inline-start:0;${laneTop(lane)}height:${HEIGHT};` +
		`width:calc(${(end - start) * 100}% - ${GAP});`;

	function item(bar: Bar<SchedulerEvent>, days: number[], preview = false) {
		const day = days[bar.start];
		return scheduler.itemOf(bar.entry, day, barStyle(bar), bar.entry.bar ? undefined : day, {
			continuesBefore: bar.continuesBefore,
			continuesAfter: bar.continuesAfter,
			preview
		});
	}

	const draft = $derived(scheduler.draft);

	function locate(point: DragPoint): Aim | null {
		let day: string | undefined;
		let best = Infinity;
		for (const cell of gridRef?.querySelectorAll<HTMLElement>('[data-scheduler-day]') ?? []) {
			const { left, right, top, bottom } = cell.getBoundingClientRect();
			const distance =
				Math.max(left - point.x, point.x - right, 0) + Math.max(top - point.y, point.y - bottom, 0);
			if (distance < best) [day, best] = [cell.dataset.schedulerDay, distance];
		}
		const found = scheduler.days.find((candidate) => formatDay(candidate) === day);
		return found === undefined
			? null
			: { mode: 'date', day: found, minutes: 0, resourceId: undefined };
	}

	// A read-only scheduler has nothing to drag.
	$effect(() => {
		if (gridRef && !options.readonly) return holdTouch(gridRef);
	});

	$effect(() => {
		if (!shown) return;
		const surface = { locate, scroller: () => gridRef };
		scheduler.surface = surface;
		return () => {
			if (scheduler.surface === surface) scheduler.surface = null;
		};
	});
</script>

{#if shown}
	<div
		{...restProps}
		bind:this={gridRef}
		role="grid"
		aria-label={restProps['aria-label'] ??
			scheduler.formatDay(month, { month: 'long', year: 'numeric' })}
		class={className}
		style="display:grid;touch-action:manipulation;grid-template-rows:auto repeat({weeks.length},minmax(min-content,1fr));{style}"
		data-scheduler-month-grid="true"
	>
		<div role="row" class={classes.weekdays} style={tracks} data-scheduler-weekdays="true">
			{#each weeks[0] ?? [] as day (day)}
				<div
					role="columnheader"
					aria-label={scheduler.formatDay(day, { weekday: 'long' })}
					class={classes.weekday}
					data-scheduler-weekday="true"
				>
					{scheduler.formatDay(day, { weekday: 'short' })}
				</div>
			{/each}
		</div>
		{#each weeks as days (days[0])}
			{@const bars = barsOf(scheduler.entries, days)}
			{@const previews = draft ? barsOf([draft.entry], days) : []}
			<div role="row" class={classes.week} style={tracks} data-scheduler-week="true">
				{#each days as day, index (day)}
					{@const date = formatDay(day)}
					{@const today = day === scheduler.today}
					{@const label = scheduler.formatDay(day, { day: 'numeric' })}
					{@const covering = bars.filter((bar) => bar.start <= index && bar.end > index)}
					{@const hidden = covering.filter((bar) => bar.lane >= maxEvents).length}
					<div
						role="gridcell"
						tabindex="-1"
						aria-label={scheduler.text(EVENT_COUNT, {
							date: scheduler.fullDay(day),
							count: covering.length
						})}
						aria-current={today ? 'date' : undefined}
						class={classes.day}
						style="position:relative;min-width:0;min-height:calc({LABEL} + {maxEvents +
							1} * ({HEIGHT} + {GAP}));"
						data-scheduler-day={date}
						data-current={day === scheduler.day ? 'true' : undefined}
						data-today={today ? 'true' : undefined}
						data-weekend={(day + 4) % 7 === 0 || (day + 4) % 7 === 6 ? 'true' : undefined}
						data-outside-month={monthStart(day) === month ? undefined : 'true'}
					>
						<span
							class={classes.dayLabel}
							style="display:inline-block;box-sizing:border-box;min-inline-size:1.5rem;min-block-size:1.5rem;"
							data-scheduler-day-label={date}
						>
							{#if dayLabel}{@render dayLabel({ date, label, today })}{:else}{label}{/if}
						</span>
						{#each covering.filter((bar) => bar.start === index && bar.lane < maxEvents) as bar (`${typeof bar.entry.event!.id}:${bar.entry.event!.id}`)}
							<RenderItem item={item(bar, days)} />
						{/each}
						{#if hidden}
							<button
								type="button"
								tabindex="-1"
								aria-label={scheduler.text(MORE_LABEL, {
									count: hidden,
									date: scheduler.fullDay(day)
								})}
								class={classes.more}
								style="position:absolute;inset-inline-start:0;{laneTop(maxEvents)}height:{HEIGHT};"
								data-scheduler-more={date}
							>
								{#if more}
									{@render more(hidden)}
								{:else}
									{scheduler.text(MORE, { count: hidden })}
								{/if}
							</button>
						{/if}
						{#each previews as bar (bar.start)}
							{#if bar.start === index}
								{#if draft?.source}
									<RenderItem item={item(bar, days, true)} />
								{:else}
									<div
										class={classes.selection}
										style="position:absolute;top:0;bottom:0;inset-inline-start:0;width:{(bar.end -
											bar.start) *
											100}%;pointer-events:none;"
										data-scheduler-selection="true"
										data-invalid={draft?.valid === false ? 'true' : undefined}
									></div>
								{/if}
							{/if}
						{/each}
					</div>
				{/each}
			</div>
		{/each}
	</div>
{/if}
