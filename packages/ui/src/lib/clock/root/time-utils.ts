import { getDateTimeFormat, getSystemLocale } from '../../internal/intl-cache.js';

export type TimePickerGranularity = 'hour' | 'minute' | 'second';
export type TimePickerHourCycle = 12 | 24;
export type TimePickerTimeValue = string;

export type TimePickerSegmentType = 'hour' | 'minute' | 'second' | 'dayPeriod' | 'literal';
export type TimePickerEditableSegmentType = Exclude<TimePickerSegmentType, 'literal'>;

export type TimePickerSegmentPart = {
	type: TimePickerSegmentType;
	text: string;
	isPlaceholder: boolean;
};

export type TimePickerDraft = {
	hour: string;
	minute: string;
	second: string;
	dayPeriod: string;
};

export type TimeParts = {
	hour: number;
	minute: number;
	second: number;
};

// Hour accepts one or two digits (`9:30` and `09:30`); minutes/seconds stay
// two-digit. Single-digit hours are normalized to the padded canonical form
// via `normalizeTimePickerValue` before being adopted.
const timeValuePattern = /^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

export function createEmptyTimePickerDraft(): TimePickerDraft {
	return {
		hour: '',
		minute: '',
		second: '',
		dayPeriod: ''
	};
}

export function isValidTimePickerValue(value: unknown): value is TimePickerTimeValue {
	return typeof value === 'string' && timeValuePattern.test(value);
}

export function parseTimePickerValue(value: TimePickerTimeValue): TimeParts | null {
	if (!isValidTimePickerValue(value)) return null;
	const [hourPart, minutePart, secondPart] = value.split(':');
	return {
		hour: Number(hourPart),
		minute: Number(minutePart),
		second: Number(secondPart ?? '0')
	};
}

/**
 * Normalizes an accepted time value to its canonical zero-padded form
 * (`9:30` → `09:30`) while preserving the presence/absence of seconds.
 * Returns the input unchanged when it is not a valid time value.
 */
export function normalizeTimePickerValue(value: TimePickerTimeValue): TimePickerTimeValue {
	if (!isValidTimePickerValue(value)) return value;
	return value
		.split(':')
		.map((part) => part.padStart(2, '0'))
		.join(':');
}

function pad2(value: number): string {
	return value.toString().padStart(2, '0');
}

function formatDraftTwoDigits(value: string): string {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) return value;
	return pad2(Math.trunc(numeric));
}

const hourPaddingCache = new Map<string, boolean>();

/**
 * The text of an hour, for the field and for the wheel alike, so both show the same text. The
 * locale decides if an hour has two digits (`09:30` or `9:30`). A locale that writes no leading
 * zero in the 24-hour cycle still writes `00` for midnight.
 */
export function formatHourText(
	hour: number,
	hourCycle: TimePickerHourCycle,
	locale: string | undefined
): string {
	const key = `${locale ?? ''}|${hourCycle}`;
	let pads = hourPaddingCache.get(key);
	if (pads === undefined) {
		const probe = getDateTimeFormat(locale ?? getSystemLocale(), {
			hour: 'numeric',
			hourCycle: hourCycle === 12 ? 'h12' : 'h23',
			timeZone: 'UTC'
		}).formatToParts(new Date(Date.UTC(2000, 0, 1, 1)));
		pads = (probe.find((part) => part.type === 'hour')?.value.length ?? 1) > 1;
		hourPaddingCache.set(key, pads);
	}
	if (pads) return pad2(hour);
	return hourCycle === 24 && hour === 0 ? '00' : String(hour);
}

// Cached per-locale formatters used to translate the internal 'AM'/'PM'
// tokens into the locale's dayPeriod strings for display purposes only.
const dayPeriodFormatterCache = new Map<string, Intl.DateTimeFormat | null>();

function getDayPeriodFormatter(locale: string): Intl.DateTimeFormat | null {
	const cached = dayPeriodFormatterCache.get(locale);
	if (cached !== undefined) return cached;

	let formatter: Intl.DateTimeFormat | null = null;
	try {
		formatter = new Intl.DateTimeFormat(locale, {
			hour: 'numeric',
			hour12: true,
			timeZone: 'UTC'
		});
	} catch {
		formatter = null;
	}

	dayPeriodFormatterCache.set(locale, formatter);
	return formatter;
}

