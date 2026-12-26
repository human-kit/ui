<script lang="ts" generics="R extends SchedulerResource = SchedulerResource">
	import { onMount } from 'svelte';
	import type { Entry } from '../../internal/timeline/entries.js';
	import { isRtl } from '../../internal/rtl.js';
	import type { ColumnSlot } from '../../internal/timeline/lanes.js';
	import { holdTouch, type DragPoint } from '../../internal/timeline/pointer-drag.js';
	import {
		DAY_MINUTES,
		clockChangeOf,
		formatDay,
		parseClock,
		toWall
	} from '../../internal/timeline/zoned-time.js';
	import { useSchedulerContext } from '../root/context.js';
	import {
		barsOf,
		blockOf,
		blocksOf,
		isInResource,
		type Aim,
		type Bar,
		type PlacedBlock
	} from '../root/model.js';
	import RenderItem from '../root/render-item.svelte';
	import { scrollScript } from './pre-paint.js';
	import type { Column } from '../root/state.svelte.js';
	import { ALL_DAY, CREATE_INSTRUCTIONS, EMPTY_TIME } from '../root/strings.js';
	import type {
		SchedulerColumn,
		SchedulerEvent,
		SchedulerResource,
		SchedulerTimeGridProps
	} from '../types.js';

	/**
	 * Scheduler.TimeGrid — the day view and the week view: a column of hours for each day, and a row
	 * at the top for the events that take full days. It draws nothing in the other views.
	 */
	let {
		columnHeader,
		resourceHeader,
		timeLabel,
		allDayLabel,
		hideAllDay = false,
		scrollTime = '08:00',
		nowLabel = false,
		class: className = '',
		element = $bindable(),
		style = '',
		...restProps
	}: SchedulerTimeGridProps<R> = $props();

	const scheduler = useSchedulerContext('Scheduler.TimeGrid');
	const { classes } = scheduler;
	const options = scheduler.props;
	const id = $props.id();

	const shown = $derived(options.view === 'day' || options.view === 'week');
	const columns = $derived(scheduler.columns);
	const dayStart = $derived(scheduler.dayStart);
	const length = $derived(scheduler.dayEnd - dayStart);
	const hasResources = $derived(!!options.resources?.length);

	let gridRef: HTMLDivElement | null = $state(null);
	let headerRef: HTMLDivElement | null = $state(null);
	let bodyRef: HTMLDivElement | null = $state(null);
	let headerHeight = $state(0);
	// The script of the server's HTML sets the scroll before the first paint. It goes at the mount.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	const percent = (minutes: number) => `${((minutes - dayStart) / length) * 100}%`;
	const box = (start: number, end: number, gap?: string) => {
		const size = `${((end - start) / length) * 100}%`;
		return `position:absolute;top:${percent(start)};height:${gap ? `calc(${size} - ${gap})` : size};`;
	};

	// The end line is necessary: without it, an absolute box goes to the end of the grid.
	const columnPlace = (column: number) => `grid-column:${column + 2} / ${column + 3};`;

	// What scrolls into view stops under the header. A scroll padding of the grid would do the same
	// for the all-day row too, which is in the header: its focus, and a mouse that drags over it in
	// WebKit, would scroll the hours.
	const BELOW_HEADER = 'scroll-margin-top:var(--scheduler-header-height,0px);';

	const AXIS = 'var(--scheduler-axis-width,4rem)';
	const COLUMN = 'var(--scheduler-column-width,0rem)';
	// The header and the body are two grids with the same tracks.
	const tracks = $derived(
		`display:grid;grid-template-columns:${AXIS} repeat(${columns.length},minmax(${COLUMN},1fr));` +
			`min-width:calc(${AXIS} + ${columns.length} * ${COLUMN});`
	);

	const slots = $derived(
		Array.from(
			{ length: Math.ceil(length / options.slotMinutes) },
			(_, index) => dayStart + index * options.slotMinutes
		)
	);
	const hours = $derived(
		Array.from({ length: 24 }, (_, hour) => hour * 60).filter(
			(minutes) => minutes >= dayStart && minutes < scheduler.dayEnd
		)
	);

	$effect(() => {
		element = gridRef;
	});

	$effect(() => {
		scheduler.hasAllDayRow = !hideAllDay;
	});

	// A read-only scheduler has nothing to drag.
	$effect(() => {
		if (gridRef && !options.readonly) return holdTouch(gridRef);
	});

	// --- All-day row --------------------------------------------------------------------------

	type PlacedBar = Bar<SchedulerEvent> & { offset: number };

	function barsFor(entries: Entry<SchedulerEvent>[]): PlacedBar[] {
		return scheduler.resources.flatMap((resource, group) =>
			barsOf(
				entries.filter((entry) => entry.bar && isInResource(entry, resource?.id)),
				scheduler.days
			).map((bar) => ({ ...bar, offset: group * scheduler.days.length }))
		);
	}

	const bars = $derived(shown && !hideAllDay ? barsFor(scheduler.entries) : []);
	const lanes = $derived(bars.reduce((most, bar) => Math.max(most, bar.lane + 1), 0));
	const draft = $derived(scheduler.draft);
	const draftBars = $derived.by(() => {
		if (!shown || !draft?.entry.bar) return [];
		// The bar of a drag stays in its lane, thus the row does not grow under the pointer.
		const lane = bars.find((bar) => bar.entry.event === draft.source?.event)?.lane ?? 0;
		return barsFor([draft.entry]).map((bar) => ({ ...bar, lane }));
	});
	const HEIGHT = 'var(--scheduler-event-height,1.5rem)';
	// The last row is empty: there is always a place to drop or to press.
	const rows = $derived(`repeat(${Math.max(1, lanes)},minmax(${HEIGHT},auto)) 0.5rem`);

	const barStyle = ({ start, end, offset, lane }: PlacedBar) =>
		`position:relative;grid-column:${start + offset + 2} / ${end + offset + 2};grid-row:${lane + 1};`;

	function barItem(bar: PlacedBar, preview = false) {
		return scheduler.itemOf(bar.entry, bar.start + bar.offset, barStyle(bar), undefined, {
			continuesBefore: bar.continuesBefore,
			continuesAfter: bar.continuesAfter,
			preview
		});
	}

	// --- Columns ------------------------------------------------------------------------------

	function blocksIn(column: Column) {
		return blocksOf(
			scheduler.entries.filter((entry) => isInResource(entry, column.resource?.id)),
			column.day,
			dayStart,
			scheduler.dayEnd
		);
	}

	// A class of the event can set the last two. The first three are the data for it: a style of the
	// element has more weight than a class.
	const across = ({ column, columns, span }: ColumnSlot, inset: string, width: string) =>
		`--scheduler-event-column:${column};--scheduler-event-columns:${columns};` +
		`--scheduler-event-span:${span};inset-inline:var(--scheduler-event-inset,${inset}) 0;` +
		`width:var(--scheduler-event-width,${width});`;
	/** The place of a drag and of a selection: all of the column. */
	const FULL: ColumnSlot = { column: 0, columns: 1, span: 1 };

	function blockItem(block: PlacedBlock<SchedulerEvent>, column: Column, preview = false) {
		const place =
			// A gap at the bottom: events that touch do not melt into one block.
			box(block.start, block.end, 'var(--scheduler-event-gap,1px)') +
			BELOW_HEADER +
			// The event is a container: its content can change with its size.
			'container:scheduler-event/size;' +
			across(
				block,
				`${(block.column / block.columns) * 100}%`,
				`calc(${(block.span / block.columns) * 100}% - var(--scheduler-event-gap,1px))`
			);
		return scheduler.itemOf(block.entry, column.index, place, column.day, {
			continuesBefore: block.continuesBefore,
			continuesAfter: block.continuesAfter,
			preview
		});
	}

	/** The part of the drag in a column. */
	function draftIn(column: Column) {
		const entry = draft?.entry;
		if (!entry || entry.bar || !isInResource(entry, column.resource?.id)) return null;
		return blockOf(entry, column.day, dayStart, scheduler.dayEnd);
	}

	function rangesIn(column: Column) {
		return scheduler.ranges.flatMap((range) => {
			if (!isInResource(range, column.resource?.id)) return [];
			const block = blockOf(range, column.day, dayStart, scheduler.dayEnd);
			return block ? [{ ...block, range: range.event! }] : [];
		});
	}

	const nowMinutes = $derived(
		scheduler.now === undefined || !scheduler.timeZone
			? -1
			: toWall(scheduler.now, scheduler.timeZone).minutes
	);

	const nowShown = $derived(nowMinutes >= dayStart && nowMinutes < scheduler.dayEnd);

	// --- Scroll -------------------------------------------------------------------------------

	const axisWidth = () =>
		bodyRef?.querySelector<HTMLElement>('[data-scheduler-axis]')?.offsetWidth ?? 0;

	/** Scrolls the least that shows an event or a slot, clear of the header and of the hours. */
	function reveal(element: Element) {
		if (!gridRef?.contains(element)) return;
		element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		const [grid, place] = [gridRef.getBoundingClientRect(), element.getBoundingClientRect()];
		const axis = axisWidth();
		const rtl = isRtl(gridRef);
		const under = rtl ? place.right - (grid.right - axis) : grid.left + axis - place.left;
		if (under > 0 && place.width <= grid.width - axis) gridRef.scrollLeft += rtl ? under : -under;
	}

	// --- Pointer ------------------------------------------------------------------------------

	/** The empty slot under the pointer. A click there creates an event. */
	let hovered: { column: number; day: number; start: number } | null = $state.raw(null);

	// One listener for the grid, and no search: the target of the event gives the column.
	function handleHover({ target, clientY, pointerType }: PointerEvent) {
		const element = target as Element;
		const column =
			scheduler.canCreate && !draft && pointerType !== 'touch'
				? element.closest<HTMLElement>('[data-scheduler-column]')
				: null;
		if (!column || element.closest('[data-scheduler-event],[data-blocked]')) {
			hovered = null;
			return;
		}
		const { top, height } = column.getBoundingClientRect();
		const index = Number(column.dataset.schedulerColumn);
		const slot = Math.floor((((clientY - top) / height) * length) / options.slotMinutes);
		const start = dayStart + Math.max(0, Math.min(slot, slots.length - 1)) * options.slotMinutes;
		if (hovered?.column === index && hovered.start === start) return;
		hovered = { column: index, day: columns[index].day, start };
	}

	/** The column at the pointer, or the one that is nearest to it. */
	function columnAt(point: DragPoint) {
		let column: HTMLElement | undefined;
		let best = Infinity;
		for (const node of bodyRef?.querySelectorAll<HTMLElement>('[data-scheduler-column]') ?? []) {
			const { left, right } = node.getBoundingClientRect();
			const distance = Math.max(left - point.x, point.x - right, 0);
			if (distance < best) [column, best] = [node, distance];
		}
		return column;
	}

	function locate(point: DragPoint): Aim | null {
		if (!bodyRef || !headerRef) return null;
		const body = bodyRef.getBoundingClientRect();
		const column = columns[Number(columnAt(point)?.dataset.schedulerColumn ?? 0)];
		if (!column) return null;
		const { bottom } = headerRef.getBoundingClientRect();
		return {
			mode: !hideAllDay && point.y < bottom ? 'allday' : 'time',
			day: column.day,
			minutes: Math.max(
				dayStart,
				Math.min(dayStart + ((point.y - body.top) / body.height) * length, scheduler.dayEnd)
			),
			resourceId: column.resource?.id
		};
	}

	$effect(() => {
		if (!shown) return;
		const surface = {
			locate,
			columnAt,
			reveal,
			scroller: () => gridRef,
			insets: () => {
				const axis = axisWidth();
				const rtl = isRtl(gridRef);
				return { top: headerHeight, left: rtl ? 0 : axis, right: rtl ? axis : 0 };
			}
		};
		scheduler.surface = surface;
		return () => {
			if (scheduler.surface === surface) scheduler.surface = null;
		};
	});

	// The first hour on the screen, once for each view. The box gets its height from your CSS, which
	// can come after the component, and the content can grow later (events, fonts, a density): look at
	// each size until the grid can scroll to the time, or until the user scrolls.
	$effect(() => {
		void scheduler.props.view;
		if (!gridRef || !bodyRef) return;
		const [grid, body] = [gridRef, bodyRef];
		const stop = new AbortController();
		const observer = new ResizeObserver(() => {
			const top = ((parseClock(scrollTime) - dayStart) / length) * body.offsetHeight;
			grid.scrollTop = top;
			if (grid.scrollHeight - grid.clientHeight >= top - 1) done();
		});
		const done = () => {
			observer.disconnect();
			stop.abort();
		};
		// The user scrolls: the time of your page is not for them anymore.
		for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
			grid.addEventListener(type, done, { signal: stop.signal, passive: true });
		}
		observer.observe(grid);
		observer.observe(body);
		for (const child of grid.children) observer.observe(child);
		return done;
	});

	// A grid that scrolls sideways (the columns are wider than its box) shows the date of the root at
	// its start, when the view or the date changes, and when the grid is on the screen for the first
	// time. The width comes from your CSS, thus look at each size until the grid can scroll to the
	// column, or until the user scrolls.
	$effect(() => {
		void scheduler.props.view;
		const date = formatDay(scheduler.day);
		void columns;
		if (!gridRef || !bodyRef) return;
		const [grid, body] = [gridRef, bodyRef];
		const stop = new AbortController();
		const observer = new ResizeObserver(() => {
			if (grid.scrollWidth <= grid.clientWidth) return;
			const column = body.querySelector<HTMLElement>(
				`[data-scheduler-column][data-date="${date}"]`
			);
			if (!column) return done();
			const axis = axisWidth();
			const [box, place] = [grid.getBoundingClientRect(), column.getBoundingClientRect()];
			grid.scrollLeft += isRtl(grid)
				? place.right - (box.right - axis)
				: place.left - (box.left + axis);
			// The keyboard can be on a day that is not at the start now: its event stays in sight.
			const kept =
				grid.querySelector('[data-scheduler-event][data-preview]') ??
				grid.querySelector(':focus-visible');
			if (kept) reveal(kept);
			done();
		});
		const done = () => {
			observer.disconnect();
			stop.abort();
		};
		for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
			grid.addEventListener(type, done, { signal: stop.signal, passive: true });
		}
		observer.observe(grid);
		observer.observe(body);
		return done;
	});

	// --- Keyboard: the empty time ---------------------------------------------------------------

	let cursor = $state.raw({ column: 0, start: -1, end: -1 });
	let cursorFocused = $state(false);

	const cursorAims = $derived.by(() => {
		const column = columns[Math.min(cursor.column, columns.length - 1)];
		const slot = options.slotMinutes;
		const first =
			dayStart + Math.ceil(Math.max(0, parseClock(scrollTime) - dayStart) / slot) * slot;
		const start = cursor.start < 0 ? Math.min(first, scheduler.dayEnd - slot) : cursor.start;
		const end = cursor.end < 0 ? start : cursor.end;
		const aim: Aim = {
			mode: 'time',
			day: column?.day ?? scheduler.day,
			minutes: start,
			resourceId: column?.resource?.id
		};
		return { column: column?.index ?? 0, start, end, from: aim, to: { ...aim, minutes: end } };
	});

	const cursorEntry = $derived(
		shown && scheduler.canCreate && scheduler.timeZone
			? scheduler.select(cursorAims.from, cursorAims.to)
			: null
	);
	const cursorLabel = $derived(
		cursorEntry ? scheduler.text(EMPTY_TIME, { time: scheduler.placeText(cursorEntry) }) : ''
	);

	function handleCursorKey(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const { key } = event;
		const slot = options.slotMinutes;
		const last = dayStart + (Math.ceil(length / slot) - 1) * slot;
		let { column, start, end } = cursorAims;
		const rtl = isRtl(gridRef);
		if (key === 'ArrowDown' || key === 'ArrowUp') {
			const next = Math.max(
				dayStart,
				Math.min((event.shiftKey ? end : start) + (key === 'ArrowDown' ? slot : -slot), last)
			);
			end = next;
			if (!event.shiftKey) start = next;
		} else if (key === 'ArrowLeft' || key === 'ArrowRight') {
			const next = column + ((key === 'ArrowRight') === rtl ? -1 : 1);
			if (next < 0 || next >= columns.length) {
				// The next page starts at the column that comes next.
				scheduler.go(next < 0 ? -1 : 1);
				column = next < 0 ? columns.length - 1 : 0;
			} else column = next;
		} else if (key === 'Home') start = end = dayStart;
		else if (key === 'End') start = end = last;
		else if (key === 'PageDown' || key === 'PageUp') scheduler.go(key === 'PageDown' ? 1 : -1);
		else return;
		event.preventDefault();
		cursor = { column, start, end };
		scheduler.announce(cursorLabel);
	}

	$effect(() => {
		if (!cursorFocused) return;
		void cursor;
		const button = gridRef?.querySelector('[data-scheduler-cursor]');
		if (button) reveal(button);
	});

	// Nothing in the grid takes the focus: the keyboard needs the box itself to scroll the hours.
	const isEmpty = $derived(!scheduler.entries.length && !scheduler.canCreate);
