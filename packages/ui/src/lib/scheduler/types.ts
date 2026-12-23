import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type { CalendarDateValue, CalendarFirstDayOfWeek } from '../calendar/root/date-utils.js';

export type SchedulerKey = string | number;

/** The view of the scheduler. `week` shows `days` days. */
export type SchedulerView = 'day' | 'week' | 'month' | 'agenda';

/** An event. Add your own fields: they come back in each callback and in each snippet. */
export type SchedulerEvent = {
	id: SchedulerKey;
	/** The name of the event, for the screen and for a screen reader. */
	title?: string;
	/**
	 * A date and a time with its zone (`2026-03-09T14:30:00Z`, `2026-03-09T09:30:00-05:00`), or a
	 * date (`2026-03-09`) for an event that takes full days.
	 */
	start: string;
	/** The end, in the same form as `start`. For full days, it is the last day of the event. */
	end: string;
	/** The id of the resource. An event without one shows in each resource. */
	resourceId?: SchedulerKey;
	/** The user cannot move or resize the event. */
	disabled?: boolean;
};

/** A person, a room or a machine with its own columns. */
export type SchedulerResource = {
	id: SchedulerKey;
	title?: string;
};

/** A range behind the events. The dates have the same form as the dates of an event. */
export type SchedulerRange = {
	start: string;
	end: string;
	/** The id of the resource. A range without one is for each resource. */
	resourceId?: SchedulerKey;
	/**
	 * The user cannot put an event in the range. Give `false` for a color only.
	 * @default true
	 */
	blocked?: boolean;
	/** The reason, for a screen reader and for a tooltip. */
	label?: string;
};

export type SchedulerReason = 'pointer' | 'keyboard';

export type SchedulerPlacement = {
	/** The new start, in the form of the dates of an event. A time has the offset of `timeZone`. */
	start: string;
	/** The new end. For full days, it is the last day. */
	end: string;
	/** The dates have no time. */
	allDay: boolean;
	resourceId?: SchedulerKey;
};

export type SchedulerChange<T extends SchedulerEvent = SchedulerEvent> = SchedulerPlacement & {
	/** The event before the change, or `null` for a new event. */
	event: T | null;
	kind: 'create' | 'move' | 'resize';
	reason: SchedulerReason;
};

export type SchedulerEventChange<T extends SchedulerEvent = SchedulerEvent> = SchedulerChange<T> & {
	event: T;
	kind: 'move' | 'resize';
};

export type SchedulerVisibleRange = {
	/** The first date on the screen. */
	start: CalendarDateValue;
	/** The last date on the screen. */
	end: CalendarDateValue;
	view: SchedulerView;
};

export type SchedulerPressDetails = {
	/** The element of the event, for example to anchor a popover to it. */
	element: HTMLElement;
	reason: SchedulerReason;
	nativeEvent: Event;
};

/** One event on the screen, or one part of an event that goes over more than one column. */
export type SchedulerItem<T extends SchedulerEvent = SchedulerEvent> = {
	key: string;
	event: T;
	view: SchedulerView;
	/** The event is a bar across the days, and not a block in a column of hours. */
	bar: boolean;
	/**
	 * The time or the dates of the event, in the language of `LocaleProvider`, or in English without
	 * it. When one side is on a different day than this part, it has its weekday:
	 * `10:00 PM – Thu 6:00 AM`. `label` has the full text.
	 */
	timeText: string;
	/** The accessible name: the title, the day, the time and the resource. */
	label: string;
	/** The event started before this part. */
	continuesBefore: boolean;
	/** The event ends after this part. */
	continuesAfter: boolean;
	/** The item shows where the event of a drag goes. */
	preview: boolean;
	/** The styles that put the item at its place. */
	style: string;
	/** The number of the column, for the arrow keys. */
	column: number;
};

export type SchedulerColumn<R extends SchedulerResource = SchedulerResource> = {
	key: string;
	index: number;
	date: CalendarDateValue;
	resource: R | null;
	/** The short day and the number, in the language of `LocaleProvider`, or in English without it. */
	label: string;
	today: boolean;
};

