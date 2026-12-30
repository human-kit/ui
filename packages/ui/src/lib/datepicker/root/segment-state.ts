import {
	isValidDatePickerValue,
	type DatePickerDateValue,
	type DatePickerSegmentType
} from './date-utils.js';

export type EditableSegmentType = Exclude<DatePickerSegmentType, 'literal'>;

export type DatePickerSegmentDraft = {
	day: string;
	month: string;
	year: string;
};

export function createEmptySegmentDraft(): DatePickerSegmentDraft {
	return {
		day: '',
		month: '',
		year: ''
	};
}

export function toDraftFromValue(nextValue: DatePickerDateValue): DatePickerSegmentDraft {
	const [year, month, day] = nextValue.split('-');
	return {
		day: `${Number(day)}`,
		month: `${Number(month)}`,
		year: `${Number(year)}`
	};
}

export function normalizeSegmentInput(type: EditableSegmentType, rawValue: string): string {
	const maxLength = type === 'year' ? 4 : 2;
	const numeric = rawValue.replace(/\D/g, '').slice(0, maxLength);
	if (numeric.length === 0) return '';
	return numeric.replace(/^0+(?=\d)/, '');
}

export function getMaxValidDayInMonth(year: number, month: number): number {
	const yearText = `${year}`.padStart(4, '0');
	const monthText = `${month}`.padStart(2, '0');

	for (let day = 31; day >= 28; day -= 1) {
		const candidate = `${yearText}-${monthText}-${`${day}`.padStart(2, '0')}`;
		if (isValidDatePickerValue(candidate)) {
			return day;
		}
	}

	return 28;
}

/**
 * Keeps a draft inside the calendar after an edit.
 *
 * Only a stepped edit (the arrows, the page keys) moves a month or a day: the user watches the
 * value change. An edit that is typed or erased leaves them as the user wrote them, because the
 * other segments can still hold an earlier date or a part of the next one. A date that does not
 * exist is then an invalid draft, not a different date.
 */
export function clampSegmentDraft(
	draft: DatePickerSegmentDraft,
	isStepped: boolean
): DatePickerSegmentDraft {
	const nextDraft = { ...draft };

	if (nextDraft.year.length > 0) {
		const parsedYear = Number(nextDraft.year);
		if (Number.isFinite(parsedYear)) {
			nextDraft.year = `${Math.min(9999, Math.max(1, parsedYear))}`;
		}
	}

	if (!isStepped) return nextDraft;

	if (nextDraft.month.length > 0) {
		const parsedMonth = Number(nextDraft.month);
		if (Number.isFinite(parsedMonth)) {
			nextDraft.month = `${clampSegment('month', parsedMonth)}`;
		}
	}

	if (nextDraft.day.length > 0) {
		const parsedDay = Number(nextDraft.day);
		if (Number.isFinite(parsedDay)) {
			nextDraft.day = `${clampSegment('day', parsedDay)}`;
		}
	}

	if (nextDraft.day && nextDraft.month && nextDraft.year) {
		const maxDayInMonth = getMaxValidDayInMonth(Number(nextDraft.year), Number(nextDraft.month));
		if (Number(nextDraft.day) > maxDayInMonth) {
			nextDraft.day = `${maxDayInMonth}`;
		}
	}

	return nextDraft;
}

export function getCandidateValueFromDraft(
	draft: DatePickerSegmentDraft
): DatePickerDateValue | null {
	if (!draft.day || !draft.month || !draft.year) return null;

	const day = Number(draft.day);
	const month = Number(draft.month);
	const year = Number(draft.year);

	if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) {
		return null;
	}

	if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
		return null;
	}

	const candidate = `${`${year}`.padStart(4, '0')}-${`${month}`.padStart(2, '0')}-${`${day}`.padStart(2, '0')}`;
	if (!isValidDatePickerValue(candidate)) {
		return null;
	}

	return candidate;
}

export function getSegmentBounds(type: EditableSegmentType): { min: number; max: number } {
	if (type === 'month') return { min: 1, max: 12 };
	if (type === 'day') return { min: 1, max: 31 };
	return { min: 1, max: 9999 };
}

/**
 * Draft-aware segment maximum: the day maximum follows the draft's month and
 * year when both are complete (e.g. 28 for February 2026), falling back to
 * the static bound (31) otherwise.
 */
export function getSegmentMaxValue(
	type: EditableSegmentType,
	draft: DatePickerSegmentDraft
): number {
	if (type === 'day' && draft.month.length > 0 && draft.year.length > 0) {
		const month = Number(draft.month);
		const year = Number(draft.year);
		if (
			Number.isInteger(month) &&
			Number.isInteger(year) &&
			month >= 1 &&
			month <= 12 &&
			year >= 1 &&
			year <= 9999
		) {
			return getMaxValidDayInMonth(year, month);
		}
	}
	return getSegmentBounds(type).max;
}

export function getSegmentNumericValue(
	type: EditableSegmentType,
	draft: DatePickerSegmentDraft,
	valueInternal: DatePickerDateValue | null
): number {
	const draftValue = draft[type];
	if (draftValue.length > 0) {
		const parsed = Number(draftValue);
		if (Number.isFinite(parsed)) return parsed;
	}

	if (valueInternal && isValidDatePickerValue(valueInternal)) {
		const [year, month, day] = valueInternal.split('-');
		if (type === 'day') return Number(day);
		if (type === 'month') return Number(month);
		return Number(year);
	}

	if (type === 'year') return new Date().getUTCFullYear();
	return 1;
}

export function clampSegment(type: EditableSegmentType, valueToClamp: number): number {
	const { min, max } = getSegmentBounds(type);
	return Math.min(max, Math.max(min, valueToClamp));
}
