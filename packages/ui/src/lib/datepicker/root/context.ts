import type { FieldControl } from '../../primitives/field-context.js';
import { getContext, setContext } from 'svelte';
import type {
	DatePickerDateValue,
	DatePickerEditableSegmentType,
	DatePickerSegmentPart,
	DatePickerSegmentType
} from './date-utils.js';
import type { PopoverChangeReason, PopoverOpenChangeDetails } from '../../popover/root/context.js';

const KEY = Symbol('date-picker');

export type DatePickerOpenChangeReason = PopoverChangeReason;

export type DatePickerOpenChangeDetails = PopoverOpenChangeDetails;

export type DatePickerContext = {
	id: string;
	/** The `Field.Root` around the control. */
	field: FieldControl | undefined;
	isDisabled: boolean;
	isReadOnly: boolean;
	isRequired: boolean;
	/** The press of a finger on the input opens the panel. False while the picker is not editable. */
	opensOnTouch: boolean;
	open: boolean;
	focusVisible: boolean;
	focusWithin: boolean;
	isInvalidDraft: boolean;
	/** True when the segments spell a full date that the picker rejects (not a date still in typing). */
	isRejectedDraft: boolean;
	activeSegment: Exclude<DatePickerSegmentType, 'literal'> | null;
	value: DatePickerDateValue | null;
	locale: string;
	/** Normalized (valid) `minValue`, propagated to the embedded calendar. */
	minValue: DatePickerDateValue | undefined;
	/** Normalized (valid) `maxValue`, propagated to the embedded calendar. */
	maxValue: DatePickerDateValue | undefined;
	triggerRef: HTMLElement | null;
	setTriggerRef: (element: HTMLElement | null) => void;
	/** The element of the input. The popover hangs from it. */
	inputRef: HTMLElement | null;
	setInputRef: (element: HTMLElement | null) => void;
	setFocusVisible: (visible: boolean) => void;
	syncFocusWithin: () => void;
	setActiveSegment: (segment: Exclude<DatePickerSegmentType, 'literal'> | null) => void;
	openPopover: (reason?: DatePickerOpenChangeReason, event?: Event) => void;
	closePopover: (reason?: DatePickerOpenChangeReason, event?: Event) => void;
	togglePopover: (reason?: DatePickerOpenChangeReason, event?: Event) => void;
	onOpenChange: (open: boolean, details: DatePickerOpenChangeDetails) => void;
	setValue: (nextValue: DatePickerDateValue, source?: 'calendar' | 'input') => void;
	typeSegmentDigit: (type: Exclude<DatePickerSegmentType, 'literal'>, digit: string) => boolean;
	adjustSegmentValue: (type: Exclude<DatePickerSegmentType, 'literal'>, step: number) => void;
	isDateOutOfRange: (value: DatePickerDateValue) => boolean;
	isDateUnavailable: (value: DatePickerDateValue) => boolean;
	getSegments: () => DatePickerSegmentPart[];
	getSegmentValue: (type: Exclude<DatePickerSegmentType, 'literal'>) => string;
	setSegmentValue: (type: Exclude<DatePickerSegmentType, 'literal'>, nextValue: string) => void;
	getSegmentValueMax: (type: Exclude<DatePickerSegmentType, 'literal'>) => number;
	getSegmentLabel: (type: DatePickerEditableSegmentType) => string;
	registerSegmentRef: (type: DatePickerEditableSegmentType, element: HTMLElement | null) => void;
	focusNextPlaceholderOrLastSegment: () => boolean;
	focusNextSegment: (type: DatePickerEditableSegmentType) => boolean;
	focusPreviousSegment: (type: DatePickerEditableSegmentType) => boolean;
	focusFirstSegment: () => boolean;
	focusLastSegment: () => boolean;
};

export function setDatePickerContext(context: DatePickerContext) {
	setContext(KEY, context);
}

export function getDatePickerContext(): DatePickerContext | undefined {
	return getContext<DatePickerContext | undefined>(KEY);
}

export function useDatePickerContext(): DatePickerContext {
	const context = getDatePickerContext();
	if (!context) {
		throw new Error('DatePicker components must be used within DatePicker.Root.');
	}
	return context;
}

export type { DatePickerSegmentPart, DatePickerSegmentType };