/** The class names of the elements that the scheduler makes, one key for each. */
export type SchedulerClasses = {
	/** Each event, together with the class of `Scheduler.Event`. */
	event?: string;
	/** The title in an event without your own content. */
	eventTitle?: string;
	/** The time in an event without your own content. */
	eventTime?: string;
	/** The two edges that resize an event. */
	resizeHandle?: string;
	/** The box that stays at the top of the time grid. Give it a background. */
	header?: string;
	/** The header of a column of the time grid. */
	columnHeader?: string;
	/** The header of a resource. */
	resourceHeader?: string;
	/** The row of the events that take full days. */
	allDayRow?: string;
	/** One day of that row. */
	allDayCell?: string;
	/** The label of that row. It stays at the side, thus give it a background. */
	allDayLabel?: string;
	/** The column of the hours, and the corner above it. It stays at the side: give it a background. */
	axis?: string;
	/** The label of an hour. */
	timeLabel?: string;
	/** A line of the time grid, across all of the columns. */
	slot?: string;
	/** A column of the time grid. */
	column?: string;
	/** A range of `ranges`. */
	range?: string;
	/** The hour that goes or comes back when the clock changes. */
	clockChange?: string;
	/** The line of the current time. */
	now?: string;
	/** The label of the current time, with `nowLabel` of the time grid. */
	nowLabel?: string;
	/** The empty slot under the pointer, with `onCreate`. */
	hover?: string;
	/** The empty time that the user selects. */
	selection?: string;
	/** The row of the names of the days in the month view. */
	weekdays?: string;
	/** The name of a day of the week. */
	weekday?: string;
	/** The row of a week in the month view. */
	week?: string;
	/** A day of the month view. */
	day?: string;
	/** The number of a day. */
	dayLabel?: string;
	/** The button for the events that do not fit. */
	more?: string;
	/** A day of the agenda. */
	agendaDay?: string;
	/** The header of a day of the agenda. */
	agendaHeader?: string;
};

export type SchedulerRootProps<
	T extends SchedulerEvent = SchedulerEvent,
	R extends SchedulerResource = SchedulerResource
> = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/** The events. With `bind:events`, the component writes each accepted change in it. */
	events?: T[];
	/**
	 * Your own code holds the events. The component writes nothing in `events`: apply the change of
	 * `onEventChange` yourself.
	 * @default false
	 */
	controlledEvents?: boolean;
	/**
	 * The time zone of the screen, such as `America/Bogota`. The default is the zone of the browser.
	 * Give it for a page that the server renders. The server does not know the zone of the user, thus
	 * without the prop the events come after the page starts.
	 */
	timeZone?: string;
	/** The date on the screen (`YYYY-MM-DD`). You can bind it. The default is today. */
	date?: CalendarDateValue;
	/** Called when the user goes to a different date. */
	onDateChange?: (date: CalendarDateValue) => void;
	/**
	 * The view. You can bind it.
	 * @default 'week'
	 */
	view?: SchedulerView;
	/** Called when the component changes the view, for example from a day of the month. */
	onViewChange?: (view: SchedulerView) => void;
	/** Called with the dates on the screen, at the start and after each change. Load your data here. */
	onRangeChange?: (range: SchedulerVisibleRange) => void;
	/**
	 * The number of days in the week view. Seven days start at the first day of the week. A different
	 * number starts at `date`.
	 * @default 7
	 */
	days?: number;
	/**
	 * The number of days in the agenda view.
	 * @default 30
	 */
	agendaDays?: number;
	/** The first day of the week. The default comes from the locale. */
	firstDayOfWeek?: CalendarFirstDayOfWeek;
	/** The days of the week that the views do not show, such as `['sat', 'sun']`. */
	hiddenWeekdays?: CalendarFirstDayOfWeek[];
	/**
	 * The first hour of the time grid (`HH:mm`).
	 * @default '00:00'
	 */
	dayStart?: string;
	/**
	 * The end of the time grid (`HH:mm`).
	 * @default '24:00'
	 */
	dayEnd?: string;
	/**
	 * The minutes of one slot: a line of the time grid, and the length of a new event.
	 * @default 30
	 */
	slotMinutes?: number;
	/** The minutes of one step of a move or a resize. The default is `slotMinutes`. */
	snapMinutes?: number;
	/** The people, rooms or machines. Each one gets its own columns in the time grid. */
	resources?: R[];
	/** The ranges behind the events. An event cannot go in a blocked range. */
	ranges?: SchedulerRange[];
	/**
	 * Says whether a place is good while the user drags. A drop on a bad place does nothing.
	 */
	canChange?: (change: SchedulerChange<T>) => boolean;
	/**
	 * Called when the user moves or resizes an event. Return `false` to refuse the change. A promise
	 * keeps the change on the screen, and takes it back when it gives `false` or fails.
	 */
	onEventChange?: (change: SchedulerEventChange<T>) => void | boolean | PromiseLike<void | boolean>;
	/**
	 * Called when the user selects empty time, with a click, a drag or the keyboard. Add the event to
	 * your data here. Without it, the user cannot select empty time.
	 */
	onCreate?: (change: SchedulerChange<T>) => void;
	/** Called when the user clicks an event, or presses `Enter` on it. */
	onEventPress?: (event: T, details: SchedulerPressDetails) => void;
	/**
	 * Called when the user presses the button for the events that do not fit in a day. Without it,
	 * the button opens the day view.
	 */
	onMorePress?: (date: CalendarDateValue, events: T[], element: HTMLElement) => void;
	/**
	 * The user cannot move, resize or create an event.
	 * @default false
	 */
	readonly?: boolean;
	/**
	 * The class names of the elements in each view, one key for each. A change of one key changes only
	 * its elements.
	 */
	classes?: SchedulerClasses;
	/** The look of an event, in each view. Put one `Scheduler.Event` in it. */
	event?: Snippet<[SchedulerItem<T>]>;
	/** The heading, the buttons and the views, with your own markup around them. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the root element. */
	element?: HTMLDivElement | null;
};

