/* eslint-disable svelte/prefer-svelte-reactivity --
   The open values are a new set on each change, in a signal; the items are tracked by
   `itemsVersion` and by their entries. */
import { getContext, setContext } from 'svelte';
import { asCommand } from '../../internal/as-command.js';

export type AccordionValue = string | number;
export type AccordionSelectionMode = 'single' | 'multiple';
export type AccordionOrientation = 'horizontal' | 'vertical';

// A registered item. `isDisabled` is a signal of its own: an item that registers or changes does
// not make the parts of the other items render again.
class AccordionItemEntry {
	isDisabled = $state(false);
	element: HTMLButtonElement | null | undefined;
}

export type CreateAccordionContextOptions = {
	instanceId: string;
	initialValue?: AccordionValue[];
	isControlled?: boolean;
	selectionMode?: AccordionSelectionMode;
	isDisabled?: boolean;
	orientation?: AccordionOrientation;
	disallowEmptySelection?: boolean;
	loop?: boolean;
	onValueChange?: (value: AccordionValue[]) => void;
};

export type AccordionContext = {
	instanceId: string;
	selectionMode: AccordionSelectionMode;
	isDisabled: boolean;
	orientation: AccordionOrientation;
	disallowEmptySelection: boolean;
	loop: boolean;
	openValues: Set<AccordionValue>;
	focusedValue: AccordionValue | null;
	getTriggerId: (value: AccordionValue) => string;
	getPanelId: (value: AccordionValue) => string;
	registerItem: (
		value: AccordionValue,
		options: { isDisabled?: boolean; element?: HTMLButtonElement | null }
	) => void;
	unregisterItem: (value: AccordionValue) => void;
	setSelectionMode: (mode: AccordionSelectionMode) => void;
	setDisabled: (disabled: boolean) => void;
	setOrientation: (orientation: AccordionOrientation) => void;
	setDisallowEmptySelection: (disallow: boolean) => void;
	setLoop: (loop: boolean) => void;
	setOpenValues: (values?: AccordionValue[]) => void;
	toggleValue: (value: AccordionValue) => boolean | null;
	setFocusedValue: (value: AccordionValue | null) => void;
	focusValue: (value: AccordionValue) => void;
	setFocusVisible: (visible: boolean) => void;
	isOpen: (value: AccordionValue) => boolean;
	isFocused: (value: AccordionValue) => boolean;
	isFocusVisible: (value: AccordionValue) => boolean;
	isItemDisabled: (value: AccordionValue) => boolean;
	getEnabledValues: () => AccordionValue[];
	getNextEnabledValue: (current: AccordionValue | null, direction: 1 | -1) => AccordionValue | null;
	getFirstEnabledValue: () => AccordionValue | null;
	getLastEnabledValue: () => AccordionValue | null;
};

const ACCORDION_CONTEXT_KEY = Symbol('accordion');

