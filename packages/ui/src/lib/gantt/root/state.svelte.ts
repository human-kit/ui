/* eslint-disable svelte/prefer-svelte-reactivity -- Each Map and Set here is a new value, and nothing changes it after. */
import { tick } from 'svelte';
import { getFirstDayOfWeek, resolveFirstDayOfWeek } from '../../calendar/root/date-utils.js';
import { getDateTimeFormat } from '../../internal/intl-cache.js';
import {
	SORTABLE_CANCELLED,
	SORTABLE_PICKED_UP,
	localize
} from '../../internal/localized-strings.js';
import { classNames } from '../../internal/timeline/class-names.svelte.js';
import { Dropped } from '../../internal/timeline/dropped.svelte.js';
import { isSamePlace, placementOf, type Entry } from '../../internal/timeline/entries.js';
import { startKeyboardDrag } from '../../internal/timeline/keyboard-drag.js';
import { PendingChanges } from '../../internal/timeline/pending-changes.svelte.js';
import { EdgeHover } from '../../internal/timeline/edge-hover.svelte.js';
import { isAway, startPointerDrag, type DragPoint } from '../../internal/timeline/pointer-drag.js';
import {
	CANNOT_MOVE,
	MOVED,
	NOT_AVAILABLE,
	NO_TITLE,
	REFUSED
} from '../../internal/timeline/strings.js';
import {
	DAY_MINUTES,
	DAY_MS,
	MINUTE_MS,
	formatDay,
	getSystemTimeZone,
	parseDay,
	toInstant,
	toWall
} from '../../internal/timeline/zoned-time.js';
import { announcePolite } from '../../primitives/live-announcer.js';
import type {
	GanttClasses,
	GanttItem,
	GanttKey,
	GanttReason,
	GanttRootProps,
	GanttScale,
	GanttTask,
	GanttTaskChange
} from '../types.js';
import {
	LEVELS,
	SCALES,
	barOf,
	buildRows,
	packRow,
	floorTo,
	resizeEntry,
	rowAtLine,
	shiftEntry,
	sidesOf,
	type Bar,
	type Calendar,
	type Row,
	type Shift
} from './model.js';
import { DEPENDS_ON, MILESTONE } from './strings.js';

const CLASS_KEYS = [
	'bar',
	'barTitle',
	'resizeHandle',
	'header',
	'labelHeader',
	'axis',
	'columnGroup',
	'columnHeader',
	'row',
	'label',
	'toggle',
	'column',
	'link',
	'now',
	'nowLabel'
] as const satisfies (keyof GanttClasses)[];

/** The sizes are in CSS, thus a server and a media query can use them. */
export const ROW_HEIGHT = 'var(--gantt-row-height,2.5rem)';
export const BAR_HEIGHT = 'var(--gantt-bar-height,1.5rem)';
const SUMMARY_HEIGHT = `var(--gantt-summary-height,${BAR_HEIGHT})`;

type Props = Required<Pick<GanttRootProps, 'scale' | 'readonly'>> &
	GanttRootProps & { locale: string };

type Setters = {
	setTasks: (tasks: GanttTask[]) => void;
	setScale: (scale: GanttScale) => void;
	setExpanded: (keys: Set<GanttKey>) => void;
};

/** The pixels that the name of a group of the header, such as a month, takes. */
const GROUP_ROOM_PX = 96;

/** A change that is not made yet. */
export type Draft = {
	kind: 'move' | 'resize';
	reason: GanttReason;
	source: Bar;
	entry: Entry<GanttTask>;
	valid: boolean;
	/** The pointer is far outside the chart: a drop there changes nothing. */
	away?: boolean;
};

/** What has the tab stop: the name of a row, or a bar in it. */
export type Active = { row: GanttKey; task: GanttKey | null };

type Point = { instant: number; row: number };

