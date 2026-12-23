import type { TimeSelectionState } from './create-time-selection-state.svelte.js';
import { buildWheelOptions } from './wheel-options.js';
import {
	buildTimePartsFromDraft,
	formatTimePickerValue,
	isSegmentValueEmpty,
	isTimeOutOfRange,
	isValidTimePickerValue,
	normalizeTimePickerValue,
	parseTimePickerValue,
	toDraftFromTimeValue,
	type TimePickerDraft,
	type TimePickerEditableSegmentType,
	type TimePickerTimeValue
} from './time-utils.js';

export type TimeSelectionWheelOption = {
	value: string;
	label: string;
	disabled: boolean;
};

/** The wheel of a time selection: its options, and the pick of one. */
export type WheelSelection = {
	selectWheelValue: (type: TimePickerEditableSegmentType, optionValue: string) => void;
	getWheelOptions: (type: TimePickerEditableSegmentType) => TimeSelectionWheelOption[];
	/** Where the wheel stands while its segment is empty, or `null` for the first option. */
	getPlaceholderWheelValue: (type: TimePickerEditableSegmentType) => string | null;
};

/**
 * Editable segments ordered from most to least significant. Range checks and
 * boundary clamping both need to know which segments a given column is free to
 * move: picking an hour may rewrite the minute, never the other way around.
 */
const SEGMENT_SIGNIFICANCE: readonly TimePickerEditableSegmentType[] = [
	'dayPeriod',
	'hour',
	'minute',
	'second'
];

function getLessSignificantSegments(
	type: TimePickerEditableSegmentType
): TimePickerEditableSegmentType[] {
	const index = SEGMENT_SIGNIFICANCE.indexOf(type);
	if (index < 0) return [];
	return SEGMENT_SIGNIFICANCE.slice(index + 1) as TimePickerEditableSegmentType[];
}

/**
 * The wheel of a time selection, apart from the state: a time field without a clock does not
 * carry it. Built by the parts that render a wheel (`Clock.Root`, `TimePicker.Clock`).
 *
 * Wheel selection is the one path that adjusts rather than rejects: a wheel option is offered
 * whenever *some* in-range time still fits it, and picking it clamps the less significant
 * segments onto the boundary (hour `17` under a `17:00` max commits `17:00`, not `null`).
 */
