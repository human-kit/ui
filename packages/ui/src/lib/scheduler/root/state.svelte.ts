/* eslint-disable svelte/prefer-svelte-reactivity -- Each Map and Set here is a new value, and nothing changes it after. */
import { tick } from 'svelte';
import { getFirstDayOfWeek, resolveFirstDayOfWeek } from '../../calendar/root/date-utils.js';
import { EdgeHover } from '../../internal/timeline/edge-hover.svelte.js';
import { getDateTimeFormat } from '../../internal/intl-cache.js';
import {
	SORTABLE_CANCELLED,
	SORTABLE_PICKED_UP,
	localize
} from '../../internal/localized-strings.js';
import {
	DAY_MINUTES,
	DAY_MS,
	MINUTE_MS,
	addMonthsToDay,
	formatDay,
	getSystemTimeZone,
	monthStart,
	parseClock,
	parseDay,
	toWall,
	weekdayOf
} from '../../internal/timeline/zoned-time.js';
import {
	entriesBetween,
	isSamePlace,
	placementOf,
	type Entry
} from '../../internal/timeline/entries.js';
import { classNames } from '../../internal/timeline/class-names.svelte.js';
import { Dropped } from '../../internal/timeline/dropped.svelte.js';
import { startKeyboardDrag } from '../../internal/timeline/keyboard-drag.js';
import { PendingChanges } from '../../internal/timeline/pending-changes.svelte.js';
import {
	isAway,
	startPointerDrag,
	type DragAxes,
	type DragPoint
} from '../../internal/timeline/pointer-drag.js';
import {
	CANNOT_MOVE,
	MOVED,
	NOT_AVAILABLE,
	NO_TITLE,
	REFUSED
} from '../../internal/timeline/strings.js';
import { announcePolite } from '../../primitives/live-announcer.js';
import type {
	SchedulerChange,
	SchedulerClasses,
	SchedulerColumn,
	SchedulerEvent,
	SchedulerEventChange,
	SchedulerItem,
	SchedulerKey,
	SchedulerRange,
	SchedulerReason,
	SchedulerResource,
	SchedulerRootProps,
	SchedulerView
} from '../types.js';
import {
	isBlockedBy,
	moveEntry,
	resizeEntry,
	selectEntry,
	takeDays,
	weekStart,
	type Aim,
	type PlaceOptions
} from './model.js';
import { ALL_DAY } from './strings.js';

type Props = Required<
	Pick<
		SchedulerRootProps,
		'view' | 'days' | 'agendaDays' | 'dayStart' | 'dayEnd' | 'slotMinutes' | 'readonly'
	>
> &
	SchedulerRootProps & {
		/** The locale of the page. */
		locale: string;
	};

type Setters = {
	setEvents: (events: SchedulerEvent[]) => void;
	setDate: (date: string) => void;
	setView: (view: SchedulerView) => void;
};

/** A change that is not made yet: the drag of an event, or the empty time that the user selects. */
export type Draft = {
	kind: 'create' | 'move' | 'resize';
	reason: SchedulerReason;
	/** The event before the change, or `null` for empty time. */
	source: Entry<SchedulerEvent> | null;
	entry: Entry<SchedulerEvent>;
	valid: boolean;
};

/** The view on the screen, for the parts of a drag that need its boxes. */
export type Surface = {
	locate: (point: DragPoint) => Aim | null;
	scroller?: () => HTMLElement | null;
	insets?: () => { top: number; left: number; right: number };
	columnAt?: (point: DragPoint) => Element | undefined;
	/** Scrolls its box to an element that the keyboard is on. */
	reveal?: (element: Element) => void;
};

export type Column = SchedulerColumn & { day: number; weekend: boolean };

const CLASS_KEYS = [
	'event',
	'eventTitle',
	'eventTime',
	'resizeHandle',
	'header',
	'columnHeader',
	'resourceHeader',
	'allDayRow',
	'allDayCell',
	'allDayLabel',
	'axis',
	'timeLabel',
	'slot',
	'column',
	'range',
	'clockChange',
	'now',
	'nowLabel',
	'hover',
	'selection',
	'weekdays',
	'weekday',
	'week',
	'day',
	'dayLabel',
	'more',
	'agendaDay',
	'agendaHeader'
] as const satisfies (keyof SchedulerClasses)[];

