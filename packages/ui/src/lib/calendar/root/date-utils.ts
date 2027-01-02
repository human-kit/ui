export type CalendarDateValue = string;
export type CalendarFirstDayOfWeek = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type CalendarWeekdayStyle = 'narrow' | 'short' | 'long';
export type CalendarMonthHeadingStyle = 'composed' | 'month-year';

const gridCalendars = new Map<string, string | undefined>();

/**
 * A formatter for a day, a month or a year of the grid, which is always Gregorian. The default
 * calendar of a locale can have other months, as the Persian one of `fa-IR`: the text is Gregorian
 * there. A calendar that only counts the years in another way, as the Buddhist one of `th-TH`, stays.
 */
export function getGridFormat(
	locale: string,
	options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
	if (!gridCalendars.has(locale)) {
		const { calendar } = getDateTimeFormat(locale).resolvedOptions();
		const hasSameMonths = /^(gregory|iso8601|buddhist|japanese|roc)$/.test(calendar);
		gridCalendars.set(locale, hasSameMonths ? undefined : 'gregory');
	}
	return getDateTimeFormat(locale, {
		...options,
		calendar: gridCalendars.get(locale),
		timeZone: 'UTC'
	});
}

const firstDayOfWeekIndexes: Record<CalendarFirstDayOfWeek, number> = {
	sun: 0,
	mon: 1,
	tue: 2,
	wed: 3,
	thu: 4,
	fri: 5,
	sat: 6
};

import { getDateTimeFormat } from '../../internal/intl-cache.js';
import {
	createUtcDate,
	formatDateOnlyValue,
	isValidDateOnlyValue,
	parseDateOnlyValue
} from '../../utils/date-only.js';

export function isValidCalendarDateValue(value: string): boolean {
	return isValidDateOnlyValue(value);
}

export function parseCalendarDate(value: CalendarDateValue): Date | null {
	return parseDateOnlyValue(value);
}

export function formatCalendarDate(date: Date): CalendarDateValue {
	return formatDateOnlyValue(date);
}

export function startOfMonth(date: Date): Date {
	return createUtcDate(date.getUTCFullYear(), date.getUTCMonth(), 1);
}

function getDaysInMonthUtc(year: number, monthIndex: number): number {
	return createUtcDate(year, monthIndex + 1, 0).getUTCDate();
}

export function addMonths(date: Date, amount: number): Date {
	const targetMonth = date.getUTCMonth() + amount;
	const targetYear = date.getUTCFullYear() + Math.floor(targetMonth / 12);
	const normalizedMonth = ((targetMonth % 12) + 12) % 12;
	const targetDay = Math.min(date.getUTCDate(), getDaysInMonthUtc(targetYear, normalizedMonth));
	return createUtcDate(targetYear, normalizedMonth, targetDay);
}

export function addDays(date: Date, amount: number): Date {
	return createUtcDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + amount);
}

export function compareDates(a: Date, b: Date): number {
	const at = a.getTime();
	const bt = b.getTime();
	if (at < bt) return -1;
	if (at > bt) return 1;
	return 0;
}

export function getTodayUtcDate(): Date {
	// Build from LOCAL components so "today" matches the user's civil date;
	// storage stays UTC-normalized like every other calendar value.
	const now = new Date();
	return createUtcDate(now.getFullYear(), now.getMonth(), now.getDate());
}

// The regions (CLDR) where the week does not start on Monday, two letters each.
const SUNDAY_REGIONS =
	'AGASBDBRBSBTBUBWBZCACODMDOETGTGUHKHNIDILINJMJPKEKHKRLAMHMMMOMTMXMZNINPPAPEPHPKPRPTPYRHSASGSVTHTTTWUMUSVEVIWSYDYEZAZW';
const SATURDAY_REGIONS = 'AFBHDJDZEGIQIRJOKWLYOMQASDSY';

const hasRegion = (regions: string, region: string) =>
	(regions.match(/../g) as string[]).includes(region);

export function getFirstDayOfWeek(locale: string): number {
	try {
		const intlLocale = new Intl.Locale(locale) as Intl.Locale & {
			weekInfo?: { firstDay?: number };
			getWeekInfo?: () => { firstDay?: number };
		};
		// An older V8 has only the `weekInfo` getter; the standard is the `getWeekInfo()` method.
		const weekInfo =
			typeof intlLocale.getWeekInfo === 'function' ? intlLocale.getWeekInfo() : intlLocale.weekInfo;
		if (weekInfo?.firstDay) {
			return weekInfo.firstDay % 7;
		}
		// Firefox has no week information. The server has it: without this the days of the server
		// HTML move to other columns there.
		const region = intlLocale.maximize().region;
		if (region && !hasRegion(SUNDAY_REGIONS, region)) {
			return hasRegion(SATURDAY_REGIONS, region) ? 6 : 1;
		}
	} catch {
		// ignore and fallback to sunday
	}
	return 0;
}

export function resolveFirstDayOfWeek(
	locale: string,
	firstDayOfWeek?: CalendarFirstDayOfWeek
): number {
	if (firstDayOfWeek) return firstDayOfWeekIndexes[firstDayOfWeek];
	return getFirstDayOfWeek(locale);
}

export function getWeekdayLabels(
	locale: string,
	firstDayOfWeek: number,
	weekdayStyle: CalendarWeekdayStyle = 'short'
): string[] {
	const formatter = getGridFormat(locale, { weekday: weekdayStyle });

	const sunday = new Date(Date.UTC(2024, 0, 7));

	return Array.from({ length: 7 }, (_, index) => {
		const dayOffset = (firstDayOfWeek + index) % 7;
		return formatter.format(addDays(sunday, dayOffset));
	});
}

export type CalendarDayCell = {
	date: CalendarDateValue;
	isOutsideMonth: boolean;
};

export function buildMonthGrid(
	monthStart: Date,
	firstDayOfWeek: number,
	showOutsideDays = true
): CalendarDayCell[][] {
	const firstOfMonth = startOfMonth(monthStart);
	const firstWeekday = firstOfMonth.getUTCDay();
	const startOffset = (firstWeekday - firstDayOfWeek + 7) % 7;
	const gridStart = addDays(firstOfMonth, -startOffset);
	const lastOfMonth = addDays(addMonths(firstOfMonth, 1), -1);
	const lastWeekday = lastOfMonth.getUTCDay();
	const endOffset = (firstDayOfWeek + 6 - lastWeekday + 7) % 7;
	const visibleDays = startOffset + lastOfMonth.getUTCDate() + endOffset;
	const weekCount = showOutsideDays ? 6 : Math.max(1, Math.ceil(visibleDays / 7));

	const weeks: CalendarDayCell[][] = [];
	for (let weekIndex = 0; weekIndex < weekCount; weekIndex++) {
		const week: CalendarDayCell[] = [];
		for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
			const date = addDays(gridStart, weekIndex * 7 + dayIndex);
			week.push({
				date: formatCalendarDate(date),
				isOutsideMonth: date.getUTCMonth() !== firstOfMonth.getUTCMonth()
			});
		}
		weeks.push(week);
	}

	return weeks;
}

export function formatMonthHeading(
	date: Date,
	locale: string,
	monthHeadingStyle: CalendarMonthHeadingStyle = 'composed'
): string {
	if (monthHeadingStyle === 'month-year') {
		const month = getGridFormat(locale, { month: 'long' }).format(date);
		const year = getGridFormat(locale, { year: 'numeric' }).format(date);

		return `${month} ${year}`;
	}

	return getGridFormat(locale, { month: 'long', year: 'numeric' }).format(date);
}
