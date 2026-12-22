<script lang="ts">
	import { monthStart } from '../../internal/timeline/zoned-time.js';
	import { useSchedulerContext } from '../root/context.js';
	import type { SchedulerHeadingProps } from '../types.js';

	/** Scheduler.Heading — the dates on the screen. A screen reader reads each change. */
	let { class: className = '', ...restProps }: SchedulerHeadingProps = $props();

	const scheduler = useSchedulerContext('Scheduler.Heading');

	const heading = $derived.by(() => {
		const { view } = scheduler.props;
		if (view === 'month') {
			return scheduler.formatDay(monthStart(scheduler.day), { month: 'long', year: 'numeric' });
		}
		if (view === 'day') return scheduler.formatDay(scheduler.day, { dateStyle: 'full' });
		return scheduler.formatDays(scheduler.firstDay, scheduler.lastDay, {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
	});
</script>

<h2 aria-live="polite" {...restProps} class={className} data-scheduler-heading="true">
	{heading}
</h2>
