<script lang="ts" generics="T extends GanttTask = GanttTask, R extends GanttRow = GanttRow">
	import { untrack } from 'svelte';
	import { getSystemLocale } from '../../internal/intl-cache.js';
	import { followClock } from '../../internal/timeline/clock.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import type { GanttRootProps, GanttRow, GanttTask } from '../types.js';
	import { setGanttContext } from './context.js';
	import { GanttState } from './state.svelte.js';
	import { TASK_INSTRUCTIONS } from './strings.js';

	/** Gantt.Root — the tasks, the zoom and the changes of a chart. */
	const generatedId = $props.id();

	let {
		tasks = $bindable([]),
		controlledTasks = false,
		rows,
		dependencies,
		scale = $bindable('day'),
		onScaleChange,
		scales,
		unitWidth,
		timeZone,
		firstDayOfWeek,
		start,
		end,
		defaultDate,
		expandedKeys = $bindable(),
		onExpandedKeysChange,
		snapMinutes,
		rowHeight = 40,
		barHeight = 24,
		canChange,
		onTaskChange,
		onTaskPress,
		readonly = false,
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: GanttRootProps<T, R> = $props();

	const localeStore = getLocaleContext()?.locale;
	const locale = $derived($localeStore ?? getSystemLocale());

	// The state does not know the fields that your tasks add.
	type Props = ConstructorParameters<typeof GanttState>[0];
	const settings = {
		get tasks() {
			return tasks;
		},
		get controlledTasks() {
			return controlledTasks;
		},
		get rows() {
			return rows;
		},
		get dependencies() {
			return dependencies;
		},
		get scale() {
			return scale;
		},
		get scales() {
			return scales;
		},
		get unitWidth() {
			return unitWidth;
		},
		get timeZone() {
			return timeZone;
		},
		get firstDayOfWeek() {
			return firstDayOfWeek;
		},
		get start() {
			return start;
		},
		get end() {
			return end;
		},
		get defaultDate() {
			return defaultDate;
		},
		get expandedKeys() {
			return expandedKeys;
		},
		get snapMinutes() {
			return snapMinutes;
		},
		get rowHeight() {
			return rowHeight;
		},
		get barHeight() {
			return barHeight;
		},
		get canChange() {
			return canChange;
		},
		get onTaskChange() {
			return onTaskChange;
		},
		get onTaskPress() {
			return onTaskPress;
		},
		get readonly() {
			return readonly;
		},
		get locale() {
			return locale;
		}
	} as unknown as Props;

	const gantt = setGanttContext(
		new GanttState(settings, {
			setTasks: (next) => (tasks = next as T[]),
			setScale: (next) => {
				scale = next;
				onScaleChange?.(next);
			},
			setExpanded: (next) => {
				expandedKeys = next;
				onExpandedKeysChange?.(next);
			}
		})
	);

	let rootRef: HTMLDivElement | null = $state(null);
	const instructionsId = `gantt-${generatedId}-instructions`;
	gantt.instructionsId = instructionsId;

	$effect(() => {
		element = rootRef;
		gantt.rootElement = rootRef;
	});

	// The clock. The line of the current time moves with it, one time each minute.
	$effect(() => {
		const stop = followClock((now) => (gantt.now = now));
		return () => {
			stop();
			untrack(() => gantt.destroy());
		};
	});
</script>

<div
	{...restProps}
	bind:this={rootRef}
	class={className}
	data-gantt-root="true"
	data-scale={scale}
	data-readonly={readonly ? 'true' : undefined}
	data-dragging={gantt.draft?.kind}
>
	{@render children?.()}
	{#if !readonly}
		<div id={instructionsId} hidden data-gantt-instructions>{gantt.text(TASK_INSTRUCTIONS)}</div>
	{/if}
</div>
