import type { CalendarContext } from './context.svelte.js';
import { getDateTimeFormat } from '../../internal/intl-cache.js';
import { createUtcDate } from '../../utils/date-only.js';

/** The years before today, and after it, that the year list shows when no bound limits it. */
export const DEFAULT_YEARS_BEFORE_TODAY = 100;
export const DEFAULT_YEARS_AFTER_TODAY = 20;
/** The length of the year list when only `maxValue` limits it. */
export const MAX_ONLY_YEAR_SPAN = 120;

/**
 * The first and the last year of the year list. `minValue` and `maxValue` set the ends when they
 * exist. A missing end takes a default around today. `include` keeps the years that the user
 * can already see (the visible month and the selected date) in the list.
 */
export function resolveYearRange(
	minYear: number | undefined,
	maxYear: number | undefined,
	todayYear: number,
	include: number[]
): { first: number; last: number } {
	let first: number;
	let last: number;
	if (minYear !== undefined && maxYear !== undefined) {
		first = minYear;
		last = maxYear;
	} else if (minYear !== undefined) {
		first = minYear;
		last = Math.max(minYear, todayYear) + DEFAULT_YEARS_AFTER_TODAY;
	} else if (maxYear !== undefined) {
		first = maxYear - MAX_ONLY_YEAR_SPAN;
		last = maxYear;
	} else {
		first = todayYear - DEFAULT_YEARS_BEFORE_TODAY;
		last = todayYear + DEFAULT_YEARS_AFTER_TODAY;
	}
	for (const year of include) {
		if (year < first) first = year;
		if (year > last) last = year;
	}
	return { first, last };
}

export function formatYear(locale: string, year: number): string {
	return getDateTimeFormat(locale, { year: 'numeric', timeZone: 'UTC' }).format(
		createUtcDate(year, 0, 1)
	);
}

export type CalendarMonthLabelStyle = 'narrow' | 'short' | 'long';

export function formatMonthName(
	locale: string,
	month: number,
	style: CalendarMonthLabelStyle = 'long'
): string {
	return getDateTimeFormat(locale, { month: style, timeZone: 'UTC' }).format(
		createUtcDate(2000, month, 1)
	);
}

/**
 * Scrolls `scroller` and nothing else, so that the page does not move with a list inside it.
 * `scrollIntoView` also scrolls every ancestor, which is the thing to avoid here.
 */
export function scrollToItem(
	scroller: HTMLElement,
	item: HTMLElement,
	mode: 'center' | 'nearest'
): void {
	const offset =
		item.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientTop;
	const height = item.offsetHeight;
	if (mode === 'center') {
		scroller.scrollTop += offset - (scroller.clientHeight - height) / 2;
	} else if (offset < 0) {
		scroller.scrollTop += offset;
	} else if (offset + height > scroller.clientHeight) {
		scroller.scrollTop += offset + height - scroller.clientHeight;
	}
}

// The helpers below serve the year view and the month view. They are here, and not in the
// context, so that a calendar that does not use those views does not carry them.

export function yearOf(date: string | undefined): number | undefined {
	return date ? Number(date.slice(0, 4)) : undefined;
}

export function isYearDisabled(calendar: CalendarContext, year: number): boolean {
	const first = yearOf(calendar.minValue);
	const last = yearOf(calendar.maxValue);
	return (
		calendar.isDisabled ||
		(first !== undefined && year < first) ||
		(last !== undefined && year > last)
	);
}

export function isMonthDisabled(calendar: CalendarContext, year: number, month: number): boolean {
	const index = (value: string | undefined) =>
		value ? Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1 : undefined;
	const first = index(calendar.minValue);
	const last = index(calendar.maxValue);
	const target = year * 12 + month;
	return (
		calendar.isDisabled ||
		(first !== undefined && target < first) ||
		(last !== undefined && target > last)
	);
}

// True when the selected date, or an end of the selected range, starts with `prefix`.
function isSelectedIn(calendar: CalendarContext, prefix: string): boolean {
	return [calendar.selectedValue, calendar.rangeValue?.start, calendar.rangeValue?.end].some(
		(date) => date?.startsWith(prefix)
	);
}

export function isYearSelected(calendar: CalendarContext, year: number): boolean {
	return isSelectedIn(calendar, String(year).padStart(4, '0'));
}

export function isMonthSelected(calendar: CalendarContext, year: number, month: number): boolean {
	return isSelectedIn(
		calendar,
		`${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}`
	);
}

/** Opens the months of `year`. */
export function pickYear(calendar: CalendarContext, year: number): void {
	if (isYearDisabled(calendar, year)) return;
	calendar.navYear = year;
	calendar.setView('months');
}

/** Shows the days of `month` in the year of the month view. */
export function pickMonth(calendar: CalendarContext, month: number): void {
	if (isMonthDisabled(calendar, calendar.navYear, month)) return;
	calendar.showMonth(calendar.navYear, month);
	calendar.setView('days');
}

export function moveYearTarget(calendar: CalendarContext, year: number): void {
	calendar.navYear = year;
	calendar.requestFocus();
}

export function moveMonthTarget(calendar: CalendarContext, month: number): void {
	calendar.navMonth = month;
	calendar.requestFocus();
}

/**
 * Escape in the month view or in the year view goes back to the days, wherever the focus is in the
 * calendar. The event is consumed, so that a popover around the calendar closes on the next Escape.
 * Returns the function that removes the listener.
 */
export function watchEscape(element: HTMLElement, calendar: CalendarContext): () => void {
	const root = element.closest<HTMLElement>('[data-view]');
	if (!root) return () => {};
	const handle = (event: KeyboardEvent) => {
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		event.preventDefault();
		calendar.setFocusVisible(true);
		calendar.setView('days');
	};
	root.addEventListener('keydown', handle);
	return () => root.removeEventListener('keydown', handle);
}
