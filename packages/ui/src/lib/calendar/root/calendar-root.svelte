<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getSystemLocale } from '../../internal/intl-cache.js';
	import {
		createCalendarContext,
		setCalendarContext,
		type CalendarRangeState,
		type CalendarRangeValue,
		type CalendarSelectionMode,
		type CalendarValue,
		type CalendarView
	} from './context.svelte.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import {
		isValidCalendarDateValue,
		type CalendarDateValue,
		type CalendarFirstDayOfWeek,
		type CalendarMonthHeadingStyle
	} from './date-utils.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';

	function isRangeValue(
		valueToCheck: CalendarValue | undefined
	): valueToCheck is CalendarRangeValue {
		if (!valueToCheck || typeof valueToCheck === 'string') return false;
		return true;
	}

	function normalizeRangeValue(
		valueToCheck: CalendarRangeValue | undefined
	): CalendarRangeValue | undefined {
		if (!valueToCheck) return undefined;
		const start =
			valueToCheck.start && isValidCalendarDateValue(valueToCheck.start)
				? valueToCheck.start
				: undefined;
		const end =
			valueToCheck.end && isValidCalendarDateValue(valueToCheck.end) ? valueToCheck.end : undefined;
		if (!start && !end) return undefined;
		return { start, end };
	}

	type CalendarRootProps = {
		selectionMode?: CalendarSelectionMode;
		visibleMonths?: number;
		showOutsideDays?: boolean;
		firstDayOfWeek?: CalendarFirstDayOfWeek;
		monthHeadingStyle?: CalendarMonthHeadingStyle;
		/**
		 * The first date that the user can select (`YYYY-MM-DD`). A date before it is unavailable, and
		 * the triggers and the focus stop at this limit.
		 */
		minValue?: CalendarDateValue;
		/**
		 * The last date that the user can select (`YYYY-MM-DD`). A date after it is unavailable, and the
		 * triggers and the focus stop at this limit.
		 */
		maxValue?: CalendarDateValue;
		isDateUnavailable?: (date: string) => boolean;
		/**
		 * The choice that the calendar shows: `'days'` (the default), `'months'` or `'years'`. Use
		 * `bind:view` to read it or to change it. The view parts (`Calendar.ViewTrigger`,
		 * `Calendar.MonthGrid` and `Calendar.YearGrid`) change it, and the calendar starts in the day
		 * view each time that it mounts.
		 */
		view?: CalendarView;
		/** Called when the user changes the view. */
		onViewChange?: (view: CalendarView) => void;
		disabled?: boolean;
		readonly?: boolean;
		/**
		 * The parts of the calendar. The snippet gets `range` and `isPickingEnd`. `range` is the range
		 * that the calendar shows, with the preview. `isPickingEnd` is true while the range waits for
		 * its last day.
		 */
		children?: Snippet<[CalendarRangeState]>;
		class?: string;
		id?: string;
		element?: HTMLDivElement | null;
		'aria-label'?: string;
	};

	type CalendarRootSingleProps = CalendarRootProps & {
		selectionMode?: 'single';
		value?: CalendarDateValue | null;
		defaultValue?: CalendarDateValue;
		onChange?: (value: CalendarDateValue) => void;
	};

	type CalendarRootRangeProps = CalendarRootProps & {
		selectionMode: 'range';
		value?: CalendarRangeValue | null;
		defaultValue?: CalendarRangeValue;
		onChange?: (value: CalendarRangeValue) => void;
	};

	type CalendarRootTypedProps = CalendarRootSingleProps | CalendarRootRangeProps;

	let {
		selectionMode = 'single',
		visibleMonths = 1,
		showOutsideDays = false,
		firstDayOfWeek,
		monthHeadingStyle = 'composed',
		minValue,
		maxValue,
		isDateUnavailable,
		view = $bindable('days'),
		onViewChange,
		disabled = false,
		readonly = false,
		value: valueProp = $bindable(),
		defaultValue,
		onChange,
		children,
		class: className = '',
		id,
		element = $bindable(),
		'aria-label': ariaLabel,
		...rest
	}: CalendarRootTypedProps = $props();

	const keptValue = keptProp(
		() => [rest.valueOf(), rest],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		sameContent
	);
	const keptView = keptProp(
		() => [rest.valueOf(), rest],
		'view',
		() => view,
		(next) => (view = next)
	);

	let rootRef: HTMLDivElement | null = $state(null);

	$effect(() => {
		element = rootRef;
	});

	function isCalendarRangeValue(valueToCheck: CalendarValue): valueToCheck is CalendarRangeValue {
		if (!valueToCheck || typeof valueToCheck === 'string') return false;
		return true;
	}

	const localeContext = useLocaleContextOptional();
	const localeStore = localeContext?.locale;
	const localeFromContext = $derived.by(() => {
		if (!localeStore) return undefined;
		return $localeStore;
	});
	const resolvedLocale = $derived(localeFromContext ?? getSystemLocale());

	function getSyncOptions() {
		const normalizedDefaultValue =
			selectionMode === 'range'
				? normalizeRangeValue(isRangeValue(defaultValue) ? defaultValue : undefined)
				: typeof defaultValue === 'string' && isValidCalendarDateValue(defaultValue)
					? defaultValue
					: undefined;

		return {
			selectionMode,
			visibleMonths,
			showOutsideDays,
			locale: resolvedLocale,
			firstDayOfWeek,
			monthHeadingStyle,
			minValue:
				typeof minValue === 'string' && isValidCalendarDateValue(minValue) ? minValue : undefined,
			maxValue:
				typeof maxValue === 'string' && isValidCalendarDateValue(maxValue) ? maxValue : undefined,
			isDateUnavailable,
			view: keptView.value,
			onViewChange: (nextView: CalendarView) => {
				onViewChange?.(nextView);
				keptView.value = nextView;
			},
			isDisabled: disabled,
			isReadOnly: readonly,
			value: keptValue.value,
			defaultValue: normalizedDefaultValue,
			onChange: (nextValue: CalendarValue) => {
				if (selectionMode === 'range' && isCalendarRangeValue(nextValue)) {
					(onChange as ((value: CalendarRangeValue) => void) | undefined)?.(nextValue);
				} else if (selectionMode !== 'range' && typeof nextValue === 'string') {
					(onChange as ((value: CalendarDateValue) => void) | undefined)?.(nextValue);
				}
				keptValue.value = nextValue;
				reports++;
			}
		};
	}

	let reports = $state(0);
	const context = createCalendarContext(getSyncOptions());

	setCalendarContext(context);

	const rangeState: CalendarRangeState = {
		get range() {
			return context.rangeValue;
		},
		get isPickingEnd() {
			return context.isPickingEnd;
		}
	};

	$effect(() => {
		// Also when the parent keeps its value: the calendar then goes back to it.
		void reports;
		context.sync(getSyncOptions());
	});
</script>

<div
	bind:this={rootRef}
	{id}
	class={className}
	role={ariaLabel ? 'group' : undefined}
	data-disabled={disabled || undefined}
	data-readonly={readonly || undefined}
	data-view={context.view === 'days' ? undefined : context.view}
	inert={disabled || undefined}
	aria-label={ariaLabel}
>
	{#if children}
		{@render children(rangeState)}
	{/if}
</div>
