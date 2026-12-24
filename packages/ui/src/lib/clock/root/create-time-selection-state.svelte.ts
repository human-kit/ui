import { untrack } from 'svelte';
import { fromStore } from 'svelte/store';
import { getDateTimeFormat, getSystemLocale } from '../../internal/intl-cache.js';
import { useLocaleContextOptional } from '../../locale-provider/context.js';
import {
	buildTimePartsFromDraft,
	clampToStep,
	createEmptyTimePickerDraft,
	formatTimePickerValue,
	getRequiredSegments,
	getSegmentLabel,
	isSegmentValueEmpty,
	isTimeOutOfRange,
	isValidTimePickerValue,
	normalizeSegmentNumberInput,
	normalizeTimePickerValue,
	toDraftFromTimeValue,
	type TimePickerDraft,
	type TimePickerEditableSegmentType,
	type TimePickerGranularity,
	type TimePickerHourCycle,
	type TimePickerTimeValue
} from './time-utils.js';

export type TimeSelectionStateOptions = {
	/** Reactive getter for the bindable `value` prop (`undefined` when uncontrolled). */
	value: () => TimePickerTimeValue | null | undefined;
	/** Getter for the `defaultValue` prop. Read once, untracked, during initialization. */
	defaultValue: () => TimePickerTimeValue | null | undefined;
	/** Writes the committed value back to the bindable `value` prop. */
	writeValue: (next: TimePickerTimeValue | null) => void;
	/** `onChange` callback invoked when the committed value changes through interaction. */
	onChange: (next: TimePickerTimeValue | null) => void;
	/** Reactive getter for the `minValue` prop. */
	minValue: () => TimePickerTimeValue | undefined;
	/** Reactive getter for the `maxValue` prop. */
	maxValue: () => TimePickerTimeValue | undefined;
	/** Reactive getter for the `hourCycle` prop; `undefined` resolves from the locale. */
	hourCycle: () => TimePickerHourCycle | undefined;
	/** Reactive getter for the `granularity` prop. */
	granularity: () => TimePickerGranularity;
	/** Reactive getter for the `placeholderValue` prop. Only the wheel reads it. */
	placeholderValue: () => TimePickerTimeValue | undefined;
	/** Reactive getter for the `hourStep` prop. */
	hourStep: () => number;
	/** Reactive getter for the `minuteStep` prop. */
	minuteStep: () => number;
	/** Reactive getter for the `secondStep` prop. */
	secondStep: () => number;
	/**
	 * Whether user-driven mutations are currently allowed.
	 * Clock passes `!disabled`; TimePicker passes `!disabled && !readonly`.
	 */
	isEditable: () => boolean;
	/**
	 * Called right before a single segment is mutated via `setSegmentValue`.
	 * TimePicker uses it to invalidate the pending multi-digit typing buffer for
	 * that segment (`typeSegmentDigit` re-seeds it explicitly afterwards).
	 */
	onBeforeSegmentMutation?: (type: TimePickerEditableSegmentType) => void;
	/**
	 * Called whenever the whole draft is replaced (external value sync,
	 * hourCycle-change rebuild, or imperative `setValue`). TimePicker uses it to
	 * clear its multi-digit typing buffer.
	 */
	onDraftReplaced?: () => void;
};

