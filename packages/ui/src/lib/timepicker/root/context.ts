import type { FieldControl } from '../../primitives/field-context.js';
import { getContext, setContext } from 'svelte';
import type {
	TimePickerEditableSegmentType,
	TimePickerGranularity,
	TimePickerHourCycle,
	TimePickerSegmentPart,
	TimePickerSegmentType,
	TimePickerTimeValue
} from './time-utils.js';
import type { PopoverChangeReason, PopoverOpenChangeDetails } from '../../popover/root/context.js';
import type { TimeSelectionState } from '../../clock/root/create-time-selection-state.svelte.js';
import type { WheelSelection } from '../../clock/root/wheel-selection.js';

const KEY = Symbol('time-picker');

export type TimePickerOpenChangeReason = PopoverChangeReason;
export type TimePickerOpenChangeDetails = PopoverOpenChangeDetails;

export type TimePickerContext = {
	id: string;
	/** The `Field.Root` around the control. */
	field: FieldControl | undefined;
	isDisabled: boolean;
	isReadOnly: boolean;
	isRequired: boolean;
	/** The press of a finger on the input opens the panel. False while the picker is not editable. */
	opensOnTouch: boolean;
	granularity: TimePickerGranularity;
	hourCycle: TimePickerHourCycle;
	open: boolean;
	focusVisible: boolean;
	focusWithin: boolean;
	isInvalidDraft: boolean;
	value: TimePickerTimeValue | null;
	locale: string;
	triggerRef: HTMLElement | null;
	activeSegment: Exclude<TimePickerSegmentType, 'literal'> | null;
	setTriggerRef: (element: HTMLElement | null) => void;
	/** The element of the input. The popover hangs from it. */
	inputRef: HTMLElement | null;
	setInputRef: (element: HTMLElement | null) => void;
	setFocusVisible: (visible: boolean) => void;
	syncFocusWithin: () => void;
	setActiveSegment: (segment: Exclude<TimePickerSegmentType, 'literal'> | null) => void;
	openPopover: (reason?: TimePickerOpenChangeReason, event?: Event) => void;
	closePopover: (reason?: TimePickerOpenChangeReason, event?: Event) => void;
	togglePopover: (reason?: TimePickerOpenChangeReason, event?: Event) => void;
	onOpenChange: (open: boolean, details: TimePickerOpenChangeDetails) => void;
	setValue: (nextValue: TimePickerTimeValue | null) => void;
	getSegments: () => TimePickerSegmentPart[];
	getSegmentValue: (type: Exclude<TimePickerSegmentType, 'literal'>) => string;
	setSegmentValue: (
		type: Exclude<TimePickerSegmentType, 'literal'>,
		nextValue: string,
		/** `clamp` holds the time inside `minValue` and `maxValue`: a step does, typing does not. */
		options?: { clamp?: boolean }
	) => void;
	typeSegmentDigit: (type: Exclude<TimePickerSegmentType, 'literal'>, digit: string) => boolean;
	adjustSegmentValue: (type: Exclude<TimePickerSegmentType, 'literal'>, step: number) => void;
	getSegmentLabel: (type: TimePickerEditableSegmentType) => string;
	registerSegmentRef: (type: TimePickerEditableSegmentType, element: HTMLElement | null) => void;
	focusNextPlaceholderOrLastSegment: () => boolean;
	focusNextSegment: (type: TimePickerEditableSegmentType) => boolean;
	focusPreviousSegment: (type: TimePickerEditableSegmentType) => boolean;
	focusFirstSegment: () => boolean;
	focusLastSegment: () => boolean;
	/** Picks an option of a wheel. It works once a `TimePicker.Clock` is in the picker. */
	selectWheelValue: (type: TimePickerEditableSegmentType, value: string) => void;
	getSelectedWheelValue: (type: TimePickerEditableSegmentType) => string | null;
	/** The options of a wheel. Empty until a `TimePicker.Clock` is in the picker. */
	getWheelOptions: (
		type: TimePickerEditableSegmentType
	) => Array<{ value: string; label: string; disabled: boolean }>;
	/**
	 * Builds the wheel of the picker once, with `create`, and returns it. `TimePicker.Clock`
	 * calls it: a field without a clock does not carry the code of the wheel.
	 */
	installWheel: (create: (selection: TimeSelectionState) => WheelSelection) => WheelSelection;
};

export function setTimePickerContext(context: TimePickerContext) {
	setContext(KEY, context);
}

export function getTimePickerContext(): TimePickerContext | undefined {
	return getContext<TimePickerContext | undefined>(KEY);
}

export function useTimePickerContext(): TimePickerContext {
	const context = getTimePickerContext();
	if (!context) {
		throw new Error('TimePicker components must be used within TimePicker.Root.');
	}
	return context;
}

export type { TimePickerSegmentPart, TimePickerSegmentType, TimePickerEditableSegmentType };