export function getLocalizedDayPeriod(locale: string, period: 'AM' | 'PM'): string {
	const formatter = getDayPeriodFormatter(locale);
	if (!formatter) return period;

	const sampleDate = new Date(Date.UTC(2024, 0, 1, period === 'PM' ? 15 : 9, 0, 0));
	const dayPeriod = formatter
		.formatToParts(sampleDate)
		.find((part) => part.type === 'dayPeriod')
		?.value?.trim();
	// The space in `a. m.` is a no-break space in some versions of ICU: the server and the browser
	// must write the same one.
	return dayPeriod ? dayPeriod.replace(/\s+/g, ' ') : period;
}

/**
 * The half of the day that a letter of the keyboard chooses: the first letter that is not the same
 * in the two names of the locale (`π.μ.` and `μ.μ.`, `午前` and `午後`), or `a` and `p`.
 */
export function getDayPeriodOfLetter(locale: string, letter: string): 'AM' | 'PM' | undefined {
	const typed = letter.toLowerCase();
	const am = getLocalizedDayPeriod(locale, 'AM').toLowerCase();
	const pm = getLocalizedDayPeriod(locale, 'PM').toLowerCase();
	let index = 0;
	while (index < am.length && am[index] === pm[index]) index++;
	if (typed === am[index]) return 'AM';
	if (typed === pm[index]) return 'PM';
	return typed === 'a' ? 'AM' : typed === 'p' ? 'PM' : undefined;
}

function getDayPeriodPlaceholder(locale: string): string {
	return getLocalizedDayPeriod(locale, 'AM');
}

export function formatTimePickerValue(
	parts: TimeParts,
	granularity: TimePickerGranularity
): TimePickerTimeValue {
	const hour = pad2(parts.hour);
	if (granularity === 'hour') {
		return `${hour}:00`;
	}

	const minute = pad2(parts.minute);
	if (granularity === 'minute') {
		return `${hour}:${minute}`;
	}

	return `${hour}:${minute}:${pad2(parts.second)}`;
}

export function toDraftFromTimeValue(
	value: TimePickerTimeValue,
	hourCycle: TimePickerHourCycle
): TimePickerDraft {
	const parsed = parseTimePickerValue(value);
	if (!parsed) return createEmptyTimePickerDraft();

	if (hourCycle === 24) {
		return {
			hour: String(parsed.hour),
			minute: String(parsed.minute),
			second: String(parsed.second),
			dayPeriod: ''
		};
	}

	const isPm = parsed.hour >= 12;
	const hour12 = parsed.hour % 12 || 12;

	return {
		hour: String(hour12),
		minute: String(parsed.minute),
		second: String(parsed.second),
		dayPeriod: isPm ? 'PM' : 'AM'
	};
}

export function getRequiredSegments(
	granularity: TimePickerGranularity,
	hourCycle: TimePickerHourCycle
): TimePickerEditableSegmentType[] {
	const required: TimePickerEditableSegmentType[] = ['hour'];
	if (granularity !== 'hour') {
		required.push('minute');
	}
	if (granularity === 'second') {
		required.push('second');
	}
	if (hourCycle === 12) {
		required.push('dayPeriod');
	}
	return required;
}

export function normalizeSegmentNumberInput(value: string, maxDigits = 2): string {
	const digits = value.replace(/\D+/g, '').slice(0, maxDigits);
	if (!digits) return '';
	const numeric = Number(digits);
	if (!Number.isFinite(numeric)) return '';
	return String(numeric);
}

export function isSegmentValueEmpty(value: string | undefined): boolean {
	return !value || value.trim().length === 0;
}