export type SchedulerEventProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/** The item from the `event` snippet of the root. */
	item: SchedulerItem;
	/** The content. The default is the title and the time. Put no button or link in it. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
};

export type SchedulerHeadingProps = Omit<HTMLAttributes<HTMLHeadingElement>, 'children'> & {
	/**
	 * How to write the dates, for each view. Each value is the options of `Intl.DateTimeFormat`.
	 * Give a short form to a heading that has little room, such as `{ month: 'short', day: 'numeric' }`.
	 * A view with no value uses its own default.
	 */
	format?: Partial<Record<SchedulerView, Intl.DateTimeFormatOptions>>;
};

export type SchedulerTriggerProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'disabled' | 'aria-disabled'
> & {
	/** The content of the button. The default is its name. */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
};

export type SchedulerTriggerPreviousProps = SchedulerTriggerProps;
export type SchedulerTriggerNextProps = SchedulerTriggerProps;
export type SchedulerTriggerTodayProps = SchedulerTriggerProps;

type ViewProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLDivElement | null;
};

export type SchedulerTimeGridProps<R extends SchedulerResource = SchedulerResource> = ViewProps & {
	/** The content of the header of a column. The default is the day. */
	columnHeader?: Snippet<[SchedulerColumn<R>]>;
	/** The content of the header of a resource. The default is its title. */
	resourceHeader?: Snippet<[R]>;
	/** The content of the label of an hour. */
	timeLabel?: Snippet<[string]>;
	/** The label of the all-day row. */
	allDayLabel?: Snippet;
	/**
	 * Hides the row of the events that take full days.
	 * @default false
	 */
	hideAllDay?: boolean;
	/**
	 * The time at the top when the view opens (`HH:mm`).
	 * @default '08:00'
	 */
	scrollTime?: string;
	/**
	 * Shows the current time on the column of the hours. Give a snippet for your own content.
	 * @default false
	 */
	nowLabel?: boolean | Snippet<[string]>;
};

export type SchedulerMonthGridProps = ViewProps & {
	/**
	 * The events of a day before the "more" button.
	 * @default 3
	 */
	maxEvents?: number;
	/** The content of the number of a day. */
	dayLabel?: Snippet<[{ date: CalendarDateValue; label: string; today: boolean }]>;
	/** The content of the "more" button. */
	more?: Snippet<[number]>;
};

export type SchedulerAgendaProps = ViewProps & {
	/** The content for a range with no event. */
	empty?: Snippet;
	/** The content of the header of a day. */
	dayHeader?: Snippet<[{ date: CalendarDateValue; label: string; today: boolean }]>;
};
