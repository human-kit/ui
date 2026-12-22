import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type { CalendarFirstDayOfWeek } from '../calendar/root/date-utils.js';

export type GanttKey = string | number;

/** The zoom of the chart: the unit of one column. */
export type GanttScale = 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';

/** The side of the first task, and then the side of the second task. */
export type GanttDependencyType = 'finish-start' | 'start-start' | 'finish-finish' | 'start-finish';

export type GanttTask = {
	id: GanttKey;
	title?: string;
	/**
	 * A date (`2026-03-09`) for a task of full days, or a date and a time with its zone
	 * (`2026-03-09T14:30:00Z`). A group without a start takes the dates of its tasks.
	 */
	start?: string;
	/** The last day of a task of full days, or the instant of the end. The default is `start`. */
	end?: string;
	/** The part that is done, from 0 to 100. */
	progress?: number;
	/** A point in time, and not a bar. */
	milestone?: boolean;
	/** The group of the task. The chart uses it when there is no `rows`. */
	parentId?: GanttKey | null;
	/** The row of the task, with `rows`. */
	rowId?: GanttKey;
	/** The user cannot move or resize the task. */
	disabled?: boolean;
};

export type GanttRow = {
	id: GanttKey;
	title?: string;
	/** The group of the row. */
	parentId?: GanttKey | null;
};

export type GanttDependency = {
	from: GanttKey;
	to: GanttKey;
	/** @default 'finish-start' */
	type?: GanttDependencyType;
};

export type GanttReason = 'pointer' | 'keyboard';

export type GanttPlacement = {
	/** The new dates, in the form of the task: dates only, or times with the offset of `timeZone`. */
	start: string;
	end: string;
	/** The row, with `rows`. */
	rowId?: GanttKey;
};

export type GanttTaskChange<T extends GanttTask = GanttTask> = GanttPlacement & {
	task: T;
	kind: 'move' | 'resize';
	reason: GanttReason;
};

/** One bar on the screen. Give it to `Gantt.Bar`. */
export type GanttItem<T extends GanttTask = GanttTask> = {
	task: T;
	/** The dates, in the language of the page. */
	timeText: string;
	/** The name for a screen reader: the title, the dates, the progress and the dependencies. */
	label: string;
	milestone: boolean;
	/** The dates come from the tasks of the group. */
	summary: boolean;
	/** 0 to 100. For a group, the mean of its tasks. */
	progress: number | undefined;
	/** The copy that shows where the bar goes during a drag. */
	preview: boolean;
	/** The place of the bar. `Gantt.Bar` uses it. */
	style: string;
};

/** One row on the screen, for the `label` snippet. */
export type GanttRowItem<T extends GanttTask = GanttTask, R extends GanttRow = GanttRow> = {
	id: GanttKey;
	title: string;
	/** Your task or your row. */
	source: T | R;
	/** 1 for a row at the top. */
	level: number;
	/** The row is a group with rows in it. */
	expandable: boolean;
	expanded: boolean;
};

export type GanttPressDetails = {
	element: HTMLElement;
	reason: GanttReason;
	nativeEvent: Event;
};

