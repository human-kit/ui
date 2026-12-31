<script
	lang="ts"
	generics="T extends SchedulerEvent = SchedulerEvent, R extends SchedulerResource = SchedulerResource"
>
	import { tick, untrack } from 'svelte';
	import { isDismissKey } from '../../internal/composition.js';
	import { getSystemLocale } from '../../internal/intl-cache.js';
	import { isRtl } from '../../internal/rtl.js';
	import { followClock } from '../../internal/timeline/clock.js';
	import { formatDay, parseDay } from '../../internal/timeline/zoned-time.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { trackPress } from '../../primitives/press.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import type { SchedulerEvent, SchedulerResource, SchedulerRootProps } from '../types.js';
	import { setSchedulerContext } from './context.js';
	import { moveFocus, syncTabStop } from './focus.js';
	import { SchedulerState } from './state.svelte.js';
	import { INSTRUCTIONS } from './strings.js';

	/**
	 * Scheduler.Root — the dates, the events and the changes of an event calendar.
	 *
	 * The views only draw. The root listens for the pointer and for the keys of all of the events,
	 * thus an event costs one element and no listener.
	 */
	const generatedId = $props.id();

	let {
		events = $bindable([]),
		controlledEvents = false,
		timeZone,
		date = $bindable(),
		onDateChange,
		view = $bindable('week'),
		onViewChange,
		onRangeChange,
		days = 7,
		agendaDays = 30,
		firstDayOfWeek,
		hiddenWeekdays,
		dayStart = '00:00',
		dayEnd = '24:00',
		slotMinutes = 30,
		snapMinutes,
		resources,
		ranges,
		canChange,
		onEventChange,
		onCreate,
		onEventPress,
		onMorePress,
		readonly = false,
		classes,
		event: eventSnippet,
		children,
		class: className = '',
		element = $bindable(),
		...restProps
	}: SchedulerRootProps<T, R> = $props();

	const localeStore = getLocaleContext()?.locale;
	const locale = $derived($localeStore ?? getSystemLocale());

	// A spread that changes must not undo a write of the component: the events of a drag, the date or
	// the view that the user chose.
	const keptEvents = keptProp(
		() => [restProps.valueOf(), restProps],
		'events',
		() => events,
		(next) => (events = next)
	);
	const keptDate = keptProp(
		() => [restProps.valueOf(), restProps],
		'date',
		() => date,
		(next) => (date = next)
	);
	const keptView = keptProp(
		() => [restProps.valueOf(), restProps],
		'view',
		() => view,
		(next) => (view = next)
	);

	// The state does not know the fields that your events add.
	type Props = ConstructorParameters<typeof SchedulerState>[0];
	const settings = {
		get events() {
			return keptEvents.value;
		},
		get controlledEvents() {
			return controlledEvents;
		},
		get timeZone() {
			return timeZone;
		},
		get date() {
			return keptDate.value;
		},
		get view() {
			return keptView.value;
		},
		get days() {
			return Math.max(1, days);
		},
		get agendaDays() {
			return agendaDays;
		},
		get firstDayOfWeek() {
			return firstDayOfWeek;
		},
		get hiddenWeekdays() {
			return hiddenWeekdays;
		},
		get dayStart() {
			return dayStart;
		},
		get dayEnd() {
			return dayEnd;
		},
		get slotMinutes() {
			return slotMinutes;
		},
		get snapMinutes() {
			return snapMinutes;
		},
		get resources() {
			return resources;
		},
		get ranges() {
			return ranges;
		},
		get canChange() {
			return canChange;
		},
		get onEventChange() {
			return onEventChange;
		},
		get onCreate() {
			return onCreate;
		},
		get readonly() {
			return readonly;
		},
		get classes() {
			return classes;
		},
		get event() {
			return eventSnippet;
		},
		get locale() {
			return locale;
		}
	} as unknown as Props;

	const scheduler = setSchedulerContext(
		new SchedulerState(settings, {
			setEvents: (next) => (keptEvents.value = next as T[]),
			setDate: (next) => {
				keptDate.value = next;
				onDateChange?.(next);
			},
			setView: (next) => {
				keptView.value = next;
				onViewChange?.(next);
			}
		})
	);

	let rootRef: HTMLDivElement | null = $state(null);
	// The press of an event ends with the root: no listener stays on the window.
	const leaving = new AbortController();
	const instructionsId = `scheduler-${generatedId}-instructions`;
	scheduler.instructionsId = instructionsId;

	$effect(() => {
		element = rootRef;
		scheduler.rootElement = rootRef;
	});

	// A drag that is no longer allowed ends at once, and drops nothing.
	$effect(() => {
		if (!scheduler.draftAllowed) untrack(() => scheduler.cancel());
	});

	// The clock. The line of the current time moves with it, one time each minute.
	$effect(() => {
		const stop = followClock((now) => (scheduler.now = now));
		return () => {
			stop();
			leaving.abort();
			untrack(() => scheduler.destroy());
		};
	});

	const visibleRange = $derived(
		`${keptView.value}|${formatDay(scheduler.firstDay)}|${formatDay(scheduler.lastDay)}`
	);
	$effect(() => {
		const [, start, end] = visibleRange.split('|');
		untrack(() => onRangeChange?.({ start, end, view: keptView.value }));
	});

	// One tab stop for all of the events, as the views draw them.
	$effect(() => {
		void [scheduler.entries, scheduler.days, keptView.value];
		if (rootRef) syncTabStop(rootRef);
	});

	const EVENT = '[data-scheduler-event]:not([data-preview])';
	const EMPTY = '[data-scheduler-column],[data-scheduler-all-day],[data-scheduler-day]';
	const CONTROL = 'a,button,input,select,textarea,[contenteditable]';

	function closest(event: Event, selector: string): HTMLElement | null {
		return (event.target as Element).closest<HTMLElement>(selector);
	}

	// The handles of an event stay active until the user presses somewhere else.
	$effect(() => {
		const id = scheduler.handlesId;
		const view = rootRef?.ownerDocument.defaultView;
		if (id === null || !view) return;
		const stop = new AbortController();
		const { signal } = stop;
		view.addEventListener(
			'pointerdown',
			(event) => {
				const inside = (event.target as Element).closest?.(EVENT);
				if (!inside || scheduler.entryOf(inside)?.event?.id !== id) scheduler.hideHandles();
			},
			{ capture: true, signal }
		);
		view.addEventListener('keydown', (event) => isDismissKey(event) && scheduler.hideHandles(), {
			capture: true,
			signal
		});
		return () => stop.abort();
	});

	function handlePointerDown(event: PointerEvent) {
		trackInteractionModality(event, rootRef);
		scheduler.pointer = event.pointerType;
		const target = closest(event, EVENT);
		const id = target?.getAttribute('data-event-id') ?? null;
		scheduler.finger = scheduler.edges.fingerPress(event, id);
		if (event.button !== 0 || event.defaultPrevented || closest(event, CONTROL)) return;
		if (target) {
			showPress(event, target);
			const entry = scheduler.entryOf(target);
			if (!entry || !scheduler.canEdit(entry)) return;
			let edge = (
				closest(event, '[data-scheduler-resize]') ??
				scheduler.edges.under(event, id, '[data-scheduler-resize]')
			)?.dataset.schedulerResize;
			// Before a tap or a hold selects the event, a finger on an edge is a finger on the body.
			if (edge && scheduler.finger && scheduler.handlesId !== entry.event?.id) {
				edge = undefined;
			}
			scheduler.pressEntry(event, target, entry, edge as 'start' | 'end' | undefined);
			return;
		}
		const empty = scheduler.canCreate ? closest(event, EMPTY) : null;
		if (empty) scheduler.pressEmpty(event, empty);
	}

	// A mouse and a pen get the edges of the event that they are over, and no more than that one.
	function handlePointerOver(event: PointerEvent) {
		// A pen comes over the edge of an event before it presses, and it needs the edge to stop a scroll.
		if (scheduler.pointer !== event.pointerType) scheduler.pointer = event.pointerType;
		scheduler.edges.over(
			event,
			closest(event, EVENT)?.getAttribute('data-event-id') ?? null,
			!!scheduler.draft
		);
	}

	function handlePointerOut(event: PointerEvent) {
		const from = closest(event, EVENT);
		if (from && !from.contains(event.relatedTarget as Node | null))
			scheduler.edges.out(!!scheduler.draft);
	}

	$effect(() => {
		if (!scheduler.draft) scheduler.edges.settle();
	});

	// A finger has no hover: the event shows `data-pressed` from the touch down to the lift, and it
	// goes at once when the browser takes the touch for a scroll.
	function showPress(event: PointerEvent, target: HTMLElement) {
		if (target.dataset.disabled) return;
		target.setAttribute('data-pressed', 'true');
		trackPress(event, () => target.removeAttribute('data-pressed'), undefined, leaving.signal);
	}

	function press(target: HTMLElement, nativeEvent: Event, reason: 'pointer' | 'keyboard') {
		const entry = scheduler.entryOf(target);
		const event = entry?.event;
		// A tap selects the event: a finger can then pull its handles.
		if (reason === 'pointer' && scheduler.finger && event && scheduler.canEdit(entry)) {
			scheduler.showHandles(event.id);
		}
		if (event) onEventPress?.(event as unknown as T, { element: target, reason, nativeEvent });
	}

	/** Opens the day view from a control of the month, which goes away with it. */
	async function openDay(day: number, control: HTMLElement) {
		const focused = control === control.ownerDocument.activeElement;
		scheduler.goTo(day, 'day');
		await tick();
		if (!focused || control.isConnected) return;
		// The new grid scrolls to its first hour in this frame: the focus comes after that.
		requestAnimationFrame(() => requestAnimationFrame(focusPage));
	}

	function pressMore(target: HTMLElement) {
		const day = parseDay(target.dataset.schedulerMore!)!;
		if (!onMorePress) return void openDay(day, target);
		const covering = scheduler.entries.filter(
			(entry) => entry.startDay <= day && entry.endDay >= day
		);
		onMorePress(
			formatDay(day),
			covering.map((entry) => entry.event as unknown as T),
			target
		);
	}

	function handleClick(event: MouseEvent) {
		if (event.defaultPrevented) return;
		const more = closest(event, '[data-scheduler-more]');
		if (more) return pressMore(more);
		if (closest(event, CONTROL)) return;
		const target = closest(event, EVENT);
		if (target) return press(target, event, 'pointer');
		const label = closest(event, '[data-scheduler-day-label]');
		if (label) return void openDay(parseDay(label.dataset.schedulerDayLabel!)!, label);
		if (!scheduler.canCreate || !closest(event, EMPTY)) return;
		const aim = scheduler.surface?.locate({ x: event.clientX, y: event.clientY });
		if (aim) scheduler.create(aim, 'pointer');
	}

	// The root takes the focus of a page that has nothing to take it, and only for that time.
	let holdsFocus = false;

	/** Gives the focus to what a new page has. */
	function focusPage() {
		if (!rootRef) return;
		const stop =
			syncTabStop(rootRef, scheduler.day) ??
			rootRef.querySelector<HTMLElement>('[data-scheduler-cursor]');
		if (stop) return stop.focus();
		holdsFocus = true;
		rootRef.tabIndex = -1;
		rootRef.focus({ preventScroll: true });
	}

	async function turnPage(step: 1 | -1) {
		scheduler.go(step);
		await tick();
		focusPage();
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, rootRef);
		if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
		const { key } = event;
		if (holdsFocus && event.target === rootRef && (key === 'PageDown' || key === 'PageUp')) {
			event.preventDefault();
			void turnPage(key === 'PageDown' ? 1 : -1);
			return;
		}
		const target = closest(event, `${EVENT},[data-scheduler-more],[data-scheduler-day]`);
		// A control in your own content keeps its keys.
		if (!target || target !== event.target) return;

		if (key === 'Enter' || key === ' ') {
			if (target.hasAttribute('data-scheduler-more')) return;
			event.preventDefault();
			const day = target.dataset.schedulerDay;
			if (day) {
				const aim = {
					mode: 'date' as const,
					day: parseDay(day)!,
					minutes: 0,
					resourceId: undefined
				};
				if (scheduler.canCreate) scheduler.create(aim, 'keyboard');
				else void openDay(aim.day, target);
				return;
			}
			const entry = scheduler.entryOf(target);
			if (key === ' ' && entry && keptView.value !== 'agenda' && scheduler.canEdit(entry)) {
				scheduler.pickUp(entry, isRtl(target));
			} else press(target, event, 'keyboard');
			return;
		}

		if (key === 'PageDown' || key === 'PageUp') {
			event.preventDefault();
			void turnPage(key === 'PageDown' ? 1 : -1);
			return;
		}
		if (rootRef && moveFocus(rootRef, target, key, keptView.value)) event.preventDefault();
		else if (keptView.value === 'month' && key.startsWith('Arrow')) {
			// Past the first or the last week: the next day is in a different month.
			const day = target.closest<HTMLElement>('[data-scheduler-day]')?.dataset.schedulerDay;
			if (!day) return;
			event.preventDefault();
			const step = key === 'ArrowUp' ? -7 : key === 'ArrowDown' ? 7 : 1;
			const next = parseDay(day)! + (key === 'ArrowLeft' ? -1 : step);
			scheduler.goTo(isRtl(target) && step === 1 ? parseDay(day)! * 2 - next : next);
			void tick().then(() => rootRef && syncTabStop(rootRef, scheduler.day)?.focus());
		}
	}

	let stopFollow: (() => void) | undefined;

	function handleFocusIn(event: FocusEvent) {
		const target = closest(event, `${EVENT},[data-scheduler-day],[data-scheduler-more]`);
		if (!target || target !== event.target || !rootRef) return;
		syncTabStop(rootRef, target);
		target.setAttribute('data-focused', 'true');
		const show = (visible: boolean) => {
			if (visible) target.setAttribute('data-focus-visible', 'true');
			else target.removeAttribute('data-focus-visible');
		};
		const visible = shouldShowFocusVisible(target);
		show(visible);
		// The browser leaves an event that is partly under the hours where it is.
		if (visible) scheduler.surface?.reveal?.(target);
		stopFollow = followFocusVisible(target, show);
	}

	function handleFocusOut(event: FocusEvent) {
		stopFollow?.();
		const target = event.target as HTMLElement;
		if (holdsFocus && target === rootRef) {
			holdsFocus = false;
			target.removeAttribute('tabindex');
		}
		target.removeAttribute('data-focused');
		target.removeAttribute('data-focus-visible');
	}