const eventName = (event: SchedulerEvent) => `the event "${event.title ?? event.id}"`;
const rangeName = () => 'a range';

/** The dates, the events and the drag of a scheduler, for each of its views. */
/** The day of the last instant. An entry that ends at midnight has the day before as its end. */
const lastDay = ({ endDay, endMinutes }: Entry<unknown>) =>
	endMinutes === DAY_MINUTES ? endDay + 1 : endDay;

export class SchedulerState {
	readonly props: Props;
	readonly #set: Setters;

	/** The current instant, after the page starts. The server does not know it. */
	now: number | undefined = $state.raw();
	draft: Draft | null = $state.raw(null);
	/** The kind of the last pointer over the scheduler: it tells what a finger or a pen needs. */
	pointer = $state('');
	/** The id of the event that has active handles: a finger tapped it, or held it. */
	handlesId: SchedulerKey | null = $state.raw(null);
	/** The resize edges: only the event under a mouse or a pen has them. */
	readonly edges = new EdgeHover();
	/** The last press acted as a finger: a finger, or a pen that did not hover over its event. */
	finger = false;
	/** The changes that wait for the promise of `onEventChange`. */
	readonly pending = new PendingChanges<Entry<SchedulerEvent>>();
	readonly dropped = new Dropped();
	readonly classes = classNames(CLASS_KEYS, () => this.props.classes);
	surface: Surface | null = null;
	/** Whether the time grid shows its all-day row. */
	hasAllDayRow = true;
	rootElement: HTMLElement | null = null;
	/** The element that tells how to move an event. */
	instructionsId = '';
	readonly #start = Date.now();
	#stopDrag: (() => void) | undefined;

	constructor(props: Props, setters: Setters) {
		this.props = props;
		this.#set = setters;
	}

	// --- Dates --------------------------------------------------------------------------------

	readonly timeZone = $derived.by(
		() => this.props.timeZone ?? (this.now === undefined ? undefined : getSystemTimeZone())
	);

	readonly today = $derived.by(() =>
		this.now === undefined || !this.timeZone ? undefined : toWall(this.now, this.timeZone).day
	);

	readonly day = $derived.by(
		() =>
			parseDay(this.props.date ?? '') ??
			this.today ??
			toWall(this.#start, this.timeZone ?? 'UTC').day
	);

	readonly firstWeekday = $derived.by(() =>
		this.props.firstDayOfWeek
			? resolveFirstDayOfWeek(this.props.locale, this.props.firstDayOfWeek)
			: getFirstDayOfWeek(this.props.locale)
	);

	readonly #hidden = $derived.by(
		() =>
			new Set(
				this.props.hiddenWeekdays?.map((name) => resolveFirstDayOfWeek(this.props.locale, name))
			)
	);