/** The parts of the chart that a drag and the focus need. */
export type Surface = {
	locate: (point: DragPoint) => Point;
	scroller: () => HTMLElement | null;
	insets: () => { top: number; left: number; right: number };
	/** The `scrollLeft` that shows the first and the last instant of a range, with no room left. */
	limitsOf: (range: Range) => { min: number; max: number };
	/** Brings a row, or the line of a task in it, and a part of the time into view. */
	reveal: (
		row: number,
		sides?: Pick<Bar, 'start' | 'end' | 'milestone'>,
		options?: { task?: GanttKey; side?: 'start' | 'end'; center?: boolean; usable?: boolean }
	) => void;
	/** Gives the focus to the element with the tab stop. */
	focus: () => void;
	/** Where the chart is: the first instant on the screen, and the scroll of the rows. */
	look: () => { instant: number; top: number };
	/** Goes back to a place that `look` gave. */
	lookAt: (look: { instant: number; top: number }) => void;
};

type Range = { start: number; end: number };

export class GanttState {
	readonly props: Props;
	readonly #set: Setters;

	/** The current instant, after the page starts. The server does not know it. */
	now: number | undefined = $state.raw();
	draft: Draft | null = $state.raw(null);
	readonly pending = new PendingChanges<Entry<GanttTask>>();
	readonly dropped = new Dropped();
	readonly classes = classNames(CLASS_KEYS, () => this.props.classes);
	active: Active | null = $state.raw(null);
	/** The kind of the last pointer over the chart: it tells what a finger or a pen needs. */
	pointer = $state('');
	/** The id of the task whose handles are active: a finger tapped its bar, or held it. */
	handlesId: GanttKey | null = $state.raw(null);
	/** The resize edges: only the bar under a mouse or a pen has them. */
	readonly edges = new EdgeHover();
	/** The last press acted as a finger: a finger, or a pen that did not hover over its bar. */
	finger = false;
	surface: Surface | null = null;
	rootElement: HTMLElement | null = null;
	instructionsId = '';
	/** The pixels of the two sizes. The chart reads them from the page when they change. */
	rowHeight = $state.raw(40);
	barHeight = $state.raw(24);
	/** The width of the time on the screen. A server does not know it. */
	viewportWidth = $state.raw(1000);
	/**
	 * Dates that the chart keeps, also without a task there: the ones of before a drop, thus the
	 * other bars stay in place, and today when the user goes to it.
	 */
	#kept: Range | null = $state.raw(null);
	/** The dates of the chart when the drag that runs started. */
	#atPickUp: Range | undefined;
	#stopDrag: (() => void) | undefined;

	constructor(props: Props, setters: Setters) {
		this.props = props;
		this.#set = setters;
	}

	// --- Time ---------------------------------------------------------------------------------