export type GanttRootProps<T extends GanttTask = GanttTask, R extends GanttRow = GanttRow> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children'
> & {
	/** The tasks. Use `bind:tasks`, and the component writes each change for you. */
	tasks?: T[];
	/**
	 * The component writes nothing in `tasks`. Change them in `onTaskChange` yourself.
	 * @default false
	 */
	controlledTasks?: boolean;
	/**
	 * The rows, for a timeline with many tasks in one row, such as the bookings of a room. The
	 * `rowId` of a task gives its row. Without this prop, each task has its own row.
	 */
	rows?: R[];
	/** The lines between the tasks. */
	dependencies?: GanttDependency[];
	/**
	 * The zoom of the chart. You can bind it.
	 * @default 'day'
	 */
	scale?: GanttScale;
	/** Called when one of the buttons changes the zoom. */
	onScaleChange?: (scale: GanttScale) => void;
	/** The zooms that the buttons go through. The default is all of them. */
	scales?: GanttScale[];
	/** The pixels of one unit of the scale. Each scale has its own default. */
	unitWidth?: number;
	/**
	 * The time zone of the screen, such as `America/Bogota`. The default is the zone of the browser.
	 * Give it for a page that the server renders with tasks that have a time.
	 */
	timeZone?: string;
	/** The first day of a week. The default comes from the locale. */
	firstDayOfWeek?: CalendarFirstDayOfWeek;
	/** The first date of the chart. The default comes from the tasks. */
	start?: string;
	/** The last date of the chart. The default comes from the tasks. */
	end?: string;
	/** The date at the side when the chart opens. The default is today, or the first task. */
	defaultDate?: string;
	/**
	 * The open groups. You can bind it. Without it, every group is open.
	 */
	expandedKeys?: Iterable<GanttKey>;
	/** Called when the user opens or closes a group. */
	onExpandedKeysChange?: (keys: Set<GanttKey>) => void;
	/**
	 * The minutes of one step of a task with a time. The default is 15 with the `hour` scale, and one
	 * day with the others. A task of full days always goes by days.
	 */
	snapMinutes?: number;
	/**
	 * The height of a row, in pixels. A row with tasks at the same time takes more of them.
	 * @default 40
	 */
	rowHeight?: number;
	/**
	 * The height of a bar, in pixels.
	 * @default 24
	 */
	barHeight?: number;
	/** Says whether a place is good, for each step of a drag. Return `false` for a bad place. */
	canChange?: (change: GanttTaskChange<T>) => boolean;
	/** Called for a move or a resize. Return `false`, or a promise of it, to refuse the change. */
	onTaskChange?: (change: GanttTaskChange<T>) => void | boolean | PromiseLike<void | boolean>;
	/** Called when the user presses a bar, or the name of a row that is a task. */
	onTaskPress?: (task: T, details: GanttPressDetails) => void;
	/**
	 * The user cannot change the tasks.
	 * @default false
	 */
	readonly?: boolean;
	/** The buttons and the chart, with your own markup around them. */
	children?: Snippet;
	/** The CSS class names of the root. */
	class?: string;
	/** The root element. You can bind it. */
	element?: HTMLDivElement | null;
};

export type GanttChartProps<T extends GanttTask = GanttTask, R extends GanttRow = GanttRow> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children'
> & {
	/** The look of a bar. Put a `Gantt.Bar` in it. The default is a plain bar. */
	bar?: Snippet<[GanttItem<T>]>;
	/** The name of a row. The default is a button for a group, and the title. */
	label?: Snippet<[GanttRowItem<T, R>]>;
	/** The header of the names. The default is the word for a task. */
	labelHeader?: Snippet;
	/** The class names of the box that stays at the top. */
	headerClass?: string;
	/** The class names of a unit of the row at the top, such as a month. */
	groupClass?: string;
	/** The class names of a unit of the scale, such as a day. */
	unitClass?: string;
	/** The class names of the header of the names. */
	labelHeaderClass?: string;
	/** The class names of a row. */
	rowClass?: string;
	/** The class names of the name of a row. */
	labelClass?: string;
	/** The class names of a column behind the bars. */
	columnClass?: string;
	/** The class names of a line between two tasks. */
	linkClass?: string;
	/** The class names of the line of the current time. */
	nowClass?: string;
	/** The CSS class names of the chart. */
	class?: string;
	/** The element of the chart. It scrolls. You can bind it. */
	element?: HTMLDivElement | null;
};

export type GanttBarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	/** The item from the snippet. */
	item: GanttItem;
	/** The content. The default is the title. */
	children?: Snippet;
	/** The CSS class names of the bar. */
	class?: string;
};

export type GanttToggleProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
	/** The row from the snippet. */
	row: GanttRowItem;
	/** The icon. The default is a triangle. */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
};

type GanttTriggerProps = Omit<HTMLButtonAttributes, 'children' | 'class' | 'aria-disabled'> & {
	/** The content of the button. The default is its name. */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
};
export type GanttTriggerZoomInProps = GanttTriggerProps;
export type GanttTriggerZoomOutProps = GanttTriggerProps;
export type GanttTriggerTodayProps = GanttTriggerProps;