	/** The days on the screen, in order. */
	readonly days: number[] = $derived.by(() => {
		const { view, days, agendaDays } = this.props;
		const { day } = this;
		const isShown = (candidate: number) => !this.#hidden.has(weekdayOf(candidate));
		if (view === 'day') return [day];
		let first = day;
		let count = agendaDays;
		if (view === 'week') {
			if (days !== 7) return takeDays(day, days, this.#hidden);
			first = weekStart(day, this.firstWeekday);
			count = 7;
		} else if (view === 'month') {
			first = weekStart(monthStart(day), this.firstWeekday);
			count = weekStart(monthStart(day, 1) - 1, this.firstWeekday) + 7 - first;
		}
		return Array.from({ length: count }, (_, index) => first + index).filter(isShown);
	});

	readonly firstDay = $derived.by(() => this.days[0] ?? this.day);
	readonly lastDay = $derived.by(() => this.days[this.days.length - 1] ?? this.day);

	go(step: 1 | -1) {
		const { view, days, agendaDays } = this.props;
		let day = this.day;
		if (view === 'day') day = takeDays(day + step, 1, this.#hidden, step)[0] ?? day + step;
		else if (view === 'month') day = addMonthsToDay(day, step);
		else if (view === 'agenda') day += step * agendaDays;
		else if (days === 7) day += step * 7;
		else if (step > 0) day = takeDays(this.lastDay + 1, 1, this.#hidden)[0];
		else day = takeDays(this.firstDay - 1, days, this.#hidden, -1)[days - 1];
		this.goTo(day);
	}

	goTo(day: number, view: SchedulerView = this.props.view) {
		if (view !== this.props.view) this.#set.setView(view);
		if (day !== this.day || this.props.date === undefined) this.#set.setDate(formatDay(day));
	}

	goToday() {
		this.goTo(toWall(Date.now(), this.timeZone ?? getSystemTimeZone()).day);
	}

	// --- Events -------------------------------------------------------------------------------

	readonly entries: Entry<SchedulerEvent>[] = $derived.by(() => {
		const { timeZone, firstDay, lastDay } = this;
		const pending = this.pending.entries;
		if (!timeZone) return [];
		const entries = entriesBetween(this.props.events ?? [], firstDay, lastDay, timeZone, eventName);
		if (!pending.size) return entries;
		return [
			...entries.filter(({ event }) => !pending.has(event!.id)),
			...[...pending.values()].filter(
				(entry) => entry.startDay <= lastDay && entry.endDay >= firstDay
			)
		];
	});

	readonly ranges: Entry<SchedulerRange>[] = $derived.by(() =>
		this.timeZone && this.props.ranges
			? entriesBetween(this.props.ranges, this.firstDay, this.lastDay, this.timeZone, rangeName)
			: []
	);

	readonly dayStart = $derived.by(() => parseClock(this.props.dayStart));
	readonly dayEnd = $derived.by(() => Math.max(parseClock(this.props.dayEnd), this.dayStart + 1));

	readonly resources: (SchedulerResource | null)[] = $derived.by(() =>
		this.props.resources?.length ? this.props.resources : [null]
	);

	/** The columns of the time grid: the days of each resource. */
	readonly columns: Column[] = $derived.by(() =>
		this.resources.flatMap((resource, group) =>
			this.days.map((day, index) => ({
				key: `${resource?.id ?? ''}|${day}`,
				index: group * this.days.length + index,
				day,
				date: formatDay(day),
				resource,
				label: this.formatDay(day, { weekday: 'short', day: 'numeric' }),
				today: day === this.today,
				weekend: weekdayOf(day) % 6 === 0
			}))
		)
	);

	canEdit(entry: Entry<SchedulerEvent>) {
		return !this.props.readonly && !entry.event?.disabled && !this.pending.has(entry.event!.id);
	}

	get canCreate() {
		return !!this.props.onCreate && !this.props.readonly;
	}

	/** `false` when your code takes the change of the draft away: `readonly`, or a `disabled` event. */
	get draftAllowed() {
		const { draft } = this;
		if (!draft) return true;
		if (this.props.readonly) return false;
		const id = draft.source?.event!.id;
		return !this.props.events?.some((event) => event.id === id && event.disabled);
	}

	entryOf(element: Element | null): Entry<SchedulerEvent> | undefined {
		const id = element?.getAttribute('data-event-id');
		return this.entries.find(({ event }) => String(event!.id) === id);
	}

	// --- Text ---------------------------------------------------------------------------------

	text = (table: Parameters<typeof localize>[1], params?: Record<string, string | number>) =>
		localize(this.props.locale, table, params);

	formatDay(day: number, options: Intl.DateTimeFormatOptions) {
		return getDateTimeFormat(this.props.locale, { ...options, timeZone: 'UTC' }).format(
			day * DAY_MS
		);
	}

	fullDay(day: number) {
		return this.formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' });
	}

	formatDays(first: number, last: number, options: Intl.DateTimeFormatOptions) {
		return getDateTimeFormat(this.props.locale, { ...options, timeZone: 'UTC' }).formatRange(
			first * DAY_MS,
			last * DAY_MS
		);
	}

	/** A time of the clock on the wall, such as a label of the axis: `9 AM` or `09:00`. */
	formatMinutes(minutes: number) {
		const { locale } = this.props;
		const options: Intl.DateTimeFormatOptions = { hour: 'numeric', timeZone: 'UTC' };
		const { hour12 } = getDateTimeFormat(locale, options).resolvedOptions();
		if (!hour12) options.hour = '2-digit';
		if (!hour12 || minutes % 60) options.minute = '2-digit';
		return getDateTimeFormat(locale, options).format((minutes % DAY_MINUTES) * MINUTE_MS);
	}

	/**
	 * The time of an event, or its dates when it has none. `day` is the day of the page around it: a
	 * side on a different day tells its weekday, or its date when that is a week away.
	 */
	timeText(entry: Entry<unknown>, day?: number) {
		const { allDay, from, to, startDay, endDay } = entry;
		if (allDay) {
			return startDay === endDay
				? this.text(ALL_DAY)
				: this.formatDays(startDay, endDay, { month: 'short', day: 'numeric' });
		}
		if (startDay === endDay && lastDay(entry) === endDay) {
			return this.#timeFormat.formatRange(from, to);
		}
		// A range of `Intl` that goes over midnight writes two full dates, with no short form.
		const side = (instant: number, onDay: number, realDay: number) => {
			if (onDay === day) return this.#clockFormat.format(instant);
			const near = day !== undefined && Math.abs(realDay - day) < 7;
			return (near ? this.#weekdayFormat : this.#dateTimeFormat).format(instant);
		};
		return `${side(from, startDay, startDay)} – ${side(to, endDay, lastDay(entry))}`;
	}

	// One formatter for all of the events: a look in the cache for each one is slow.
	#formatOf(options: Intl.DateTimeFormatOptions) {
		return getDateTimeFormat(this.props.locale, {
			...options,
			hour: 'numeric',
			minute: '2-digit',
			timeZone: this.timeZone
		});
	}
	readonly #timeFormat = $derived.by(() => this.#formatOf({}));
	readonly #clockFormat = $derived.by(() =>
		getDateTimeFormat(this.props.locale, { timeStyle: 'short', timeZone: this.timeZone })
	);
	readonly #weekdayFormat = $derived.by(() => this.#formatOf({ weekday: 'short' }));
	readonly #dateTimeFormat = $derived.by(() => this.#formatOf({ month: 'short', day: 'numeric' }));

	/** The day, the time and the resource of an entry, for a screen reader. */
	placeText(entry: Entry<unknown>) {
		const { allDay, startDay, endDay, from, to } = entry;
		const time = this.#clockFormat;
		const resource = this.props.resources?.find(({ id }) => id === entry.resourceId);
		const parts = [
			...(allDay || startDay === endDay
				? [startDay === endDay && this.fullDay(startDay), this.timeText(entry, startDay)]
				: [
						this.fullDay(startDay),
						`${time.format(from)} – ${this.fullDay(lastDay(entry))}`,
						time.format(to)
					]),
			resource && String(resource.title ?? resource.id)
		];
		return parts.filter(Boolean).join(', ');
	}

	titleOf(entry: Entry<SchedulerEvent>) {
		return entry.event?.title || this.text(NO_TITLE);
	}

	// A change of view builds the entries again from the same events: the text of an event for a
	// day stays here until the events, the language, the time zone or the resources change. `Intl`
	// is slow, and it was the most of the time of a change of view with many events.
	readonly #texts = $derived.by(() => {
		void [this.props.locale, this.timeZone, this.props.resources];
		return new WeakMap<object, Map<string, { timeText: string; label: string }>>();
	});
	#textsOf(entry: Entry<SchedulerEvent>, day: number | undefined) {
		const { event, from, to, allDay, startDay, endDay, resourceId } = entry;
		const cache = this.#texts;
		let kinds = cache.get(event!);
		if (!kinds) cache.set(event!, (kinds = new Map()));
		const key = `${from}|${to}|${allDay}|${startDay}|${endDay}|${resourceId}|${day}`;
		let texts = kinds.get(key);
		if (!texts) {
			texts = {
				timeText: this.timeText(entry, day),
				label: `${this.titleOf(entry)}, ${this.placeText(entry)}`
			};
			kinds.set(key, texts);
		}
		return texts;
	}

