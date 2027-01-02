import { getContext, setContext, untrack } from 'svelte';
import { GroupOptions } from '../../primitives/group-options.svelte.js';
import { asCommand } from '../../internal/as-command.js';
import { createGroupedToggle } from './grouped-toggle.svelte.js';

export type ToggleGroupValue = string | number;
export type ToggleGroupSelectionMode = 'single' | 'multiple';
export type ToggleGroupOrientation = 'horizontal' | 'vertical';

export type CreateToggleGroupContextOptions = {
	initialValue?: ToggleGroupValue[];
	selectionMode?: ToggleGroupSelectionMode;
	isDisabled?: boolean;
	orientation?: ToggleGroupOrientation;
	disallowEmptySelection?: boolean;
	onValueChange?: (value: ToggleGroupValue[]) => void;
};

export type ToggleGroupContext = {
	selectionMode: ToggleGroupSelectionMode;
	isDisabled: boolean;
	orientation: ToggleGroupOrientation;
	disallowEmptySelection: boolean;
	selectedValues: Set<ToggleGroupValue>;
	focusedValue: ToggleGroupValue | null;
	registerToggle: (
		value: ToggleGroupValue,
		options: { isDisabled?: boolean; element?: HTMLButtonElement | null; owner?: object }
	) => void;
	unregisterToggle: (value: ToggleGroupValue, owner?: object) => void;
	setLive: (live: boolean) => void;
	/** Takes the values of the removed toggles out of the selection, at the end of an update. */
	settle: () => void;
	setSelectionMode: (mode: ToggleGroupSelectionMode) => void;
	setDisabled: (disabled: boolean) => void;
	setOrientation: (orientation: ToggleGroupOrientation) => void;
	setDisallowEmptySelection: (disallow: boolean) => void;
	setSelectedValues: (value?: ToggleGroupValue[]) => void;
	toggleValue: (value: ToggleGroupValue) => boolean | null;
	setFocusedValue: (value: ToggleGroupValue | null) => void;
	focusValue: (value: ToggleGroupValue) => void;
	setFocusVisible: (visible: boolean) => void;
	isSelected: (value: ToggleGroupValue) => boolean;
	isFocused: (value: ToggleGroupValue) => boolean;
	isFocusVisible: (value: ToggleGroupValue) => boolean;
	isToggleDisabled: (value: ToggleGroupValue) => boolean;
	isRegisteredElement: (element: EventTarget | null) => boolean;
	getTabIndex: (value: ToggleGroupValue) => 0 | -1;
	getEnabledValues: () => ToggleGroupValue[];
	getNextEnabledValue: (
		current: ToggleGroupValue | null,
		direction: 1 | -1
	) => ToggleGroupValue | null;
	getFirstEnabledValue: () => ToggleGroupValue | null;
	getLastEnabledValue: () => ToggleGroupValue | null;
};

const TOGGLE_GROUP_CONTEXT_KEY = Symbol('toggle-group');
const GROUPED_TOGGLE_KEY = Symbol('toggle-group toggle');

function valuesMatch(left: ToggleGroupValue, right: ToggleGroupValue) {
	return Object.is(left, right);
}

function normalizeValues(
	values: ToggleGroupValue[] | undefined,
	selectionMode: ToggleGroupSelectionMode,
	order: ToggleGroupValue[] = []
) {
	// A plain set: the selection is replaced as a whole, never changed in place.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced as a whole, never changed in place.
	const normalized = new Set<ToggleGroupValue>();

	if (selectionMode === 'single') {
		const value = order.find((orderedValue) =>
			(values ?? []).some((candidate) => valuesMatch(candidate, orderedValue))
		);
		const fallbackValue = (values ?? []).find(
			(candidate) => !order.some((orderedValue) => valuesMatch(candidate, orderedValue))
		);

		if (value !== undefined) {
			normalized.add(value);
		} else if (fallbackValue !== undefined) {
			normalized.add(fallbackValue);
		}

		return normalized;
	}

	for (const value of values ?? []) {
		normalized.add(value);
	}
	return normalized;
}

export function valuesToArray(
	values: Set<ToggleGroupValue>,
	order: ToggleGroupValue[]
): ToggleGroupValue[] {
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch copy.
	const known = new Set(order);
	const orderedValues = order.filter((value) => values.has(value));
	for (const value of values) {
		if (!known.has(value)) orderedValues.push(value);
	}
	return orderedValues;
}