export function buildTimePartsFromDraft(
	draft: TimePickerDraft,
	granularity: TimePickerGranularity,
	hourCycle: TimePickerHourCycle
): TimeParts | null {
	const hourRaw = draft.hour.trim();
	const minuteRaw = draft.minute.trim();
	const secondRaw = draft.second.trim();
	const dayPeriodRaw = draft.dayPeriod.trim().toUpperCase();

	if (!hourRaw) return null;
	if (granularity !== 'hour' && !minuteRaw) return null;
	if (granularity === 'second' && !secondRaw) return null;
	if (hourCycle === 12 && !dayPeriodRaw) return null;

	const hourNumeric = Number(hourRaw);
	if (!Number.isInteger(hourNumeric)) return null;

	let hour24 = hourNumeric;
	if (hourCycle === 12) {
		if (hourNumeric < 1 || hourNumeric > 12) return null;
		if (dayPeriodRaw !== 'AM' && dayPeriodRaw !== 'PM') return null;
		hour24 = hourNumeric % 12;
		if (dayPeriodRaw === 'PM') {
			hour24 += 12;
		}
	} else if (hourNumeric < 0 || hourNumeric > 23) {
		return null;
	}

	const minute = granularity === 'hour' ? 0 : Number(minuteRaw);
	if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;

	const second = granularity === 'second' ? Number(secondRaw) : 0;
	if (!Number.isInteger(second) || second < 0 || second > 59) return null;

	return {
		hour: hour24,
		minute,
		second
	};
}

export function compareTimeParts(left: TimeParts, right: TimeParts): number {
	const leftTotal = left.hour * 3600 + left.minute * 60 + left.second;
	const rightTotal = right.hour * 3600 + right.minute * 60 + right.second;
	if (leftTotal < rightTotal) return -1;
	if (leftTotal > rightTotal) return 1;
	return 0;
}

function truncateToGranularity(parts: TimeParts, granularity: TimePickerGranularity): TimeParts {
	if (granularity === 'hour') return { hour: parts.hour, minute: 0, second: 0 };
	if (granularity === 'minute') return { hour: parts.hour, minute: parts.minute, second: 0 };
	return parts;
}

