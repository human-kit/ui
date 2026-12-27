<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import {
		Scheduler,
		type SchedulerEvent,
		type SchedulerItem,
		type SchedulerRootProps
	} from '../index.js';

	type Props = SchedulerRootProps & {
		locale?: string;
		dir?: 'ltr' | 'rtl';
		grid?: Record<string, unknown>;
		month?: Record<string, unknown>;
		heading?: Record<string, unknown>;
		trigger?: Record<string, unknown>;
		custom?: boolean;
	};

	let {
		events: initial = [],
		date: initialDate = '2026-03-11',
		view: initialView = 'week',
		locale = 'en-US',
		dir = 'ltr',
		grid = {},
		month = {},
		heading = {},
		trigger = {},
		custom = false,
		timeZone = 'UTC',
		...rest
	}: Props = $props();

	let events = $state.raw<SchedulerEvent[]>(untrack(() => initial));
	let date = $state(untrack(() => initialDate));
	let view = $state(untrack(() => initialView));

	export function setEvents(next: SchedulerEvent[]) {
		events = next;
	}
	export function setView(next: typeof view) {
		view = next;
	}
	export function read() {
		return { events, date, view };
	}
</script>

<LocaleProvider {locale}>
	<div {dir} style="width:800px;font:12px/1.2 sans-serif">
		<button data-testid="before">Before</button>
		<Scheduler.Root
			bind:events
			bind:date
			bind:view
			{timeZone}
			data-testid="root"
			event={custom ? look : undefined}
			{...rest}
		>
			<Scheduler.TriggerPrevious data-testid="previous" {...trigger} />
			<Scheduler.TriggerToday data-testid="today" {...trigger} />
			<Scheduler.TriggerNext data-testid="next" {...trigger} />
			<Scheduler.Heading data-testid="heading" {...heading} />
			<Scheduler.TimeGrid data-testid="time-grid" style="height:400px" {...grid} />
			<Scheduler.MonthGrid data-testid="month-grid" style="height:600px" {...month} />
			<Scheduler.Agenda data-testid="agenda" />
		</Scheduler.Root>
		<button data-testid="after">After</button>
	</div>
</LocaleProvider>

{#snippet look(item: SchedulerItem)}
	<Scheduler.Event {item} class="custom">
		<b>{item.event.title}</b>
		<button tabindex="-1" data-testid="inner-{item.event.id}">Inner</button>
	</Scheduler.Event>
{/snippet}