</script>

<!-- The root has no role that takes keys: the events in it do. -->
<div
	{...restProps}
	bind:this={rootRef}
	class={className}
	data-scheduler-root="true"
	data-view={keptView.value}
	data-readonly={readonly ? 'true' : undefined}
	data-dragging={scheduler.draft ? scheduler.draft.kind : undefined}
	onpointerdown={(event) => {
		restProps.onpointerdown?.(event);
		handlePointerDown(event);
	}}
	onpointerover={(event) => {
		restProps.onpointerover?.(event);
		handlePointerOver(event);
	}}
	onpointerout={(event) => {
		restProps.onpointerout?.(event);
		handlePointerOut(event);
	}}
	onclick={(event) => {
		restProps.onclick?.(event);
		handleClick(event);
	}}
	onkeydown={(event) => {
		restProps.onkeydown?.(event);
		handleKeyDown(event);
	}}
	onfocusin={(event) => {
		restProps.onfocusin?.(event);
		handleFocusIn(event);
	}}
	onfocusout={(event) => {
		restProps.onfocusout?.(event);
		handleFocusOut(event);
	}}
>
	{@render children?.()}
	{#if !readonly && keptView.value !== 'agenda'}
		<div id={instructionsId} hidden data-scheduler-instructions>{scheduler.text(INSTRUCTIONS)}</div>
	{/if}
</div>