export function createWheelSelection(selection: TimeSelectionState): WheelSelection {
	const source = selection.wheel;
	const options = source.options;

	/**
	 * Pulls the segments below `changedType` onto the range boundary when the
	 * draft overshot it. Picking hour `17` under a `17:00` max leaves the minute
	 * on whatever it was (`17:30`); rather than refusing the commit, the minute
	 * moves to the boundary's own (`17:00`). Only runs when the boundary shares
	 * the segments at or above `changedType`, so it can never rewrite the
	 * selection the user just made.
	 */
	function clampDraftToRangeBoundary(changedType: TimePickerEditableSegmentType) {
		const granularity = options.granularity();
		const draft = source.draft;
		const hourCycle = source.hourCycle;
		const minValue = source.minValue;
		const maxValue = source.maxValue;
		const parts = buildTimePartsFromDraft(draft, granularity, hourCycle);
		if (!parts) return;

		const candidate = formatTimePickerValue(parts, granularity);
		const overshootsMax = isTimeOutOfRange(candidate, undefined, maxValue, granularity);
		const undershootsMin = isTimeOutOfRange(candidate, minValue, undefined, granularity);
		if (!overshootsMax && !undershootsMin) return;

		const boundary = overshootsMax ? maxValue : minValue;
		if (!boundary) return;
		const boundaryParts = parseTimePickerValue(boundary);
		if (!boundaryParts) return;

		// The hour is the only segment above `minute`/`second` that can differ here;
		// if it does, the boundary belongs to another hour and its minutes say
		// nothing about this one.
		const lessSignificant = getLessSignificantSegments(changedType);
		if (lessSignificant.includes('minute') && boundaryParts.hour !== parts.hour) return;

		for (const segment of lessSignificant) {
			if (segment === 'minute') draft.minute = String(boundaryParts.minute);
			if (segment === 'second') draft.second = String(boundaryParts.second);
		}
	}

	/** The placeholder time, held inside the limits. */
	function getPlaceholderDraft(): TimePickerDraft | null {
		const raw = options.placeholderValue();
		if (!isValidTimePickerValue(raw)) return null;
		const { minValue, maxValue } = source;
		const granularity = options.granularity();
		let time = normalizeTimePickerValue(raw);
		if (maxValue && isTimeOutOfRange(time, undefined, maxValue, granularity)) time = maxValue;
		else if (minValue && isTimeOutOfRange(time, minValue, undefined, granularity)) time = minValue;
		return toDraftFromTimeValue(time, source.hourCycle);
	}

	function getPlaceholderWheelValue(type: TimePickerEditableSegmentType): string | null {
		return getPlaceholderDraft()?.[type] || null;
	}

	function selectWheelValue(type: TimePickerEditableSegmentType, optionValue: string) {
		if (!options.isEditable()) return;

		const nextValue = type === 'dayPeriod' ? optionValue.toUpperCase() : optionValue;
		// The other wheels show the placeholder, so the time that the user sees is the one that commits.
		const placeholder = getPlaceholderDraft();
		if (placeholder) {
			for (const segment of SEGMENT_SIGNIFICANCE) {
				if (isSegmentValueEmpty(source.draft[segment]))
					source.draft[segment] = placeholder[segment];
			}
		}
		source.writeSegmentValue(type, nextValue);
		clampDraftToRangeBoundary(type);
		source.commitDraft();
	}

	/**
	 * Fills the segments below `type` with the lowest / highest value they can
	 * take, so the caller can measure the whole span an option covers. In the
	 * 12-hour cycle the lowest hour is `12` (midnight / noon), not `1`.
	 */
	function fillLessSignificant(
		type: TimePickerEditableSegmentType,
		partial: Partial<TimePickerDraft>,
		edge: 'earliest' | 'latest'
	): Partial<TimePickerDraft> {
		const hourCycle = source.hourCycle;
		const filled: Partial<TimePickerDraft> = { ...partial };
		for (const segment of getLessSignificantSegments(type)) {
			if (segment === 'hour') {
				filled.hour =
					edge === 'earliest' ? (hourCycle === 12 ? '12' : '0') : hourCycle === 12 ? '11' : '23';
			} else if (segment === 'minute') {
				filled.minute = edge === 'earliest' ? '0' : '59';
			} else if (segment === 'second') {
				filled.second = edge === 'earliest' ? '0' : '59';
			}
		}
		return filled;
	}

	function getWheelOptions(type: TimePickerEditableSegmentType): TimeSelectionWheelOption[] {
		const granularity = options.granularity();
		const draft = source.draft;
		const hourCycle = source.hourCycle;
		const minValue = source.minValue;
		const maxValue = source.maxValue;
		const hasRangeBounds = minValue !== undefined || maxValue !== undefined;

		const getCandidateFromPartial = (
			partial: Partial<TimePickerDraft>
		): TimePickerTimeValue | null => {
			const candidateDraft: TimePickerDraft = {
				hour: partial.hour ?? draft.hour,
				minute: partial.minute ?? draft.minute,
				second: partial.second ?? draft.second,
				dayPeriod: partial.dayPeriod ?? draft.dayPeriod
			};
			const parts = buildTimePartsFromDraft(candidateDraft, granularity, hourCycle);
			if (!parts) return null;
			return formatTimePickerValue(parts, granularity);
		};

		// An option is out of range only when EVERY time it can still produce is out
		// of range. Testing the single candidate built from the current draft would
		// disable the boundary option whenever a less significant segment happens to
		// overshoot — with max `17:00` and the minute sitting on `30`, hour `17` would
		// read as `17:30` and never become selectable. Comparing the earliest/latest
		// time the option spans keeps the boundary reachable; `selectWheelValue`
		// clamps the less significant segments when the option is committed.
		const isOptionOutOfRange = (partial: Partial<TimePickerDraft>): boolean => {
			const earliest = getCandidateFromPartial(fillLessSignificant(type, partial, 'earliest'));
			const latest = getCandidateFromPartial(fillLessSignificant(type, partial, 'latest'));
			if (!earliest || !latest) return false;

			const startsAfterMax = isTimeOutOfRange(earliest, undefined, maxValue, granularity);
			const endsBeforeMin = isTimeOutOfRange(latest, minValue, undefined, granularity);
			return startsAfterMax || endsBeforeMin;
		};

		return buildWheelOptions({
			type,
			granularity,
			hourCycle,
			hourStep: options.hourStep(),
			minuteStep: options.minuteStep(),
			secondStep: options.secondStep(),
			hasRangeBounds,
			isPartialOutOfRange: isOptionOutOfRange,
			locale: source.locale
		});
	}

	return { selectWheelValue, getWheelOptions, getPlaceholderWheelValue };
}