</script>

{#if shown}
	<div
		{...restProps}
		bind:this={gridRef}
		role="group"
		tabindex={isEmpty ? 0 : undefined}
		aria-label={restProps['aria-label'] ??
			scheduler.formatDays(scheduler.firstDay, scheduler.lastDay, {
				month: 'long',
				day: 'numeric',
				year: 'numeric'
			})}
		class={className}
		style="overflow:auto;position:relative;touch-action:manipulation;{headerHeight
			? `--scheduler-header-height:${headerHeight}px;`
			: ''}{style}"
		data-scheduler-time-grid="true"
		data-view={options.view}
		onscroll={(event) => {
			restProps.onscroll?.(event);
			hovered = null;
		}}
	>
		<div
			bind:this={headerRef}
			bind:offsetHeight={headerHeight}
			class={classes.header}
			style="position:sticky;top:0;z-index:3;{tracks}"
			data-scheduler-header="true"
		>
			<!-- The corner above the hours: the names of the columns go under it when the grid scrolls. -->
			<div
				class={classes.axis}
				style="grid-row:1 / {hasResources
					? 3
					: 2};grid-column:1;position:sticky;inset-inline-start:0;z-index:2;"
				aria-hidden="true"
				data-scheduler-corner="true"
			></div>
			{#if hasResources}
				{#each scheduler.resources as resource, group (resource!.id)}
					<div
						class={classes.resourceHeader}
						style="grid-row:1;grid-column:{group * scheduler.days.length + 2} / span {scheduler.days
							.length};"
						data-scheduler-resource-header={resource!.id}
					>
						{#if resourceHeader}
							{@render resourceHeader(resource as R)}
						{:else}
							{resource!.title ?? resource!.id}
						{/if}
					</div>
				{/each}
			{/if}
			{#each columns as column (column.key)}
				<div
					class={classes.columnHeader}
					style="grid-row:{hasResources ? 2 : 1};grid-column:{column.index + 2};"
					data-scheduler-column-header={column.date}
					data-today={column.today ? 'true' : undefined}
					data-weekend={column.weekend ? 'true' : undefined}
				>
					{#if columnHeader}
						{@render columnHeader(column as SchedulerColumn<R>)}
					{:else}
						{column.label}
					{/if}
				</div>
			{/each}
			{#if !hideAllDay}
				<div
					class={classes.allDayRow}
					style="grid-row:3;grid-column:1 / -1;{tracks}grid-template-rows:{rows};"
					data-scheduler-all-day-row="true"
				>
					<div
						class={classes.allDayLabel}
						style="grid-row:1;grid-column:1;position:sticky;inset-inline-start:0;z-index:2;"
						data-scheduler-all-day-label="true"
					>
						{#if allDayLabel}{@render allDayLabel()}{:else}{scheduler.text(ALL_DAY)}{/if}
					</div>
					{#each columns as column (column.key)}
						<!-- One row more than the events: there is always a place to drop. -->
						<div
							class={classes.allDayCell}
							style="grid-row:1 / -1;grid-column:{column.index + 2};"
							data-scheduler-all-day={column.date}
							data-today={column.today ? 'true' : undefined}
							data-weekend={column.weekend ? 'true' : undefined}
						></div>
					{/each}
					{#each bars as bar (`${typeof bar.entry.event!.id}:${bar.entry.event!.id}|${bar.offset}`)}
						<RenderItem item={barItem(bar)} />
					{/each}
					{#each draftBars as bar (bar.offset)}
						{#if draft?.source}
							<RenderItem item={barItem(bar, true)} />
						{:else}
							<div
								class={classes.selection}
								style="{barStyle(bar)}pointer-events:none;"
								data-scheduler-selection="true"
								data-invalid={draft?.valid === false ? 'true' : undefined}
							></div>
						{/if}
					{/each}
				</div>
			{/if}
		</div>

		<div
			bind:this={bodyRef}
			role="presentation"
			style="position:relative;height:calc({slots.length} * var(--scheduler-slot-height,1.5rem));{tracks}"
			data-scheduler-body="true"
			onpointermove={handleHover}
			onpointerleave={() => (hovered = null)}
		>
			{#each slots as minutes (minutes)}
				<div
					class={classes.slot}
					style="{box(
						minutes,
						Math.min(minutes + options.slotMinutes, scheduler.dayEnd)
					)}inset-inline:0;pointer-events:none;"
					data-scheduler-slot="true"
					data-hour={minutes % 60 === 0 ? 'true' : undefined}
				></div>
			{/each}
			<div
				class={classes.axis}
				style="position:sticky;inset-inline-start:0;z-index:2;grid-row:1;grid-column:1;pointer-events:none;"
				aria-hidden="true"
				data-scheduler-axis="true"
			>
				{#each hours as minutes (minutes)}
					<div
						class={classes.timeLabel}
						style="position:absolute;inset-inline:0;top:{percent(minutes)};"
						data-scheduler-time-label="true"
					>
						{#if timeLabel}
							{@render timeLabel(scheduler.formatMinutes(minutes))}
						{:else}
							{scheduler.formatMinutes(minutes)}
						{/if}
					</div>
				{/each}
				{#if nowLabel && nowShown && columns.some(({ today }) => today)}
					{@const time = scheduler.formatMinutes(nowMinutes)}
					<div
						class={classes.nowLabel}
						style="position:absolute;inset-inline:0;top:{percent(nowMinutes)};"
						data-scheduler-now-label="true"
					>
						{#if nowLabel === true}{time}{:else}{@render nowLabel(time)}{/if}
					</div>
				{/if}
			</div>
			{#each columns as column (column.key)}
				{@const change = scheduler.timeZone ? clockChangeOf(column.day, scheduler.timeZone) : null}
				{@const part = draftIn(column)}
				<div
					role="group"
					aria-label={column.resource
						? `${scheduler.fullDay(column.day)}, ${column.resource.title ?? column.resource.id}`
						: scheduler.fullDay(column.day)}
					class={classes.column}
					style="position:relative;isolation:isolate;grid-row:1;grid-column:{column.index + 2};"
					data-scheduler-column={column.index}
					data-date={column.date}
					data-today={column.today ? 'true' : undefined}
					data-weekend={column.weekend ? 'true' : undefined}
				>
					{#if change && change.end > dayStart && change.start < scheduler.dayEnd}
						<div
							class={classes.clockChange}
							style="{box(
								Math.max(change.start, dayStart),
								Math.min(change.end, scheduler.dayEnd, DAY_MINUTES)
							)}inset-inline:0;pointer-events:none;"
							data-scheduler-clock-change={change.kind}
						></div>
					{/if}
					{#each rangesIn(column) as block, index (index)}
						<div
							class={classes.range}
							style="{box(block.start, block.end)}inset-inline:0;"
							title={block.range.label}
							data-scheduler-range="true"
							data-blocked={block.range.blocked === false ? undefined : 'true'}
						></div>
					{/each}
					{#each blocksIn(column) as block (`${typeof block.entry.event!.id}:${block.entry.event!.id}`)}
						<RenderItem item={blockItem(block, column)} />
					{/each}
					{#if part}
						{#if draft?.source}
							<RenderItem item={blockItem({ ...part, ...FULL }, column, true)} />
						{:else}
							<div
								class={classes.selection}
								style="{box(part.start, part.end)}{across(FULL, '0', 'auto')}pointer-events:none;"
								data-scheduler-selection="true"
								data-invalid={draft?.valid === false ? 'true' : undefined}
							>
								{scheduler.timeText(part.entry, column.day)}
							</div>
						{/if}
					{/if}
					{#if column.today && nowShown}
						<div
							class={classes.now}
							style="position:absolute;inset-inline:0;top:{percent(
								nowMinutes
							)};pointer-events:none;"
							aria-hidden="true"
							data-scheduler-now="true"
						></div>
					{/if}
				</div>
			{/each}
			{#if hovered && !draft && columns[hovered.column]?.day === hovered.day}
				<div
					class={classes.hover}
					style="{box(
						hovered.start,
						Math.min(hovered.start + options.slotMinutes, scheduler.dayEnd)
					)}grid-row:1;{columnPlace(hovered.column)}inset-inline:0;pointer-events:none;"
					aria-hidden="true"
					data-scheduler-hover="true"
				></div>
			{/if}
			{#if cursorEntry}
				<!-- The empty time for the keyboard. It shows only with the focus, and it has the class of a selection only then. -->
				<button
					type="button"
					class={cursorFocused ? classes.selection : undefined}
					style="{box(
						Math.min(cursorAims.start, cursorAims.end),
						Math.min(
							Math.max(cursorAims.start, cursorAims.end) + options.slotMinutes,
							scheduler.dayEnd
						)
					)}grid-row:1;{columnPlace(cursorAims.column)}{across(
						FULL,
						'0',
						'100%'
					)}{BELOW_HEADER}pointer-events:none;{cursorFocused ? '' : 'opacity:0;'}"
					aria-label={cursorLabel}
					aria-describedby="{id}-create"
					data-scheduler-cursor="true"
					data-focused={cursorFocused ? 'true' : undefined}
					onfocus={() => (cursorFocused = true)}
					onblur={() => (cursorFocused = false)}
					onkeydown={handleCursorKey}
					onclick={() => scheduler.create(cursorAims.from, 'keyboard', cursorAims.to)}
				></button>
			{/if}
		</div>
		{#if scheduler.canCreate}
			<div id="{id}-create" hidden>{scheduler.text(CREATE_INSTRUCTIONS)}</div>
		{/if}
	</div>
	{#if !mounted}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html scrollScript(parseClock(scrollTime), dayStart, length, formatDay(scheduler.day))}
	{/if}
{/if}
