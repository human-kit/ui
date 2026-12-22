<script lang="ts">
	import { formatDay } from '../../internal/timeline/zoned-time.js';
	import { useSchedulerContext } from '../root/context.js';
	import RenderItem from '../root/render-item.svelte';
	import { NO_EVENTS } from '../root/strings.js';
	import type { SchedulerAgendaProps } from '../types.js';

	/**
	 * Scheduler.Agenda — the agenda view: a list of the days with an event. It draws nothing in the
	 * other views.
	 */
	let {
		empty,
		dayHeader,
		class: className = '',
		style = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: SchedulerAgendaProps = $props();

	const scheduler = useSchedulerContext('Scheduler.Agenda');
	const { classes } = scheduler;

	let agendaRef: HTMLDivElement | null = $state(null);
	const shown = $derived(scheduler.props.view === 'agenda');

	$effect(() => {
		element = agendaRef;
	});

	const groups = $derived.by(() => {
		if (!shown) return [];
		const entries = [...scheduler.entries].sort(
			(a, b) => +b.bar - +a.bar || a.from - b.from || a.startDay - b.startDay
		);
		return scheduler.days.flatMap((day) => {
			const items = entries.filter((entry) => entry.startDay <= day && entry.endDay >= day);
			return items.length ? [{ day, items }] : [];
		});
	});
</script>

{#if shown}
	<div
		{...restProps}
		bind:this={agendaRef}
		role="group"
		aria-label={restProps['aria-label'] ??
			scheduler.formatDays(scheduler.firstDay, scheduler.lastDay, {
				month: 'long',
				day: 'numeric',
				year: 'numeric'
			})}
		class={className}
		style="touch-action:manipulation;{style}"
		data-scheduler-agenda="true"
	>
		{#each groups as { day, items } (day)}
			{@const label = scheduler.fullDay(day)}
			{@const today = day === scheduler.today}
			<div
				role="group"
				aria-label={label}
				class={classes.agendaDay}
				data-scheduler-agenda-day={formatDay(day)}
				data-today={today ? 'true' : undefined}
			>
				<div class={classes.agendaHeader} data-scheduler-agenda-header="true">
					{#if dayHeader}
						{@render dayHeader({ date: formatDay(day), label, today })}
					{:else}
						{label}
					{/if}
				</div>
				{#each items as entry (`${typeof entry.event!.id}:${entry.event!.id}`)}
					<RenderItem
						item={scheduler.itemOf(entry, day, '', day, {
							continuesBefore: entry.startDay < day,
							continuesAfter: entry.endDay > day
						})}
					/>
				{/each}
			</div>
		{:else}
			{#if scheduler.timeZone}
				{#if empty}{@render empty()}{:else}{scheduler.text(NO_EVENTS)}{/if}
			{/if}
		{/each}
	</div>
{/if}
