<script lang="ts" generics="T extends GanttTask = GanttTask, R extends GanttRow = GanttRow">
	import { untrack } from 'svelte';
	import { getSystemLocale } from '../../internal/intl-cache.js';
	import { followClock } from '../../internal/timeline/clock.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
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
		canChange,
		onTaskChange,
		onTaskPress,
		readonly = false,
		classes,
		children,
		class: className = '',
		element = $bindable(),
		...restProps
	}: GanttRootProps<T, R> = $props();

	const localeStore = getLocaleContext()?.locale;
	const locale = $derived($localeStore ?? getSystemLocale());

	// A spread that changes must not undo a write of the component: the tasks of a drag, the zoom or
	// the rows that the user opened.
	const keptTasks = keptProp(
		() => [restProps.valueOf(), restProps],
		'tasks',
		() => tasks,
		(next) => (tasks = next)
	);
	const keptScale = keptProp(
		() => [restProps.valueOf(), restProps],
		'scale',
		() => scale,
		(next) => (scale = next)
	);
	const keptExpanded = keptProp(
		() => [restProps.valueOf(), restProps],
		'expandedKeys',
		() => expandedKeys,
		(next) => (expandedKeys = next)
	);

	// The state does not know the fields that your tasks add.
	type Props = ConstructorParameters<typeof GanttState>[0];
	const settings = {
		get tasks() {
			return keptTasks.value;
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
			return keptScale.value;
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
			return keptExpanded.value;
		},
		get snapMinutes() {
			return snapMinutes;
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
		get classes() {
			return classes;
		},
		get locale() {
			return locale;
		}
	} as unknown as Props;

	const gantt = setGanttContext(
		new GanttState(settings, {
			setTasks: (next) => (keptTasks.value = next as T[]),
			setScale: (next) => {
				keptScale.value = next;
				onScaleChange?.(next);
			},
			setExpanded: (next) => {
				keptExpanded.value = next;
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

	// A drag that is no longer allowed ends at once, and drops nothing.
	$effect(() => {
		if (!gantt.draftAllowed) untrack(() => gantt.cancel());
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
	data-scale={keptScale.value}
	data-readonly={readonly ? 'true' : undefined}
	data-dragging={gantt.draft?.kind}
>
	{@render children?.()}
	{#if !readonly}
		<div id={instructionsId} hidden data-gantt-instructions>{gantt.text(TASK_INSTRUCTIONS)}</div>
	{/if}
</div>