	itemOf(
		entry: Entry<SchedulerEvent>,
		column: number,
		style: string,
		day: number | undefined,
		extra: Partial<SchedulerItem>
	): SchedulerItem {
		return {
			key: `${typeof entry.event!.id}:${entry.event!.id}|${column}`,
			event: entry.event!,
			view: this.props.view,
			bar: entry.bar,
			...this.#textsOf(entry, day),
			continuesBefore: false,
			continuesAfter: false,
			preview: false,
			style,
			column,
			...extra
		};
	}

	announce(message: string) {
		announcePolite(message, this.rootElement?.ownerDocument);
	}

	// --- Changes ------------------------------------------------------------------------------

	get #options(): PlaceOptions {
		return {
			timeZone: this.timeZone!,
			snap: this.props.snapMinutes ?? this.props.slotMinutes,
			slot: this.props.slotMinutes,
			dayStart: this.dayStart,
			dayEnd: this.dayEnd
		};
	}

	#changeOf(draft: Omit<Draft, 'valid'>): SchedulerChange {
		return {
			...placementOf(draft.entry, this.timeZone!),
			event: draft.source?.event ?? null,
			kind: draft.kind,
			reason: draft.reason
		};
	}

	#aim(draft: Omit<Draft, 'valid'>) {
		const known = this.draft;
		if (known && known.kind === draft.kind && isSamePlace(known.entry, draft.entry)) return;
		this.draft = { ...draft, valid: this.#validOf(draft) };
	}

	#validOf(draft: Omit<Draft, 'valid'>) {
		return (
			!this.#away &&
			!this.ranges.some((range) => isBlockedBy(draft.entry, range)) &&
			this.props.canChange?.(this.#changeOf(draft)) !== false
		);
	}

	/** The pointer is far outside the view. */
	#away = false;
	#awayFrom(point: DragPoint) {
		const box = this.surface?.scroller?.()?.getBoundingClientRect();
		return !!box && isAway(point, box);
	}

	cancel() {
		this.#stopDrag?.();
		this.#stopDrag = undefined;
		const { draft } = this;
		this.draft = null;
		if (draft?.source && draft.reason === 'keyboard') {
			this.announce(this.text(SORTABLE_CANCELLED, { item: this.titleOf(draft.source) }));
		}
	}

	/** Makes the change of the draft, unless the place is bad or your code refuses it. */
	async drop() {
		const { draft } = this;
		this.#stopDrag?.();
		this.#stopDrag = undefined;
		this.draft = null;
		if (!draft || !this.timeZone) return;
		const { source, entry } = draft;
		const time = this.placeText(entry);
		if (!source) {
			if (!draft.valid) return this.announce(this.text(NOT_AVAILABLE, { time }));
			this.props.onCreate?.(this.#changeOf(draft));
			return;
		}
		const item = this.titleOf(source);
		const from = this.placeText(source);
		if (!draft.valid) return this.announce(this.text(CANNOT_MOVE, { item, time, from }));
		const change = this.#changeOf(draft);
		const { id } = source.event!;
		if (!isSamePlace(source, entry)) {
			let given = this.props.onEventChange?.(change as SchedulerEventChange);
			// A refused event is a new element at its old place: the focus of the old one goes with it.
			let focused = false;
			if (given && typeof given === 'object') {
				// One `then` for the consumer's value: some values start their work at each one.
				const promise = Promise.resolve(given);
				const look = () => {
					const active = this.rootElement?.querySelector<HTMLElement>(
						'[data-scheduler-event]:focus'
					);
					focused = active?.dataset.eventId === String(id);
				};
				// Before the listener of `settle`, which takes the event from its new place.
				void promise.then(look, look);
				given = promise;
			}
			const answer = this.pending.settle(id, entry, given);
			if (answer) void this.dropped.mark(id, this.rootElement);
			const accepted = typeof answer === 'boolean' ? answer : await answer;
			if (!accepted) {
				this.dropped.clear();
				this.announce(this.text(REFUSED, { item, from }));
				if (focused) void tick().then(() => this.focusEvent(id, source.startDay));
				return;
			}
			if (!this.props.controlledEvents) this.#write(id, change);
		}
		this.announce(this.text(MOVED, { item, time }));
	}

	#write(id: SchedulerKey, { start, end, resourceId }: SchedulerChange) {
		this.#set.setEvents(
			(this.props.events ?? []).map((event) =>
				event.id === id
					? { ...event, start, end, ...(resourceId === undefined ? null : { resourceId }) }
					: event
			)
		);
	}

	/** Creates an event at one place, without a drag. */
	create(from: Aim, reason: SchedulerReason, to = from) {
		if (!this.canCreate || !this.timeZone) return;
		this.draft = null;
		this.#aim({ kind: 'create', reason, source: null, entry: this.select(from, to) });
		void this.drop();
	}

	select(from: Aim, to = from): Entry<SchedulerEvent> {
		return selectEntry(from, to, this.#options);
	}

	// --- Pointer ------------------------------------------------------------------------------

	pressEntry(
		event: PointerEvent,
		element: HTMLElement,
		source: Entry<SchedulerEvent>,
		edge: 'start' | 'end' | undefined
	) {
		const grab = this.surface?.locate({ x: event.clientX, y: event.clientY });
		if (!grab) return;
		const kind = edge ? 'resize' : 'move';
		const id = source.event?.id;
		const month = grab.mode === 'date';
		const day = edge === 'start' ? 'startDay' : 'endDay';
		// A move goes to other days, and up and down too, unless it is a bar of hours in the row at
		// the top. An edge of a bar goes to other days. An edge of a block goes up and down, and to
		// another day only when the pointer goes there: until then, a scroll to the side would only
		// take the event out of sight.
		const axes = () => ({
			x: !edge || source.bar || month || (this.draft?.entry ?? source)[day] !== source[day],
			y: month || (edge ? !source.bar : !source.bar || source.allDay)
		});
		this.#follow(
			event,
			element,
			axes,
			(aim) =>
				this.#aim({
					kind,
					reason: 'pointer',
					source,
					entry: edge
						? resizeEntry(source, edge, aim, this.#options, grab)
						: moveEntry(source, grab, aim, this.#options)
				}),
			// A finger takes an edge only when its handles are active: it wants to resize, so it waits for nothing.
			edge ? 0 : undefined,
			// A hold that starts a drag also selects the event: its handles become active.
			() => this.finger && id !== undefined && this.showHandles(id)
		);
	}

	/** Makes the handles of one event active: a finger resizes with them at once. */
	showHandles(id: SchedulerKey) {
		this.handlesId = id;
	}

	hideHandles() {
		this.handlesId = null;
	}

	pressEmpty(event: PointerEvent, element: HTMLElement) {
		const from = this.surface?.locate({ x: event.clientX, y: event.clientY });
		if (!from) return;
		// New hours stay in the day of the press, and new full days have no hours.
		const axes = () => ({ x: from.mode !== 'time', y: from.mode !== 'allday' });
		this.#follow(event, element, axes, (aim) =>
			this.#aim({ kind: 'create', reason: 'pointer', source: null, entry: this.select(from, aim) })
		);
	}

	#follow(
		event: PointerEvent,
		source: HTMLElement,
		axes: () => DragAxes,
		onAim: (aim: Aim) => void,
		touchDelay?: number,
		onBegin?: () => void
	) {
		this.cancel();
		this.#away = false;
		const aimAt = (point: DragPoint) => {
			const away = this.#awayFrom(point);
			const aim = this.surface?.locate(point);
			if (away === this.#away) {
				if (aim) onAim(aim);
				return;
			}
			// The place of the draft stays: only its look and its drop change.
			this.#away = away;
			if (aim) onAim(aim);
			const { draft } = this;
			if (draft) this.draft = { ...draft, valid: this.#validOf(draft) };
		};
		this.dropped.clear();
		this.#stopDrag = startPointerDrag({
			event,
			source,
			touchDelay,
			scroller: () => this.surface?.scroller?.() ?? null,
			insets: () => this.surface?.insets?.() ?? { top: 0, left: 0, right: 0 },
			axes,
			// A drag that stays in its day has its day in sight already.
			keep: (point) => (axes().x ? this.surface?.columnAt?.(point) : undefined),
			onStart: (point) => {
				onBegin?.();
				aimAt(point);
			},
			onMove: aimAt,
			onDrop: () => {
				this.#stopDrag = undefined;
				if (this.#away) this.draft = null;
				else void this.drop();
				this.#away = false;
			},
			onCancel: () => {
				this.#stopDrag = undefined;
				this.#away = false;
				this.draft = null;
			}
		});
	}

	// --- Keyboard -----------------------------------------------------------------------------

	/** Picks an event up. The keys then move the event, until it is dropped. */
	pickUp(source: Entry<SchedulerEvent>, isRtl: boolean) {
		this.cancel();
		this.#aim({ kind: 'move', reason: 'keyboard', source, entry: source });
		// The place of an event can be bad already: that is not the fault of the user.
		this.announce(this.text(SORTABLE_PICKED_UP, { item: this.titleOf(source) }));

		const focusBack = (day = source.startDay) =>
			tick().then(() => this.focusEvent(source.event!.id, day));
		// The keys can page to a different range. Escape goes back to the one of the pick-up.
		const origin = { day: this.day, view: this.props.view };
		this.dropped.clear();
		this.#stopDrag = startKeyboardDrag({
			view: this.rootElement?.ownerDocument.defaultView ?? window,
			onKey: (key, shift) => this.#step(key, shift, isRtl),
			onDrop: () => {
				const day = this.draft?.entry.startDay;
				void this.drop();
				void focusBack(day);
			},
			onCancel: (back) => {
				this.cancel();
				if (!back) return;
				this.goTo(origin.day, origin.view);
				void focusBack();
			}
		});
	}

	#step(key: string, shift: boolean, isRtl: boolean) {
		const { draft } = this;
		if (!draft?.source) return;
		const forward = isRtl ? 'ArrowLeft' : 'ArrowRight';
		const back = isRtl ? 'ArrowRight' : 'ArrowLeft';
		const x = key === forward ? 1 : key === back ? -1 : 0;
		const y = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
		const page = key === 'PageDown' ? 1 : key === 'PageUp' ? -1 : 0;
		if (!x && !y && !page) return;

		const { entry, source } = draft;
		const { bar, resourceId } = entry;
		const month = this.props.view === 'month';
		const options = this.#options;
		const mode = month ? 'date' : bar ? 'allday' : 'time';
		const grab: Aim = { mode, resourceId, day: entry.startDay, minutes: entry.startMinutes };
		const aim = { ...grab };
		const length = source.allDay ? undefined : source.to - source.from;
		const place = () => {
			if (!shift) return moveEntry(entry, grab, aim, options, length);
			return month && !bar ? entry : resizeEntry(entry, 'end', aim, options);
		};

		if (shift) {
			const days = month ? x + y * 7 : x;
			aim.day = entry.endDay + days;
			aim.minutes = entry.endMinutes + (mode === 'time' ? y * options.snap : 0);
		} else {
			if (page) {
				const from = this.day;
				this.go(page as 1 | -1);
				aim.day += this.day - from;
			} else if (month) aim.day += x + y * 7;
			else if (x) {
				const { columns } = this;
				const index = columns.findIndex(
					({ day, resource }) =>
						day === entry.startDay && (resourceId === undefined || resource?.id === resourceId)
				);
				const column = index < 0 ? undefined : columns[index + x];
				aim.day = column?.day ?? (index < 0 ? aim.day + x : aim.day);
				aim.resourceId = column?.resource?.id ?? resourceId;
			} else if (entry.allDay && y > 0) {
				aim.mode = 'time';
				aim.minutes = Math.max(this.dayStart, 8 * 60);
			} else if (!bar && y < 0 && entry.startMinutes <= this.dayStart && this.hasAllDayRow) {
				aim.mode = 'allday';
			} else if (!bar) aim.minutes += y * options.snap;
		}

		let next = place();
		// A time that the clock skips goes forward, thus a step up into it goes down: go over it.
		const side = shift ? 'to' : 'from';
		while (
			y < 0 &&
			aim.mode === 'time' &&
			next[side] >= entry[side] &&
			aim.minutes > this.dayStart
		) {
			aim.minutes -= options.snap;
			next = place();
		}

		this.#aim({ kind: shift ? 'resize' : 'move', reason: 'keyboard', source, entry: next });
		if (month && (next.startDay < this.firstDay || next.startDay > this.lastDay)) {
			this.goTo(next.startDay);
		}
		const time = this.placeText(next);
		this.announce(this.draft?.valid === false ? this.text(NOT_AVAILABLE, { time }) : time);
		void tick().then(() => {
			const preview = this.rootElement?.querySelector('[data-scheduler-event][data-preview]');
			if (preview) this.reveal(preview);
		});
	}

	/** Shows an element that the keyboard is on, or that goes with it. */
	reveal(element: Element) {
		if (this.surface?.reveal) this.surface.reveal(element);
		else element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	/** `day` is where the event is now: a month with no room for it takes the focus there. */
	focusEvent(id: SchedulerKey, day: number) {
		for (const element of this.rootElement?.querySelectorAll<HTMLElement>(
			'[data-scheduler-event]:not([data-preview])'
		) ?? []) {
			if (element.dataset.eventId !== String(id)) continue;
			element.focus({ preventScroll: true });
			// A refused drop takes the event back to a day that can be out of sight.
			return this.reveal(element);
		}
		this.rootElement
			?.querySelector<HTMLElement>(`[data-scheduler-day="${formatDay(day)}"]`)
			?.focus();
	}

	/** Stops the drag when the component goes away. */
	destroy() {
		this.#stopDrag?.();
	}
}