	readonly #knownZone = $derived.by(
		() => this.props.timeZone ?? (this.now === undefined ? undefined : getSystemTimeZone())
	);
	/** Dates without a time are at the same place in every zone, thus UTC is good for them. */
	readonly timeZone = $derived.by(() => this.#knownZone ?? 'UTC');

	readonly calendar: Calendar = $derived.by(() => ({
		timeZone: this.timeZone,
		firstWeekday: this.props.firstDayOfWeek
			? resolveFirstDayOfWeek(this.props.locale, this.props.firstDayOfWeek)
			: getFirstDayOfWeek(this.props.locale)
	}));

	readonly level = $derived.by(() => LEVELS[this.props.scale]);
	readonly msPerPixel = $derived.by(
		() => this.level.ms / Math.max(1, this.props.unitWidth ?? this.level.width)
	);

	readonly scales = $derived.by(() =>
		SCALES.filter((scale) => !this.props.scales || this.props.scales.includes(scale))
	);

	/** The next scale, nearer (-1) or farther (1). */
	nextScale(step: 1 | -1): GanttScale | undefined {
		const from = SCALES.indexOf(this.props.scale);
		const next = this.scales.filter((scale) => (SCALES.indexOf(scale) - from) * step > 0);
		return step > 0 ? next[0] : next[next.length - 1];
	}

	zoom(step: 1 | -1) {
		const next = this.nextScale(step);
		if (next) this.#set.setScale(next);
	}

	goToday() {
		const now = Date.now();
		const room = this.viewportWidth * this.msPerPixel;
		this.#kept = {
			start: Math.min(this.range.start, now - room),
			end: Math.max(this.range.end, now + room)
		};
		const sides = { start: now, end: now, milestone: false };
		void tick().then(() => this.surface?.reveal(-1, sides, { center: true }));
	}

	#instantOf(date: string | undefined): number | undefined {
		const day = date ? parseDay(date) : null;
		return day === null ? undefined : toInstant(day, 0, this.timeZone);
	}

	readonly defaultInstant = $derived.by(() => this.#instantOf(this.props.defaultDate));

	/**
	 * The first and the last instant of the chart. It grows with a bar that goes past it, and the
	 * chart keeps the middle of the screen in place.
	 */
	readonly range: Range = $derived.by(() => {
		const { calendar, draft } = this;
		const { scale } = this.props;
		let start = Infinity;
		let end = -Infinity;
		const add = (sides: Range) => {
			start = Math.min(start, sides.start);
			end = Math.max(end, sides.end);
		};
		for (const bar of this.layout.bars.values()) add(bar);
		if (draft) add(sidesOf(draft.entry, this.timeZone));
		const { defaultInstant } = this;
		if (defaultInstant !== undefined) add({ start: defaultInstant, end: defaultInstant });
		if (start > end) {
			const now = this.now ?? Date.UTC(2026, 0, 1);
			add({ start: now, end: now });
		}
		// Room at the two sides. The first task is on the screen without a scroll, also on a server.
		start = floorTo(start, scale, calendar, -1);
		end = floorTo(end, scale, calendar, 2);
		if (this.#kept) add(this.#kept);
		// A drag does not take dates away: the scroll needs them to stay where it is.
		if (draft) add(this.#atPickUp!);
		start = this.#instantOf(this.props.start) ?? start;
		const last = parseDay(this.props.end ?? '');
		if (last !== null) end = toInstant(last + 1, 0, this.timeZone);
		// The columns go to the end of the screen, also from your date: the chart opens there.
		const from = last === null ? Math.max(start, defaultInstant ?? start) : start;
		end = Math.max(end, from + this.viewportWidth * this.msPerPixel);
		const { group } = this.level;
		if (last === null && group) {
			// The end of the dates cuts the name of the last group: give that group room for it.
			const named = floorTo(end - 1, group, calendar) + GROUP_ROOM_PX * this.msPerPixel;
			if (end < named) end = floorTo(named - 1, scale, calendar, 1);
		}
		return { start, end };
	});

	/** The pixels from the start of the chart. */
	x(instant: number) {
		return (instant - this.range.start) / this.msPerPixel;
	}
	instantAt(x: number) {
		return this.range.start + x * this.msPerPixel;
	}
	readonly width = $derived.by(() => this.x(this.range.end));

	// --- Rows ---------------------------------------------------------------------------------

	readonly #expanded = $derived.by(() =>
		this.props.expandedKeys ? new Set(this.props.expandedKeys) : undefined
	);

	readonly #tasks = $derived.by(() => {
		const tasks = this.props.tasks ?? [];
		if (this.#knownZone) return tasks;
		// The server does not know the place of a time without a zone for the screen.
		return tasks.map((task) =>
			task.start && parseDay(task.start) === null ? { ...task, start: undefined } : task
		);
	});

	readonly layout = $derived.by(() => {
		const pending = this.pending.entries;
		const { timeZone } = this;
		return buildRows({
			tasks: pending.size
				? this.#tasks.map((task) => {
						const entry = pending.get(task.id);
						return entry ? { ...task, rowId: entry.resourceId } : task;
					})
				: this.#tasks,
			rows: this.props.rows,
			expanded: this.#expanded,
			barOf: (task) => {
				const entry = pending.get(task.id);
				const bar = barOf(task, timeZone);
				return entry ? { ...bar, entry, ...sidesOf(entry, timeZone) } : bar;
			},
			milestoneLength: this.#milestoneLength,
			timeZone
		});
	});

	/** The length of a milestone for the lines of a row. Without `rows`, a row has one bar. */
	get #milestoneLength() {
		return this.props.rows ? this.barHeight * this.msPerPixel : 0;
	}

	readonly rows = $derived.by(() => this.layout.rows);

	readonly #tasksById = $derived.by(
		() => new Map((this.props.tasks ?? []).map((task) => [task.id, task]))
	);
	readonly #rowsById = $derived.by(() => new Map(this.rows.map((row, index) => [row.id, index])));

	readonly #dependenciesOf = $derived.by(() => {
		const map = new Map<GanttKey, GanttKey[]>();
		for (const { from, to } of this.props.dependencies ?? []) {
			map.set(to, [...(map.get(to) ?? []), from]);
		}
		return map;
	});

	rowIndex(id: GanttKey | undefined) {
		return id === undefined ? -1 : (this.#rowsById.get(id) ?? -1);
	}

	/** The element with the tab stop. The first row has it at the start. */
	readonly stop: Active | null = $derived.by(() => {
		const { active, rows } = this;
		const row = rows[this.rowIndex(active?.row)];
		if (!row) return rows.length ? { row: rows[0].id, task: null } : null;
		const task = active!.task;
		const known = task === null || row.bars.some((bar) => bar.entry.event!.id === task);
		return known ? active : { row: row.id, task: null };
	});

	toggle(row: Row, open = !row.expanded) {
		if (!row.expandable || row.expanded === open) return;
		const keys = this.#expanded
			? new Set(this.#expanded)
			: new Set((this.props.rows ?? this.props.tasks ?? []).map(({ id }) => id));
		if (open) keys.add(row.id);
		else keys.delete(row.id);
		this.#set.setExpanded(keys);
	}

	canEdit(bar: Bar) {
		const task = bar.entry.event!;
		return !this.props.readonly && !bar.summary && !task.disabled && !this.pending.has(task.id);
	}

	/** `false` when your code takes the change of the draft away: `readonly`, or a `disabled` task. */
	get draftAllowed() {
		const { draft } = this;
		if (!draft) return true;
		return !this.props.readonly && !this.taskOf(draft.source.entry.event!.id)?.disabled;
	}

	/** Your object, and not a copy that the chart made. */
	taskOf(id: GanttKey) {
		return this.#tasksById.get(id)!;
	}

	// --- Text ---------------------------------------------------------------------------------

	text = (table: Parameters<typeof localize>[1], params?: Record<string, string | number>) =>
		localize(this.props.locale, table, params);

	format(day: number, options: Intl.DateTimeFormatOptions) {
		return getDateTimeFormat(this.props.locale, { ...options, timeZone: 'UTC' }).format(
			day * DAY_MS
		);
	}

	readonly #dayFormat = $derived.by(() =>
		getDateTimeFormat(this.props.locale, { dateStyle: 'medium', timeZone: 'UTC' })
	);
	readonly #timeFormat = $derived.by(() =>
		getDateTimeFormat(this.props.locale, {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: this.timeZone
		})
	);
	readonly #hourFormat = $derived.by(() =>
		getDateTimeFormat(this.props.locale, { hour: 'numeric', timeZone: this.timeZone })
	);

	formatHour(instant: number) {
		return this.#hourFormat.format(instant);
	}

	/** The current time on the time scale. A date is enough when a unit is a day or more. */
	readonly nowText = $derived.by(() => {
		const options: Intl.DateTimeFormatOptions =
			this.props.scale === 'hour' ? { timeStyle: 'short' } : { month: 'short', day: 'numeric' };
		return getDateTimeFormat(this.props.locale, { ...options, timeZone: this.timeZone }).format(
			this.now
		);
	});

	// A change of scale builds the items again from the same tasks: the text of a time stays here until
	// the language or the time zone changes. `Intl` is slow, and it was a third of the time of a change
	// of scale with many bars.
	readonly #times = $derived.by(() => {
		void [this.#dayFormat, this.#timeFormat];
		return new Map<string, string>();
	});

	timeText({ allDay, startDay, endDay, from, to }: Entry<unknown>, milestone = false) {
		const last = allDay ? (milestone ? startDay : endDay) : milestone ? from : to;
		const key = `${allDay ? startDay : from}|${last}|${allDay}`;
		const times = this.#times;
		let text = times.get(key);
		if (text === undefined) {
			text = allDay
				? this.#dayFormat.formatRange(startDay * DAY_MS, last * DAY_MS)
				: this.#timeFormat.formatRange(from, last);
			// A drag makes a new time for each step: the cache does not grow without a limit.
			if (times.size >= 5000) times.clear();
			times.set(key, text);
		}
		return text;
	}

	titleOf({ title }: { title?: string }) {
		return title || this.text(NO_TITLE);
	}

	#placeText(entry: Entry<GanttTask>, milestone: boolean) {
		const row = this.props.rows && this.rows[this.rowIndex(entry.resourceId)];
		return [this.timeText(entry, milestone), row && String(row.title ?? row.id)]
			.filter(Boolean)
			.join(', ');
	}

	itemOf(bar: Bar, lane: number, preview = false): GanttItem {
		const { entry, milestone, summary, progress } = bar;
		const task = this.taskOf(entry.event!.id);
		const before = this.#dependenciesOf.get(task.id)?.flatMap((id) => {
			const known = this.#tasksById.get(id);
			return known ? this.titleOf(known) : [];
		});
		const timeText = this.timeText(entry, milestone);
		const { left, right } = this.boxOf(bar);
		const height = summary ? SUMMARY_HEIGHT : BAR_HEIGHT;
		const sides = milestone
			? `inset-inline-start:calc(${(left + right) / 2}px - ${BAR_HEIGHT} / 2);width:${BAR_HEIGHT};`
			: `inset-inline-start:${left}px;width:${right - left}px;`;
		return {
			task,
			timeText,
			label: [
				this.titleOf(task),
				milestone && this.text(MILESTONE),
				timeText,
				progress !== undefined && !milestone && `${Math.round(progress)}%`,
				before?.length && this.text(DEPENDS_ON, { items: before.join(', ') })
			]
				.filter(Boolean)
				.join(', '),
			milestone,
			summary,
			progress,
			preview,
			width: milestone ? this.barHeight : right - left,
			style:
				`position:absolute;${sides}height:${height};` +
				`top:calc(${ROW_HEIGHT} * ${lane + 0.5} - ${height} / 2);`
		};
	}

	/** The two sides of a bar, in pixels. A milestone is a square at its instant. */
	boxOf({ start, end, milestone }: Pick<Bar, 'start' | 'end' | 'milestone'>) {
		const left = this.x(start);
		const right = this.x(end);
		if (!milestone) return { left, right: Math.max(right, left + 4) };
		const half = this.barHeight / 2;
		return { left: (left + right) / 2 - half, right: (left + right) / 2 + half };
	}

	announce(message: string) {
		announcePolite(message, this.rootElement?.ownerDocument);
	}

	// --- Changes ------------------------------------------------------------------------------

	get #snap() {
		return this.props.snapMinutes ?? (this.props.scale === 'hour' ? 15 : DAY_MINUTES);
	}

	/** Full steps in a length of time. Days go by the clock on the wall, also with 23 or 25 hours. */
	#stepsIn(ms: number, allDay: boolean): Shift {
		const snap = allDay ? DAY_MINUTES : this.#snap;
		const steps = Math.round(ms / (snap * MINUTE_MS));
		return snap % DAY_MINUTES === 0
			? { days: (steps * snap) / DAY_MINUTES }
			: { minutes: steps * snap };
	}

	#changeOf({ source, entry, kind, reason }: Omit<Draft, 'valid'>): GanttTaskChange {
		const { start, end } = placementOf(entry, this.timeZone);
		return {
			task: this.taskOf(source.entry.event!.id),
			start,
			end,
			...(entry.resourceId === undefined ? null : { rowId: entry.resourceId }),
			kind,
			reason
		};
	}

	#aim(draft: Omit<Draft, 'valid'>) {
		const known = this.draft;
		if (known && known.away === draft.away && isSamePlace(known.entry, draft.entry)) return;
		if (!this.draft) this.#atPickUp = this.range;
		const { start, end } = this.#limits;
		const sides = sidesOf(draft.entry, this.timeZone);
		const valid =
			!draft.away &&
			sides.start >= start &&
			sides.end <= end &&
			this.props.canChange?.(this.#changeOf(draft)) !== false;
		this.draft = { ...draft, valid };
	}

	/** The dates that you gave for the chart. A task cannot leave them. */
	get #limits(): Range {
		const last = parseDay(this.props.end ?? '');
		return {
			start: this.#instantOf(this.props.start) ?? -Infinity,
			end: last === null ? Infinity : toInstant(last + 1, 0, this.timeZone)
		};
	}

	#move(
		kind: Draft['kind'],
		bar: Bar,
		from: Entry<GanttTask>,
		shift: Shift,
		edge: 'start' | 'end'
	) {
		return kind === 'move'
			? shiftEntry(from, shift, this.timeZone)
			: resizeEntry(from, edge, shift, this.#snap, this.timeZone);
	}

	#end() {
		// To stop a drag cancels it, and that comes back here.
		const stop = this.#stopDrag;
		this.#stopDrag = undefined;
		stop?.();
		this.dropped.clear();
		if (this.draft) this.#kept = this.range;
		this.draft = null;
	}

	cancel() {
		const { draft } = this;
		this.#end();
		if (draft?.reason === 'keyboard') {
			const item = this.titleOf(draft.source.entry.event!);
			this.announce(this.text(SORTABLE_CANCELLED, { item }));
		}
	}

	async drop() {
		const { draft } = this;
		this.#end();
		if (!draft || draft.away) return;
		const { source, entry } = draft;
		const time = this.#placeText(entry, source.milestone);
		const { id } = source.entry.event!;
		const item = this.titleOf(source.entry.event!);
		const from = this.#placeText(source.entry, source.milestone);
		if (!draft.valid) return this.announce(this.text(CANNOT_MOVE, { item, time, from }));
		if (!isSamePlace(source.entry, entry)) {
			const change = this.#changeOf(draft);
			const answer = this.pending.settle(id, entry, this.props.onTaskChange?.(change));
			if (answer) {
				// The bar is at its new place also while a save waits: the tab stop goes with it.
				this.#follow(id, entry.resourceId);
				void this.dropped.mark(id, this.rootElement);
				this.#show(draft);
			}
			const accepted = typeof answer === 'boolean' ? answer : await answer;
			if (!accepted) {
				this.dropped.clear();
				this.#follow(id, source.entry.resourceId);
				return this.announce(this.text(REFUSED, { item, from }));
			}
			if (!this.props.controlledTasks) this.#write(id, change);
		}
		this.announce(this.text(MOVED, { item, time }));
	}

	/** The tab stop of a bar goes with it to a different row. */
	#follow(task: GanttKey, row: GanttKey | undefined) {
		if (this.active?.task === task && row !== undefined) this.active = { row, task };
	}

	/** A drop can leave what you changed out of view: the chart brings it back then. */
	#show({ kind, reason, source, entry }: Draft) {
		const after = sidesOf(entry, this.timeZone);
		const { id } = source.entry.event!;
		let side: 'start' | 'end' | undefined;
		if (kind === 'resize') side = after.start === source.start ? 'end' : 'start';
		// The keys showed the dates, and the user looks there: only the line of the bar can be out.
		const sides = reason === 'pointer' ? { ...after, milestone: source.milestone } : undefined;
		const options = { task: id, side, usable: true };
		void tick().then(() =>
			this.surface?.reveal(this.layout.rowOfTask.get(id) ?? -1, sides, options)
		);
	}

	#write(id: GanttKey, { start, end, rowId }: GanttTaskChange) {
		this.#set.setTasks(
			(this.props.tasks ?? []).map((task) =>
				task.id === id ? { ...task, start, end, ...(rowId === undefined ? null : { rowId }) } : task
			)
		);
	}

	press(event: PointerEvent, element: HTMLElement, bar: Bar, edge: 'start' | 'end' | undefined) {
		const { surface } = this;
		const grab = surface?.locate({ x: event.clientX, y: event.clientY });
		if (!surface || !grab) return;
		const kind = edge ? 'resize' : 'move';
		const { entry } = bar;
		this.#end();
		const base = this.range;
		this.#stopDrag = startPointerDrag({
			event,
			source: element,
			// A finger takes an edge only when the handles are active: it wants to resize, so it waits
			// for nothing.
			touchDelay: edge ? 0 : undefined,
			scroller: surface.scroller,
			insets: surface.insets,
			// A bar goes along the dates. Only a move in a chart with rows also goes to a different row.
			axes: () => ({ x: true, y: kind === 'move' && !!this.props.rows }),
			// The scroll of the edge goes only through the dates that the chart had at the press. The
			// preview adds room past them, and the scroll would run behind the pointer.
			scrollLimits: () => surface.limitsOf(base),
			// A hold that starts a drag also selects the bar: its handles become active.
			onStart: () => this.finger && this.showHandles(entry.event!.id),
			onMove: (point) => {
				const { instant, row } = surface.locate(point);
				const shift = this.#stepsIn(instant - grab.instant, entry.allDay);
				let next = this.#move(kind, bar, entry, shift, edge ?? 'end');
				if (this.props.rows && kind === 'move' && this.rows[row]) {
					next = { ...next, resourceId: this.rows[row].id };
				}
				const box = surface.scroller()?.getBoundingClientRect();
				const away = !!box && isAway(point, box);
				this.#aim({ kind, reason: 'pointer', source: bar, entry: next, away });
			},
			onDrop: () => {
				this.#stopDrag = undefined;
				void this.drop();
			},
			// The press stays listened to after an `Escape`, thus it must not be stopped from here.
			onCancel: () => {
				this.#stopDrag = undefined;
				this.cancel();
			}
		});
	}

	/** Makes the handles of one bar active: a finger resizes with them at once. */
	showHandles(id: GanttKey) {
		this.handlesId = id;
	}

	hideHandles() {
		this.handlesId = null;
	}

	pickUp(bar: Bar, isRtl: boolean) {
		const { entry } = bar;
		const item = this.titleOf(entry.event!);
		this.dropped.clear();
		this.#aim({ kind: 'move', reason: 'keyboard', source: bar, entry });
		this.announce(this.text(SORTABLE_PICKED_UP, { item }));
		const focusBack = () => tick().then(() => this.surface?.focus());
		// The keys can page far from the task. Escape goes back to the view of the pick-up.
		const look = this.surface?.look();
		this.#stopDrag = startKeyboardDrag({
			view: this.rootElement?.ownerDocument.defaultView ?? window,
			onKey: (key, shift) => this.#step(key, shift, isRtl),
			onDrop: () => {
				void this.drop();
				void focusBack();
			},
			onCancel: (back) => {
				this.cancel();
				if (!back) return;
				if (look) void tick().then(() => this.surface?.lookAt(look));
				void focusBack();
			}
		});
	}

	#step(key: string, resize: boolean, isRtl: boolean) {
		const { draft } = this;
		if (!draft) return;
		const { source, entry } = draft;
		const { page } = this.level;
		let next: Entry<GanttTask> | undefined;
		if (key === 'ArrowLeft' || key === 'ArrowRight') {
			const step = (key === 'ArrowRight') === isRtl ? -1 : 1;
			const ms = (entry.allDay ? DAY_MINUTES : this.#snap) * MINUTE_MS * step;
			const kind = resize && !source.milestone ? 'resize' : 'move';
			next = this.#move(kind, source, entry, this.#stepsIn(ms, entry.allDay), 'end');
		} else if (key === 'PageUp' || key === 'PageDown') {
			const step = key === 'PageUp' ? -1 : 1;
			const shift = { months: (page.months ?? 0) * step, days: (page.days ?? 0) * step };
			next = this.#move(
				resize && !source.milestone ? 'resize' : 'move',
				source,
				entry,
				shift,
				'end'
			);
		} else if (this.props.rows && (key === 'ArrowUp' || key === 'ArrowDown')) {
			const row = this.rows[this.rowIndex(entry.resourceId) + (key === 'ArrowUp' ? -1 : 1)];
			if (row) next = { ...entry, resourceId: row.id };
		}
		if (!next) return;
		const kind = isSameLength(source.entry, next) ? 'move' : 'resize';
		this.#aim({ kind, reason: 'keyboard', source, entry: next });
		const time = this.#placeText(next, source.milestone);
		this.announce(this.draft?.valid === false ? this.text(NOT_AVAILABLE, { time }) : time);
		const sides = { ...sidesOf(next, this.timeZone), milestone: source.milestone };
		// Shift changes the end: that side is what the chart follows.
		const side = resize && !source.milestone ? ('end' as const) : undefined;
		const options = { task: source.entry.event!.id, side };
		void tick().then(() => this.surface?.reveal(this.draftRow, sides, options));
	}

	/** The row of the copy that shows where the bar goes. */
	readonly draftRow = $derived.by(() => {
		const { draft } = this;
		if (!draft) return -1;
		return this.props.rows
			? this.rowIndex(draft.entry.resourceId)
			: (this.layout.rowOfTask.get(draft.source.entry.event!.id) ?? -1);
	});

	/** The line that a drop of the draft gives to its bar, in a chart with rows. */
	readonly dropLane = $derived.by(() => {
		const { draft } = this;
		if (!draft || draft.away || !this.props.rows) return undefined;
		const { source, entry } = draft;
		const moved: Bar = { ...source, entry, ...sidesOf(entry, this.timeZone) };
		// The bars of the row after the drop, in the order of the tasks.
		const bars: Bar[] = [];
		for (const { id } of this.#tasks) {
			const bar = id === source.entry.event!.id ? moved : this.layout.bars.get(id);
			if (bar && bar.entry.resourceId === entry.resourceId) bars.push(bar);
		}
		const lanes = packRow(bars, this.#milestoneLength);
		return lanes[bars.indexOf(moved)];
	});

	destroy() {
		this.#end();
	}

	rowAt(y: number) {
		return this.rows.length ? rowAtLine(this.rows, y / this.rowHeight) : -1;
	}

	/** The dates of an instant, for the name of a column. */
	dateOf(instant: number) {
		return formatDay(toWall(instant, this.timeZone).day);
	}
}

function isSameLength(a: Entry<unknown>, b: Entry<unknown>) {
	return a.allDay
		? a.endDay - a.startDay === b.endDay - b.startDay
		: a.to - a.from === b.to - b.from;
}