export function isTimeOutOfRange(
	value: TimePickerTimeValue,
	minValue: TimePickerTimeValue | undefined,
	maxValue: TimePickerTimeValue | undefined,
	granularity: TimePickerGranularity = 'second'
): boolean {
	const currentRaw = parseTimePickerValue(value);
	if (!currentRaw) return true;
	const current = truncateToGranularity(currentRaw, granularity);

	if (minValue) {
		const minRaw = parseTimePickerValue(minValue);
		if (minRaw) {
			const min = truncateToGranularity(minRaw, granularity);
			if (compareTimeParts(current, min) < 0) return true;
		}
	}

	if (maxValue) {
		const maxRaw = parseTimePickerValue(maxValue);
		if (maxRaw) {
			const max = truncateToGranularity(maxRaw, granularity);
			if (compareTimeParts(current, max) > 0) return true;
		}
	}

	return false;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function clampToStep(value: number, step: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
	const clamped = clamp(value, min, max);
	// Anchor the step grid at `min` so results stay aligned with the wheel
	// options generated in wheel-options.ts (e.g. 1, 4, 7, 10 for step 3 in 12h).
	// The last option of the wheel is the last one: 55 minutes with a step of 15 are 45.
	const last = Math.floor((max - min) / safeStep);
	return min + Math.min(Math.round((clamped - min) / safeStep), last) * safeStep;
}

function wrapCircular(value: number, min: number, max: number): number {
	const range = max - min + 1;
	if (range <= 0) return min;
	let normalized = (value - min) % range;
	if (normalized < 0) normalized += range;
	return normalized + min;
}

export function adjustSegmentWithStep(
	currentValue: string,
	type: Exclude<TimePickerSegmentType, 'literal' | 'dayPeriod'>,
	delta: number,
	options: {
		hourCycle: TimePickerHourCycle;
		hourStep: number;
		minuteStep: number;
		secondStep: number;
	}
): string {
	let min = 0;
	let max = 59;
	let step = 1;

	if (type === 'hour') {
		if (options.hourCycle === 12) {
			min = 1;
			max = 12;
		} else {
			min = 0;
			max = 23;
		}
		step = Math.max(1, options.hourStep);
	}
	if (type === 'minute') {
		min = 0;
		max = 59;
		step = Math.max(1, options.minuteStep);
	}
	if (type === 'second') {
		min = 0;
		max = 59;
		step = Math.max(1, options.secondStep);
	}

	const current = Number(currentValue || String(min));
	const base = Number.isFinite(current) ? current : min;
	const next = wrapCircular(base + step * delta, min, max);
	return String(next);
}

export function buildTimePickerSegments(params: {
	locale: string;
	hourCycle: TimePickerHourCycle;
	granularity: TimePickerGranularity;
	draft: TimePickerDraft;
	formatter?: Intl.DateTimeFormat;
}): TimePickerSegmentPart[] {
	const { locale, hourCycle, granularity, draft, formatter } = params;
	const formatOptions: Intl.DateTimeFormatOptions = {
		hour: 'numeric',
		minute: granularity !== 'hour' ? '2-digit' : undefined,
		second: granularity === 'second' ? '2-digit' : undefined,
		hourCycle: hourCycle === 12 ? 'h12' : 'h23',
		timeZone: 'UTC'
	};

	const sampleDate = new Date(Date.UTC(2024, 0, 1, 14, 30, 45));
	const resolvedFormatter = formatter ?? getDateTimeFormat(locale, formatOptions);
	const parts = resolvedFormatter.formatToParts(sampleDate);

	return parts
		.map((part): TimePickerSegmentPart | null => {
			if (part.type === 'literal') {
				return {
					type: 'literal',
					// The server and the browser can have two different spaces before the day period.
					text: part.value.replace(/\s+/g, ' '),
					isPlaceholder: false
				};
			}

			if (part.type === 'hour') {
				const isPlaceholder = isSegmentValueEmpty(draft.hour);
				const hourNumber = Number(draft.hour);
				const hourText = Number.isFinite(hourNumber)
					? formatHourText(Math.trunc(hourNumber), hourCycle, locale)
					: draft.hour;
				return {
					type: 'hour',
					text: isPlaceholder ? (hourCycle === 12 ? 'hh' : 'HH') : hourText,
					isPlaceholder
				};
			}

			if (part.type === 'minute' && granularity !== 'hour') {
				const isPlaceholder = isSegmentValueEmpty(draft.minute);
				return {
					type: 'minute',
					text: isPlaceholder ? 'mm' : formatDraftTwoDigits(draft.minute),
					isPlaceholder
				};
			}

			if (part.type === 'second' && granularity === 'second') {
				const isPlaceholder = isSegmentValueEmpty(draft.second);
				return {
					type: 'second',
					text: isPlaceholder ? 'ss' : formatDraftTwoDigits(draft.second),
					isPlaceholder
				};
			}

			if (part.type === 'dayPeriod' && hourCycle === 12) {
				const isPlaceholder = isSegmentValueEmpty(draft.dayPeriod);
				const normalizedDayPeriod = draft.dayPeriod.trim().toUpperCase();
				const displayDayPeriod =
					normalizedDayPeriod === 'AM' || normalizedDayPeriod === 'PM'
						? getLocalizedDayPeriod(locale, normalizedDayPeriod)
						: draft.dayPeriod;
				return {
					type: 'dayPeriod',
					text: isPlaceholder ? getDayPeriodPlaceholder(locale) : displayDayPeriod,
					isPlaceholder
				};
			}

			return null;
		})
		.filter((part): part is TimePickerSegmentPart => part !== null);
}

export function getEditableSegmentOrder(
	segments: TimePickerSegmentPart[]
): TimePickerEditableSegmentType[] {
	return segments
		.filter((segment) => segment.type !== 'literal')
		.map((segment) => segment.type as TimePickerEditableSegmentType);
}

// Building an `Intl.DisplayNames` costs more than the rest of a segment, and each field asks for
// the label of each of its segments.
const segmentLabelCache = new Map<string, string>();

export function getSegmentLabel(type: TimePickerEditableSegmentType, locale: string): string {
	const key = `${locale}\u0000${type}`;
	let label = segmentLabelCache.get(key);
	if (label === undefined) {
		label = readSegmentLabel(type, locale);
		if (segmentLabelCache.size >= 256) segmentLabelCache.clear();
		segmentLabelCache.set(key, label);
	}
	return label;
}

function readSegmentLabel(type: TimePickerEditableSegmentType, locale: string): string {
	try {
		const displayNames = new Intl.DisplayNames([locale], { type: 'dateTimeField' });
		return displayNames.of(type) ?? type;
	} catch {
		if (type === 'hour') return 'Hour';
		if (type === 'minute') return 'Minute';
		if (type === 'second') return 'Second';
		return 'Day period';
	}
}