function normalizeIdSegment(value: AccordionValue) {
	return `${typeof value}-${encodeURIComponent(String(value)).replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

const valuesMatch: (left: AccordionValue, right: AccordionValue) => boolean = Object.is;

function includes(values: AccordionValue[], value: AccordionValue) {
	return values.some((candidate) => valuesMatch(candidate, value));
}

// The open values as a set: a single accordion keeps one, the first in the order of the items
// (then the first unknown one).
function normalizeValues(
	values: AccordionValue[] = [],
	selectionMode: AccordionSelectionMode,
	order: AccordionValue[] = []
): Set<AccordionValue> {
	if (selectionMode === 'multiple') return new Set(values);
	const first =
		order.find((value) => includes(values, value)) ??
		values.find((value) => !includes(order, value));
	return new Set(first === undefined ? [] : [first]);
}

// The open values in the order of the items, then the unknown ones.
function valuesToArray(values: Set<AccordionValue>, order: AccordionValue[]): AccordionValue[] {
	return [
		...order.filter((value) => values.has(value)),
		...Array.from(values).filter((value) => !includes(order, value))
	];
}

export function createAccordionContext(options: CreateAccordionContextOptions): AccordionContext {
	const isControlled = options.isControlled ?? false;
	let selectionMode = $state(options.selectionMode ?? 'single');
	let isDisabled = $state(options.isDisabled ?? false);
	let orientation = $state(options.orientation ?? 'vertical');
	let disallowEmptySelection = $state(options.disallowEmptySelection ?? false);
	let loop = $state(options.loop ?? true);
	// Always replaced wholesale (never mutated in place), so a plain Set inside
	// a $state container gives fine-grained invalidation on reassignment.
	let openValues = $state(normalizeValues(options.initialValue, options.selectionMode ?? 'single'));
	let focusedValue = $state<AccordionValue | null>(null);
	let focusVisible = $state(false);

	// A plain map and array, and a signal that counts the items that come and go: the reactive
	// collections of Svelte cost their code in the bundle, and a `$state` array is a deep proxy.
	const items = new Map<AccordionValue, AccordionItemEntry>();
	const itemOrder: AccordionValue[] = [];
	let itemsVersion = $state(0);

	// A reader of a missing item follows `itemsVersion`, for when it registers; a reader of a
	// registered one follows its entry.
	function readItem(value: AccordionValue) {
		const item = items.get(value);
		if (item === undefined) void itemsVersion;
		return item;
	}

	function getTriggerId(value: AccordionValue) {
		return `${options.instanceId}-trigger-${normalizeIdSegment(value)}`;
	}

	function getPanelId(value: AccordionValue) {
		return `${options.instanceId}-panel-${normalizeIdSegment(value)}`;
	}

	function isItemDisabled(value: AccordionValue) {
		return isDisabled || Boolean(readItem(value)?.isDisabled);
	}

	// The registered values in document order (by their triggers), then the ones not in the
	// document.
	function getOrderedValues() {
		void itemsVersion;
		const element = (value: AccordionValue) => items.get(value)?.element;
		const connected = itemOrder.filter((value) => element(value)?.isConnected);
		connected.sort((left, right) =>
			element(left)!.compareDocumentPosition(element(right)!) & Node.DOCUMENT_POSITION_FOLLOWING
				? -1
				: 1
		);
		return [...connected, ...itemOrder.filter((value) => !element(value)?.isConnected)];
	}

	function getEnabledValues() {
		return getOrderedValues().filter((value) => !isItemDisabled(value));
	}

	function getFirstEnabledValue() {
		return getEnabledValues()[0] ?? null;
	}

	function getLastEnabledValue() {
		return getEnabledValues().at(-1) ?? null;
	}

	function getNextEnabledValue(current: AccordionValue | null, direction: 1 | -1) {
		const enabledValues = getEnabledValues();
		const count = enabledValues.length;
		const index =
			current === null ? -1 : enabledValues.findIndex((value) => valuesMatch(value, current));
		if (index < 0) return enabledValues[direction === 1 ? 0 : count - 1] ?? null;
		let next = index + direction;
		if (next < 0 || next >= count) next = loop ? (next + count) % count : index;
		return enabledValues[next] ?? null;
	}

	// The first enabled value after `value`, going round.
	function getFallbackValueAfter(value: AccordionValue) {
		const orderedValues = getOrderedValues();
		const index = orderedValues.findIndex((itemValue) => valuesMatch(itemValue, value));
		if (index < 0) return getFirstEnabledValue();
		for (let offset = 1; offset <= orderedValues.length; offset += 1) {
			const candidate = orderedValues[(index + offset) % orderedValues.length]!;
			if (!isItemDisabled(candidate)) return candidate;
		}
		return null;
	}

	function setOpen(nextValues: Set<AccordionValue>, notify = true) {
		const normalizedValues = normalizeValues(Array.from(nextValues), selectionMode, itemOrder);
		const previousValue = valuesToArray(openValues, itemOrder);
		const nextValue = valuesToArray(normalizedValues, itemOrder);
		if (
			previousValue.length === nextValue.length &&
			previousValue.every((value, index) => valuesMatch(value, nextValue[index]!))
		) {
			return false;
		}

		// Controlled mode: request the change and let the parent apply it via props.
		if (!isControlled || !notify) openValues = normalizedValues;
		if (notify) options.onValueChange?.(nextValue);
		return true;
	}

	function reconcileOpen(changedValue?: AccordionValue, notify?: boolean) {
		if (isControlled) return;

		// Built only when something changes: every item registers through here at mount, and a
		// new set per registration was most of the cost of a closed accordion.
		let nextValues: Set<AccordionValue> | null = null;
		let removedValue: AccordionValue | undefined;

		for (const openValue of openValues) {
			const registeredItem = items.get(openValue);
			if (
				registeredItem?.isDisabled ||
				(registeredItem === undefined && changedValue === openValue)
			) {
				(nextValues ??= new Set(openValues)).delete(openValue);
				removedValue = openValue;
			}
		}

		if (disallowEmptySelection && (nextValues ?? openValues).size === 0) {
			const fallbackValue =
				removedValue === undefined ? getFirstEnabledValue() : getFallbackValueAfter(removedValue);
			if (fallbackValue !== null) {
				(nextValues ??= new Set(openValues)).add(fallbackValue);
			}
		}

		if (nextValues) setOpen(nextValues, notify);
	}

	function registerItem(
		value: AccordionValue,
		registerOptions: { isDisabled?: boolean; element?: HTMLButtonElement | null } = {}
	) {
		const existingItem = items.get(value);
		const nextDisabled = Boolean(registerOptions.isDisabled);
		const item = existingItem ?? new AccordionItemEntry();
		item.element = registerOptions.element;

		// A second registration that only adds the element (the trigger does it once mounted)
		// changes nothing a reader tracks: the readers do not run again.
		if (existingItem && existingItem.isDisabled === nextDisabled) return;

		item.isDisabled = nextDisabled;
		if (!existingItem) {
			items.set(value, item);
			itemOrder.push(value);
			itemsVersion += 1;
		}

		if (isFocused(value) && isItemDisabled(value)) {
			focusedValue = null;
			focusVisible = false;
		}

		reconcileOpen(value, !!existingItem);
	}

	function unregisterItem(value: AccordionValue) {
		const item = items.get(value);
		if (!item) return;
		items.delete(value);
		// The readers of the entry read `false` from now on, as for a missing item.
		item.isDisabled = false;
		itemsVersion += 1;
		itemOrder.splice(
			itemOrder.findIndex((itemValue) => valuesMatch(itemValue, value)),
			1
		);
		if (isFocused(value)) focusedValue = null;
		reconcileOpen(value);
	}

	function setSelectionMode(mode: AccordionSelectionMode) {
		if (selectionMode === mode) return;
		selectionMode = mode;
		setOpen(openValues, !isControlled);
		reconcileOpen();
	}

	function setDisabled(disabled: boolean) {
		if (isDisabled === disabled) return;
		isDisabled = disabled;
		if (disabled) {
			focusedValue = null;
			focusVisible = false;
		}
	}

	function setDisallowEmptySelection(disallow: boolean) {
		if (disallowEmptySelection === disallow) return;
		disallowEmptySelection = disallow;
		reconcileOpen();
	}

	function setOpenValues(values?: AccordionValue[]) {
		setOpen(normalizeValues(values, selectionMode, itemOrder), false);
		reconcileOpen(undefined, false);
	}

	function toggleValue(value: AccordionValue): boolean | null {
		if (isItemDisabled(value)) return null;

		const isValueOpen = openValues.has(value);
		// A single accordion opens only `value`.
		const nextValues = new Set(selectionMode === 'single' ? [] : openValues);

		if (isValueOpen) {
			if (disallowEmptySelection && openValues.size === 1) return null;
			// Closing the open value of a single accordion leaves it empty.
			nextValues.delete(value);
		} else {
			nextValues.add(value);
		}

		return setOpen(nextValues) ? !isValueOpen : null;
	}

	function focusValue(value: AccordionValue) {
		if (isItemDisabled(value)) return;
		focusedValue = value;
		items.get(value)?.element?.focus();
	}

	function isFocused(value: AccordionValue) {
		return focusedValue !== null && valuesMatch(focusedValue, value);
	}

	// The setters that only write a signal need no check: a signal ignores the same value.
	return {
		instanceId: options.instanceId,
		get selectionMode() {
			return selectionMode;
		},
		get isDisabled() {
			return isDisabled;
		},
		get orientation() {
			return orientation;
		},
		get disallowEmptySelection() {
			return disallowEmptySelection;
		},
		get loop() {
			return loop;
		},
		get openValues() {
			return openValues;
		},
		get focusedValue() {
			return focusedValue;
		},
		getTriggerId,
		getPanelId,
		registerItem: asCommand(registerItem),
		unregisterItem: asCommand(unregisterItem),
		setSelectionMode: asCommand(setSelectionMode),
		setDisabled: asCommand(setDisabled),
		setOrientation: (next) => (orientation = next),
		setDisallowEmptySelection: asCommand(setDisallowEmptySelection),
		setLoop: (next) => (loop = next),
		setOpenValues: asCommand(setOpenValues),
		toggleValue: asCommand(toggleValue),
		setFocusedValue: (value) => (focusedValue = value),
		focusValue: asCommand(focusValue),
		setFocusVisible: (visible) => (focusVisible = visible),
		isOpen: (value) => openValues.has(value),
		isFocused,
		isFocusVisible: (value) => focusVisible && isFocused(value),
		isItemDisabled,
		getEnabledValues,
		getNextEnabledValue,
		getFirstEnabledValue,
		getLastEnabledValue
	};
}

export function setAccordionContext(context: AccordionContext) {
	setContext(ACCORDION_CONTEXT_KEY, context);
	return context;
}

export function getAccordionContext() {
	return getContext<AccordionContext | undefined>(ACCORDION_CONTEXT_KEY);
}

export function useAccordionContext() {
	const context = getAccordionContext();
	if (!context) {
		throw new Error('Accordion parts must be used inside `Accordion.Root`.');
	}
	return context;
}
