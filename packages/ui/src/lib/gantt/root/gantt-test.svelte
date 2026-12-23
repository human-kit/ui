<script lang="ts">
	import { untrack } from 'svelte';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import {
		Gantt,
		type GanttItem,
		type GanttKey,
		type GanttRootProps,
		type GanttScale,
		type GanttTask
	} from '../index.js';

	type Props = GanttRootProps & {
		locale?: string;
		dir?: 'ltr' | 'rtl';
		chart?: Record<string, unknown>;
		trigger?: Record<string, unknown>;
		custom?: boolean;
	};

	let {
		tasks: initial = [],
		scale: initialScale = 'day',
		expandedKeys: initialKeys,
		locale = 'en-US',
		dir = 'ltr',
		chart = {},
		trigger = {},
		custom = false,
		timeZone = 'UTC',
		...rest
	}: Props = $props();

	let tasks = $state.raw<GanttTask[]>(untrack(() => initial));
	let scale = $state<GanttScale>(untrack(() => initialScale));
	let expandedKeys = $state.raw<Iterable<GanttKey> | undefined>(untrack(() => initialKeys));

	export function setTasks(next: GanttTask[]) {
		tasks = next;
	}
	export function setScale(next: GanttScale) {
		scale = next;
	}
	export function read() {
		return { tasks, scale, expandedKeys: expandedKeys && [...expandedKeys] };
	}
</script>

<LocaleProvider {locale}>
	<div {dir} style="width:800px;font:12px/1.2 sans-serif">
		<button data-testid="before">Before</button>
		<Gantt.Root bind:tasks bind:scale bind:expandedKeys {timeZone} data-testid="root" {...rest}>
			<Gantt.TriggerZoomIn data-testid="zoom-in" {...trigger} />
			<Gantt.TriggerZoomOut data-testid="zoom-out" {...trigger} />
			<Gantt.TriggerToday data-testid="today" {...trigger} />
			<Gantt.Chart
				data-testid="chart"
				style="height:400px;--gantt-label-width:200px"
				bar={custom ? look : undefined}
				{...chart}
			/>
		</Gantt.Root>
		<button data-testid="after">After</button>
	</div>
</LocaleProvider>

{#snippet look(item: GanttItem)}
	<Gantt.Bar {item} class="custom">
		<b>{item.task.title}</b>
		<button tabindex="-1" data-testid="inner-{item.task.id}">Inner</button>
	</Gantt.Bar>
{/snippet}