export type TimeSelectionState = {
	/** Resolved locale (LocaleProvider context, falling back to the system locale). */
	readonly locale: string;
	/** Resolved hour cycle (explicit prop, falling back to the locale's cycle). */
	readonly hourCycle: TimePickerHourCycle;
	/** The committed value (`null` while the draft is empty or not committeable). */
	readonly value: TimePickerTimeValue | null;
	/** The current segment draft (reactive object; owned by this state). */
	readonly draft: TimePickerDraft;
	/**
	 * `true` when the draft has at least one filled segment but cannot be
	 * committed (incomplete, malformed, or out of the min/max range).
	 */
	readonly isInvalidDraft: boolean;
	getSegmentValue: (type: TimePickerEditableSegmentType) => string;
	/**
	 * Writes one segment and commits. Typing keeps the time as typed: a time out of min/max is
	 * invalid and publishes no value. A step (arrow, Home, End) passes `clamp: true` and holds the
	 * draft inside min/max.
	 */
	setSegmentValue: (
		type: TimePickerEditableSegmentType,
		nextValue: string,
		options?: { clamp?: boolean }
	) => void;
	/** Re-commits the current draft (publishes `null` when it is not committeable). */
	commitDraft: () => void;
	/**
	 * Imperative setter: ignores invalid or out-of-range values, otherwise
	 * commits, rebuilds the draft, and emits `onChange`.
	 */
	setValue: (nextValue: TimePickerTimeValue | null) => void;
	/** Goes back to the first value, also when the state is not editable. */
	reset: () => void;
	getSelectedWheelValue: (type: TimePickerEditableSegmentType) => string | null;
	getSegmentLabel: (type: TimePickerEditableSegmentType) => string;
	/** What the wheel needs from the state (see `createWheelSelection`). */
	readonly wheel: TimeSelectionWheelSource;
};

/** The inside of a time selection that `createWheelSelection` builds the wheel on. */
export type TimeSelectionWheelSource = {
	readonly options: TimeSelectionStateOptions;
	readonly draft: TimePickerDraft;
	readonly hourCycle: TimePickerHourCycle;
	readonly locale: string;
	readonly minValue: TimePickerTimeValue | undefined;
	readonly maxValue: TimePickerTimeValue | undefined;
	writeSegmentValue: (type: TimePickerEditableSegmentType, nextValue: string) => void;
	commitDraft: () => void;
};

/**
 * Shared time-selection state used by both `Clock.Root` and `TimePicker.Root`.
 *
 * Owns the committed value (controlled/uncontrolled with bindable write-back),
 * the segment draft, the external value -> draft sync (including the rebuild
 * when the resolved hour cycle changes), and the locale/hourCycle resolution.
 * The min/max-aware wheel lives apart, in `createWheelSelection`: a time field
 * without a clock does not carry it. Must be called during component initialization
 * (it reads the locale context and creates an effect).
 *
 * Behavioral notes and deliberate per-component differences:
 *
 * - Range policy (shared): a value is never committed while out of the
 *   `minValue`/`maxValue` range. Draft commits publish `null` when the
 *   candidate is out of range, and the draft keeps what the user typed (invalid); the
 *   imperative `setValue` ignores out-of-range values entirely (TimePicker's historical
 *   policy, now applied to both). An externally provided value (controlled `value` prop or
 *   `defaultValue`) that is malformed becomes `null`. One that is well formed but out of
 *   range is shown in the draft and is invalid, but it is never erased from the binding and
 *   it never calls `onChange`.
 * - Wheel selection (`createWheelSelection`) is the one path that adjusts
 *   rather than rejects: a wheel option is offered whenever *some* in-range time still fits it, and picking
 *   it clamps the less significant segments onto the boundary (hour `17` under
 *   a `17:00` max commits `17:00`, not `null`). Without this the boundary hour
 *   was unreachable unless the minute already happened to be low enough.
 * - `isEditable` differs: TimePicker also blocks mutations while `readonly`;
 *   Clock has no readonly concept and only checks `disabled`.
 * - TimePicker layers a multi-digit typing buffer on top of this state via the
 *   `onBeforeSegmentMutation`/`onDraftReplaced` hooks; Clock does not use them.
 */