export function createToggleGroupContext(
	options: CreateToggleGroupContextOptions
): ToggleGroupContext {
	let selectionMode = $state(options.selectionMode ?? 'single');
	let isDisabled = $state(options.isDisabled ?? false);
	let orientation = $state(options.orientation ?? 'horizontal');
	let disallowEmptySelection = $state(options.disallowEmptySelection ?? false);
	// Always replaced wholesale (never mutated in place), so a plain Set inside
	// a $state container gives fine-grained invalidation on reassignment.
	let selectedValues = $state(
		normalizeValues(options.initialValue, options.selectionMode ?? 'single')
	);
	let focusedValue = $state<ToggleGroupValue | null>(null);
	let focusVisible = $state(false);
	// Whether the group is mounted and interactive. Plain `let`, not `$state`: nothing renders
	// from it, and the reads happen while toggles register and unregister, where a reactive
	// read would only add a dependency.
	let isLive = false;

	const toggles = new GroupOptions<ToggleGroupValue>(
		'Toggle.Root values must be unique within a ToggleGroup.Root.'
	);

	function readOrder(): ToggleGroupValue[] {
		return [...toggles.all.keys()];
	}

	function getEnabledValues() {
		return isDisabled ? [] : toggles.enabled;
	}

	function getFirstEnabledValue() {
		if (isDisabled) return null;
		return toggles.sorted.find((toggle) => !toggle.isDisabled)?.value ?? null;
	}

	function getLastEnabledValue() {
		return getEnabledValues().at(-1) ?? null;
	}

	function getNextEnabledValue(current: ToggleGroupValue | null, direction: 1 | -1) {
		return isDisabled ? null : toggles.next(current, direction);
	}

	// With no value, or with one that left the group, it is the first one.
	function getFallbackValueAfter(value?: ToggleGroupValue) {
		if (isDisabled) return null;
		const ordered = toggles.sorted;
		const next = ordered.findIndex((toggle) => Object.is(toggle.value, value)) + 1;
		return (
			[...ordered.slice(next), ...ordered.slice(0, next)].find((toggle) => !toggle.isDisabled)
				?.value ?? null
		);
	}

	function getTabStopValue() {
		if (focusedValue !== null && !isToggleDisabled(focusedValue)) return focusedValue;
		for (const value of selectedValues) {
			if (!isToggleDisabled(value)) return value;
		}
		return getFirstEnabledValue();
	}

	function setSelection(nextValues: Set<ToggleGroupValue>, changeOptions?: { notify?: boolean }) {
		const order = readOrder();
		const normalizedValues = normalizeValues(Array.from(nextValues), selectionMode, order);
		const previousValue = valuesToArray(selectedValues, order);
		const nextValue = valuesToArray(normalizedValues, order);
		const didChange =
			previousValue.length !== nextValue.length ||
			previousValue.some(
				(value, index) => !valuesMatch(value, nextValue[index] as ToggleGroupValue)
			);

		if (!didChange) return false;

		selectedValues = normalizedValues;

		if (changeOptions?.notify !== false) {
			options.onValueChange?.(nextValue);
		}

		return true;
	}

	// The values of the toggles that left in this update. Another toggle can have one of them at its
	// end, thus they leave the selection only then.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const removedValues = new Set<ToggleGroupValue>();

	function settle() {
		void toggles.all;
		untrack(reconcileSelection);
		removedValues.clear();
	}

	function reconcileSelection(notify = true) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch copy, replaced as a whole.
		const nextValues = new Set(selectedValues);
		let removedSelectedValue: ToggleGroupValue | undefined;

		for (const selectedValue of selectedValues) {
			const toggle = toggles.all.get(selectedValue);
			if (toggle ? toggle.isDisabled : removedValues.has(selectedValue)) {
				nextValues.delete(selectedValue);
				removedSelectedValue = selectedValue;
			}
		}

		if (disallowEmptySelection && nextValues.size === 0) {
			const fallbackValue = getFallbackValueAfter(removedSelectedValue);
			if (fallbackValue !== null) {
				nextValues.add(fallbackValue);
			}
		}

		setSelection(nextValues, { notify });
	}

	function registerToggle(
		value: ToggleGroupValue,
		registerOptions: { isDisabled?: boolean; element?: HTMLButtonElement | null; owner?: object }
	) {
		const isExisting = toggles.all.has(value);
		const isDisabledNext = Boolean(registerOptions.isDisabled);
		if (!toggles.register({ ...registerOptions, value, isDisabled: isDisabledNext })) return;

		if (isFocused(value) && isToggleDisabled(value)) {
			focusedValue = null;
			focusVisible = false;
		}

		// The new registration can change the selection only when it disables a selected toggle, or
		// when the group needs a selection and has none. Otherwise reconciling is a no-op that cost
		// two copies of the selection per toggle as a group mounted.
		if (
			(isDisabledNext && selectedValues.has(value)) ||
			(disallowEmptySelection && selectedValues.size === 0)
		) {
			reconcileSelection(isExisting);
		}
	}

	// Turned on by the root as it renders and off as it goes away, which is the only way to
	// tell the two unregistrations apart: a toggle removed from a live group leaves a group
	// behind that still has to show something, while a group on its way out has no one left
	// to show anything to.
	function setLive(live: boolean) {
		isLive = live;
	}

	function unregisterToggle(value: ToggleGroupValue, owner?: object) {
		if (!toggles.unregister(value, owner)) return;

		if (isFocused(value)) {
			focusedValue = null;
		}

		// Only a live group can lose a toggle from under it. Outside that window the toggle is
		// leaving because the group is — on the client while it unmounts, on the server as the
		// markup closes — and picking a fallback would report a selection the user never made,
		// to a consumer already on its way out. Bound to a URL, that fake change navigated
		// straight back to the screen being left.
		if (isLive) removedValues.add(value);
	}

	function setSelectionMode(mode: ToggleGroupSelectionMode) {
		if (selectionMode === mode) return;
		selectionMode = mode;
		setSelection(selectedValues);
		reconcileSelection();
	}

	function setDisabled(disabled: boolean) {
		if (isDisabled === disabled) return;
		isDisabled = disabled;
		if (isDisabled) {
			focusedValue = null;
			focusVisible = false;
		}
	}

	function setOrientation(nextOrientation: ToggleGroupOrientation) {
		if (orientation === nextOrientation) return;
		orientation = nextOrientation;
	}

	function setDisallowEmptySelection(disallow: boolean) {
		if (disallowEmptySelection === disallow) return;
		disallowEmptySelection = disallow;
		reconcileSelection();
	}

	function setSelectedValues(value?: ToggleGroupValue[]) {
		setSelection(normalizeValues(value, selectionMode, readOrder()), { notify: false });
		reconcileSelection(false);
	}

	function toggleValue(value: ToggleGroupValue): boolean | null {
		if (isToggleDisabled(value)) return null;

		const isValueSelected = selectedValues.has(value);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch copy, replaced as a whole.
		const nextValues = new Set(selectedValues);

		if (selectionMode === 'single') {
			if (isValueSelected) {
				if (disallowEmptySelection) return null;
				nextValues.delete(value);
			} else {
				nextValues.clear();
				nextValues.add(value);
			}
		} else if (isValueSelected) {
			if (disallowEmptySelection && selectedValues.size === 1) return null;
			nextValues.delete(value);
		} else {
			nextValues.add(value);
		}

		const changed = setSelection(nextValues);
		return changed ? !isValueSelected : null;
	}

	function setFocusedValue(value: ToggleGroupValue | null) {
		if (
			focusedValue === value ||
			(focusedValue !== null && value !== null && valuesMatch(focusedValue, value))
		) {
			return;
		}
		focusedValue = value;
	}

	function focusValue(value: ToggleGroupValue) {
		if (isToggleDisabled(value)) return;
		setFocusedValue(value);
		toggles.all.get(value)?.element?.focus();
	}

	function setFocusVisible(visible: boolean) {
		if (focusVisible === visible) return;
		focusVisible = visible;
	}

	function isSelected(value: ToggleGroupValue) {
		return selectedValues.has(value);
	}

	function isFocused(value: ToggleGroupValue) {
		return focusedValue !== null && valuesMatch(focusedValue, value);
	}

	function isFocusVisible(value: ToggleGroupValue) {
		return focusVisible && isFocused(value);
	}

	function isToggleDisabled(value: ToggleGroupValue) {
		return isDisabled || !!toggles.all.get(value)?.isDisabled;
	}

	function isRegisteredElement(element: EventTarget | null) {
		return toggles.sorted.some((toggle) => toggle.element === element);
	}

	function getTabIndex(value: ToggleGroupValue): 0 | -1 {
		if (isToggleDisabled(value)) return -1;
		const tabStopValue = getTabStopValue();
		return tabStopValue !== null && valuesMatch(tabStopValue, value) ? 0 : -1;
	}

	return {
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
		get selectedValues() {
			return selectedValues;
		},
		get focusedValue() {
			return focusedValue;
		},
		registerToggle: asCommand(registerToggle),
		unregisterToggle: asCommand(unregisterToggle),
		setLive: asCommand(setLive),
		settle,
		setSelectionMode: asCommand(setSelectionMode),
		setDisabled: asCommand(setDisabled),
		setOrientation: asCommand(setOrientation),
		setDisallowEmptySelection: asCommand(setDisallowEmptySelection),
		setSelectedValues: asCommand(setSelectedValues),
		toggleValue: asCommand(toggleValue),
		setFocusedValue: asCommand(setFocusedValue),
		focusValue: asCommand(focusValue),
		setFocusVisible: asCommand(setFocusVisible),
		isSelected,
		isFocused,
		isFocusVisible,
		isToggleDisabled,
		isRegisteredElement,
		getTabIndex,
		getEnabledValues,
		getNextEnabledValue,
		getFirstEnabledValue,
		getLastEnabledValue
	};
}

export function setToggleGroupContext(context: ToggleGroupContext) {
	// The toggles of the group get their state from here, so that a toggle without a group does
	// not load the code of a grouped one.
	setContext(GROUPED_TOGGLE_KEY, createGroupedToggle);
	return setContext(TOGGLE_GROUP_CONTEXT_KEY, context);
}

export function getToggleGroupContext() {
	return getContext<ToggleGroupContext | undefined>(TOGGLE_GROUP_CONTEXT_KEY);
}

/** How a toggle in a group makes its state; set with the context of the group. */
export function getGroupedToggleFactory() {
	return getContext<typeof createGroupedToggle | undefined>(GROUPED_TOGGLE_KEY);
}