export function createTimeSelectionState(options: TimeSelectionStateOptions): TimeSelectionState {
	const localeContext = useLocaleContextOptional();
	const localeStore = localeContext?.locale;
	const localeFromContext = localeStore ? fromStore(localeStore) : undefined;
	const systemLocale = getSystemLocale();
	const resolvedLocale = $derived(localeFromContext?.current ?? systemLocale);
	const resolvedHourCycle = $derived.by<TimePickerHourCycle>(() => {
		const explicitCycle = options.hourCycle();
		if (explicitCycle) return explicitCycle;
		const localeCycle = getDateTimeFormat(resolvedLocale, {
			hour: 'numeric'
		}).resolvedOptions().hourCycle;
		return localeCycle === 'h11' || localeCycle === 'h12' ? 12 : 24;
	});

	const normalizedMinValue = $derived.by(() => {
		const minValue = options.minValue();
		return isValidTimePickerValue(minValue) ? normalizeTimePickerValue(minValue) : undefined;
	});
	const normalizedMaxValue = $derived.by(() => {
		const maxValue = options.maxValue();
		return isValidTimePickerValue(maxValue) ? normalizeTimePickerValue(maxValue) : undefined;
	});

	/**
	 * Reads an externally provided value (controlled prop / defaultValue). A malformed value is
	 * `null`. A well formed one is canonicalized to the padded `HH:mm(:ss)` form (`9:30` →
	 * `09:30`): `value` is that time when it is inside the limits, and `held` is that time when
	 * it is outside them. A held time is shown and invalid, but it is never committed.
	 */
	function readExternalValue(raw: unknown): {
		value: TimePickerTimeValue | null;
		held: TimePickerTimeValue | null;
	} {
		if (!isValidTimePickerValue(raw)) return { value: null, held: null };
		const normalized = normalizeTimePickerValue(raw);
		if (
			isTimeOutOfRange(normalized, normalizedMinValue, normalizedMaxValue, options.granularity())
		) {
			return { value: null, held: normalized };
		}
		return { value: normalized, held: null };
	}

	const initialValueProp = untrack(() => options.value());
	const initialRawValue = untrack(() =>
		initialValueProp === undefined ? options.defaultValue() : initialValueProp
	);
	const initialExternal = untrack(() => readExternalValue(initialRawValue));
	const initialPropValue = initialExternal.value;
	const initialHourCycle = untrack(() => resolvedHourCycle);

	let valueInternal = $state<TimePickerTimeValue | null>(initialPropValue);
	let lastPublishedValue = $state<TimePickerTimeValue | null>(initialPropValue);
	// The out-of-range time of the application that the draft shows, if any.
	let lastHeldValue: TimePickerTimeValue | null = initialExternal.held;
	const initialShown = initialPropValue ?? initialExternal.held;
	let segmentDraft = $state<TimePickerDraft>(
		initialShown
			? toDraftFromTimeValue(initialShown, initialHourCycle)
			: createEmptyTimePickerDraft()
	);
	let lastDraftHourCycle = initialHourCycle;
	// The value before the last report, until the parent answers it.
	let valueBeforeReport: TimePickerTimeValue | null | undefined;

	// A time of the application that is outside the limits stays in its binding. The one of
	// `defaultValue` goes there too, or the effect below reads an empty value and clears the draft.
	if (
		initialValueProp === undefined ||
		(!initialExternal.held && initialValueProp !== initialPropValue)
	) {
		options.writeValue(initialShown);
	}

	$effect(() => {
		const rawValue = options.value();
		const { value: nextValue, held: nextHeld } = readExternalValue(rawValue);
		const nextHourCycle = resolvedHourCycle;
		const didHourCycleChange = nextHourCycle !== lastDraftHourCycle;
		lastDraftHourCycle = nextHourCycle;
		const isRefusal = nextHeld === null && nextValue === valueBeforeReport;
		valueBeforeReport = undefined;
		if (nextValue === lastPublishedValue && nextHeld === lastHeldValue) {
			// Keep the binding canonical (same policy as mount): when the prop is
			// set to a valid but unpadded value whose normalized form is already
			// committed (`9:30` while `09:30` is current), rewrite it padded.
			if (
				typeof rawValue === 'string' &&
				nextValue !== null &&
				rawValue !== nextValue &&
				isValidTimePickerValue(rawValue)
			) {
				options.writeValue(nextValue);
			}
			const shown = lastPublishedValue ?? lastHeldValue;
			if (didHourCycleChange && shown) {
				segmentDraft = toDraftFromTimeValue(shown, nextHourCycle);
				options.onDraftReplaced?.();
			}
			return;
		}
		publishCommittedValue(nextValue, false, nextHeld !== null);
		lastHeldValue = nextHeld;
		const shown = nextValue ?? nextHeld;
		segmentDraft = shown
			? toDraftFromTimeValue(shown, nextHourCycle)
			: createEmptyTimePickerDraft();
		// After a refusal the typed digits stay, thus the user can still type a longer number.
		if (!isRefusal) options.onDraftReplaced?.();
	});

	const isInvalidDraft = $derived.by(() => {
		const granularity = options.granularity();
		const required = getRequiredSegments(granularity, resolvedHourCycle);
		const hasAnyValue = required.some((type) => !isSegmentValueEmpty(getSegmentValue(type)));
		if (!hasAnyValue) return false;
		const parts = buildTimePartsFromDraft(segmentDraft, granularity, resolvedHourCycle);
		if (!parts) return true;
		const candidate = formatTimePickerValue(parts, granularity);
		return isTimeOutOfRange(candidate, normalizedMinValue, normalizedMaxValue, granularity);
	});

	function publishCommittedValue(
		nextValue: TimePickerTimeValue | null,
		emitChange: boolean,
		keepBinding = false
	): boolean {
		const valueProp = options.value();
		const bindableValue = valueProp === undefined ? valueInternal : valueProp;
		const normalizedBindableValue = isValidTimePickerValue(bindableValue) ? bindableValue : null;
		const didInternalChange = valueInternal !== nextValue;
		// `keepBinding`: the application holds a time outside the limits, and the binding keeps it.
		const didBindableChange = !keepBinding && normalizedBindableValue !== nextValue;
		if (!keepBinding) lastHeldValue = null;
		if (!didInternalChange && !didBindableChange) return false;

		if (emitChange && didInternalChange) valueBeforeReport = valueInternal;
		valueInternal = nextValue;
		lastPublishedValue = nextValue;
		if (didBindableChange) {
			options.writeValue(nextValue);
		}
		if (emitChange && didInternalChange) {
			options.onChange(nextValue);
		}
		return true;
	}

	function getSegmentValue(type: TimePickerEditableSegmentType): string {
		if (type === 'hour') return segmentDraft.hour;
		if (type === 'minute') return segmentDraft.minute;
		if (type === 'second') return segmentDraft.second;
		return segmentDraft.dayPeriod;
	}

	function setSegmentValue(
		type: TimePickerEditableSegmentType,
		nextValue: string,
		{ clamp = false }: { clamp?: boolean } = {}
	) {
		if (!options.isEditable()) return;
		writeSegmentValue(type, nextValue);
		if (clamp) clampDraftToRange();
		commitFromDraft();
	}

	/**
	 * Holds a stepped draft inside `minValue`/`maxValue`: a complete time past the max becomes the
	 * max, and one before the min becomes the min. Typing never calls it, because the time that
	 * the user types stays as typed (and invalid) when it is out of the limits.
	 */
	function clampDraftToRange() {
		const granularity = options.granularity();
		const parts = buildTimePartsFromDraft(segmentDraft, granularity, resolvedHourCycle);
		if (!parts) return;

		const candidate = formatTimePickerValue(parts, granularity);
		let boundary: TimePickerTimeValue | undefined;
		if (isTimeOutOfRange(candidate, undefined, normalizedMaxValue, granularity)) {
			boundary = normalizedMaxValue;
		} else if (isTimeOutOfRange(candidate, normalizedMinValue, undefined, granularity)) {
			boundary = normalizedMinValue;
		}
		if (!boundary) return;

		segmentDraft = toDraftFromTimeValue(boundary, resolvedHourCycle);
	}

	/** Normalizes and writes a segment into the draft without committing it. */
	function writeSegmentValue(type: TimePickerEditableSegmentType, nextValue: string) {
		options.onBeforeSegmentMutation?.(type);
		if (type === 'dayPeriod') {
			const normalized = nextValue.trim().toUpperCase();
			if (normalized === '' || normalized === 'AM' || normalized === 'PM') {
				segmentDraft.dayPeriod = normalized;
			} else {
				segmentDraft.dayPeriod = '';
			}
		} else {
			const maxDigits = 2;
			let normalized = normalizeSegmentNumberInput(nextValue, maxDigits);
			if (normalized.length > 0) {
				const numeric = Number(normalized);
				if (type === 'hour') {
					if (resolvedHourCycle === 12) {
						normalized = String(clampToStep(numeric, Math.max(1, options.hourStep()), 1, 12));
					} else {
						normalized = String(clampToStep(numeric, Math.max(1, options.hourStep()), 0, 23));
					}
				}
				if (type === 'minute') {
					normalized = String(clampToStep(numeric, Math.max(1, options.minuteStep()), 0, 59));
				}
				if (type === 'second') {
					normalized = String(clampToStep(numeric, Math.max(1, options.secondStep()), 0, 59));
				}
			}

			if (type === 'hour') segmentDraft.hour = normalized;
			if (type === 'minute') segmentDraft.minute = normalized;
			if (type === 'second') segmentDraft.second = normalized;

			if (resolvedHourCycle === 12 && isSegmentValueEmpty(segmentDraft.dayPeriod)) {
				segmentDraft.dayPeriod = 'AM';
			}
		}
	}

	function commitFromDraft() {
		const granularity = options.granularity();
		const nextParts = buildTimePartsFromDraft(segmentDraft, granularity, resolvedHourCycle);
		if (!nextParts) {
			publishCommittedValue(null, true);
			return;
		}

		const candidateValue = formatTimePickerValue(nextParts, granularity);
		if (isTimeOutOfRange(candidateValue, normalizedMinValue, normalizedMaxValue, granularity)) {
			publishCommittedValue(null, true);
			return;
		}

		publishCommittedValue(candidateValue, true);
	}

	function setValue(nextValue: TimePickerTimeValue | null) {
		if (!options.isEditable()) return;
		if (nextValue !== null && !isValidTimePickerValue(nextValue)) return;
		const normalized = nextValue === null ? null : normalizeTimePickerValue(nextValue);
		if (
			normalized &&
			isTimeOutOfRange(normalized, normalizedMinValue, normalizedMaxValue, options.granularity())
		) {
			return;
		}

		replaceValue(normalized);
	}

	function replaceValue(nextValue: TimePickerTimeValue | null) {
		publishCommittedValue(nextValue, true);
		segmentDraft = nextValue
			? toDraftFromTimeValue(nextValue, resolvedHourCycle)
			: createEmptyTimePickerDraft();
		options.onDraftReplaced?.();
	}

	function reset() {
		const { value, held } = readExternalValue(initialRawValue);
		if (!held) {
			replaceValue(value);
			return;
		}
		const isShown = held === lastHeldValue;
		publishCommittedValue(null, false, true);
		lastHeldValue = held;
		segmentDraft = toDraftFromTimeValue(held, resolvedHourCycle);
		options.onDraftReplaced?.();
		if (isShown) return;
		// `onChange` too: a page that controls the value has no other way to get its time back.
		options.writeValue(held);
		options.onChange(held);
	}

	function getSelectedWheelValue(type: TimePickerEditableSegmentType): string | null {
		const selected = getSegmentValue(type);
		return selected.trim().length > 0 ? selected : null;
	}

	function getSegmentLabelByType(type: TimePickerEditableSegmentType): string {
		return getSegmentLabel(type, resolvedLocale);
	}

	return {
		get locale() {
			return resolvedLocale;
		},
		get hourCycle() {
			return resolvedHourCycle;
		},
		get value() {
			return valueInternal;
		},
		get draft() {
			return segmentDraft;
		},
		get isInvalidDraft() {
			return isInvalidDraft;
		},
		reset,
		getSegmentValue,
		setSegmentValue,
		commitDraft: commitFromDraft,
		setValue,
		getSelectedWheelValue,
		getSegmentLabel: getSegmentLabelByType,
		wheel: {
			options,
			get draft() {
				return segmentDraft;
			},
			get hourCycle() {
				return resolvedHourCycle;
			},
			get locale() {
				return resolvedLocale;
			},
			get minValue() {
				return normalizedMinValue;
			},
			get maxValue() {
				return normalizedMaxValue;
			},
			writeSegmentValue,
			commitDraft: commitFromDraft
		}
	};
}
