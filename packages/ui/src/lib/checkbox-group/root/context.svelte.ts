/* eslint-disable svelte/prefer-svelte-reactivity --
 * The plain Sets below are the selection, which a change replaces as a whole, and scratch copies. */
import { getContext, setContext, untrack } from 'svelte';
import { GroupOptions, type GroupOption } from '../../primitives/group-options.svelte.js';
import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
import { browser } from '../../internal/environment.js';
import { asCommand } from '../../internal/as-command.js';

// Only strings, unlike `ToggleGroupValue`. A grouped checkbox carries its value on a native
// `<input>`, which stores it as a string, so accepting numbers here would let `value={[1]}`
// miss a checkbox declared as `value="1"` — the same ambiguity `ToggleGroup` needs a
// dedicated numeric-string test to pin down.
export type CheckboxGroupValue = string;
export type CheckboxGroupOrientation = 'horizontal' | 'vertical';

export type CreateCheckboxGroupContextOptions = {
	id?: string;
	initialValue?: CheckboxGroupValue[];
	name?: string;
	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;
	orientation?: CheckboxGroupOrientation;
	onValueChange?: (value: CheckboxGroupValue[]) => void;
};

export type CheckboxGroupContext = {
	/** The id of the group element. */
	id?: string;
	name: string | undefined;
	isDisabled: boolean;
	isReadOnly: boolean;
	isRequired: boolean;
	orientation: CheckboxGroupOrientation;
	/** The ids of the `CheckboxGroup.Label` parts, for `aria-labelledby` on the group. */
	labelledBy: string | undefined;
	selectedValues: Set<CheckboxGroupValue>;
	/** Every registered checkbox is selected, and there is at least one. */
	allSelected: boolean;
	/** Some but not all registered checkboxes are selected. Drives a parent `indeterminate`. */
	someSelected: boolean;
	/** The group is required, no box is checked, and there is a box that the user can check. */
	isMissing: boolean;
	/** The `form` of the boxes. */
	form: string | undefined;
	/** Registers a label id; the returned function unregisters it. */
	registerLabel: (id: string) => () => void;
	registerCheckbox: (
		value: CheckboxGroupValue,
		options: { isDisabled?: boolean; form?: string; element?: HTMLElement | null; owner?: symbol }
	) => void;
	unregisterCheckbox: (value: CheckboxGroupValue, owner?: symbol) => void;
	setLive: (live: boolean) => void;
	/** Takes the values of the removed checkboxes out of the selection, at the end of an update. */
	settle: () => void;
	setName: (name: string | undefined) => void;
	setDisabled: (disabled: boolean) => void;
	setReadOnly: (readonly: boolean) => void;
	setRequired: (required: boolean) => void;
	setOrientation: (orientation: CheckboxGroupOrientation) => void;
	setSelectedValues: (value?: CheckboxGroupValue[]) => void;
	/** Goes back to the first selection, also when the group is disabled. */
	reset: () => void;
	toggleValue: (value: CheckboxGroupValue) => boolean | null;
	setValueSelected: (value: CheckboxGroupValue, selected: boolean) => boolean | null;
	selectAll: () => void;
	clearAll: () => void;
	isSelected: (value: CheckboxGroupValue) => boolean;
	isCheckboxDisabled: (value: CheckboxGroupValue) => boolean;
	getValue: () => CheckboxGroupValue[];
	getEnabledValues: () => CheckboxGroupValue[];
	/** The first box that the user can check, in the order of the page. */
	getFirstEnabled: () => HTMLElement | null | undefined;
};

const CHECKBOX_GROUP_CONTEXT_KEY = Symbol('checkbox-group');

export function valuesToArray(
	values: Set<CheckboxGroupValue>,
	order: CheckboxGroupValue[]
): CheckboxGroupValue[] {
	const known = new Set(order);
	const orderedValues = order.filter((value) => values.has(value));
	const unknownValues = Array.from(values).filter((value) => !known.has(value));
	return [...orderedValues, ...unknownValues];
}

export function createCheckboxGroupContext(
	options: CreateCheckboxGroupContextOptions
): CheckboxGroupContext {
	let name = $state(options.name);
	let isDisabled = $state(options.isDisabled ?? false);
	let isReadOnly = $state(options.isReadOnly ?? false);
	let isRequired = $state(options.isRequired ?? false);
	let orientation = $state(options.orientation ?? 'vertical');
	const labels = new IdRegistry();
	const initialValues = [...(options.initialValue ?? [])];
	// Replaced as a whole and tracked by one signal: a signal per value would cost every checkbox of
	// the page one more at mount, for a selection that changes a click at a time. One write for each
	// change, because each write goes through all of the checkboxes.
	let selectedValues = $state.raw<Set<CheckboxGroupValue>>(new Set(initialValues));
	// Whether the group is mounted and interactive. Plain `let`, not `$state`: nothing renders
	// from it, and the reads happen while checkboxes register and unregister, where a reactive
	// read would only add a dependency.
	let isLive = false;

	const checkboxes = new GroupOptions<CheckboxGroupValue>(
		'Checkbox.Root values must be unique within a CheckboxGroup.Root.'
	);

	function getOrderedValues() {
		return checkboxes.sorted.map((checkbox) => checkbox.value);
	}

	function getEnabledValues() {
		return isDisabled ? [] : checkboxes.enabled;
	}

	function getValue() {
		return valuesToArray(selectedValues, getOrderedValues());
	}

	function setSelection(nextValues: Set<CheckboxGroupValue>, changeOptions?: { notify?: boolean }) {
		const order = getOrderedValues();
		const previousValue = valuesToArray(selectedValues, order);
		const nextValue = valuesToArray(nextValues, order);
		const didChange =
			previousValue.length !== nextValue.length ||
			previousValue.some((value, index) => value !== nextValue[index]);

		if (!didChange) return false;

		selectedValues = new Set(nextValue);

		if (changeOptions?.notify !== false) {
			options.onValueChange?.(nextValue);
		}

		return true;
	}

	// Unlike `ToggleGroup`, a disabled checkbox keeps its selection: a checked and disabled
	// checkbox is a real state the platform supports, and dropping it would silently rewrite
	// the value a form was seeded with. Only a checkbox that leaves the tree leaves the value.
	// The ones that leave in one update are one change.
	const removedValues = new Set<CheckboxGroupValue>();

	function settle() {
		void checkboxes.all;
		if (removedValues.size === 0) return;
		untrack(() => {
			const nextValues = new Set(selectedValues);
			for (const value of removedValues) if (!checkboxes.all.has(value)) nextValues.delete(value);
			removedValues.clear();
			setSelection(nextValues);
		});
	}

	function registerCheckbox(
		value: CheckboxGroupValue,
		options: Omit<Partial<GroupOption<CheckboxGroupValue>>, 'value'>
	) {
		const last = checkboxes.all.get(value);
		checkboxes.register({ ...options, value, isDisabled: Boolean(options.isDisabled) });
		// Each checkbox reads the selection: a copy makes the one that lost its value register again,
		// unless it goes away in this update.
		if (last && last.owner !== options.owner) selectedValues = new Set(selectedValues);
	}

	// Turned on by the root as it renders and off as it goes away, which is the only way to
	// tell the two unregistrations apart: a checkbox removed from a live group leaves a group
	// behind that still has to show something, while a group on its way out has no one left
	// to show anything to.
	function setLive(live: boolean) {
		isLive = live;
	}

	function unregisterCheckbox(value: CheckboxGroupValue, owner?: symbol) {
		if (!checkboxes.unregister(value, owner)) return;

		// Outside the live window the checkbox is leaving because the group is — on the client
		// while it unmounts, on the server as the markup closes — and reporting a value change
		// there would tell a consumer already on its way out that the user cleared a box.
		if (isLive) removedValues.add(value);
	}

	function setName(nextName: string | undefined) {
		if (name === nextName) return;
		name = nextName;
	}

	function setDisabled(disabled: boolean) {
		if (isDisabled === disabled) return;
		isDisabled = disabled;
	}

	function setReadOnly(readonly: boolean) {
		if (isReadOnly === readonly) return;
		isReadOnly = readonly;
	}

	function setRequired(required: boolean) {
		if (isRequired === required) return;
		isRequired = required;
	}

	function setOrientation(nextOrientation: CheckboxGroupOrientation) {
		if (orientation === nextOrientation) return;
		orientation = nextOrientation;
	}

	function setSelectedValues(value?: CheckboxGroupValue[]) {
		setSelection(new Set(value ?? []), { notify: false });
	}

	function setValueSelected(value: CheckboxGroupValue, selected: boolean): boolean | null {
		if (isCheckboxDisabled(value) || isReadOnly) return null;
		if (selectedValues.has(value) === selected) return null;

		const nextValues = new Set(selectedValues);
		if (selected) {
			nextValues.add(value);
		} else {
			nextValues.delete(value);
		}

		return setSelection(nextValues) ? selected : null;
	}

	function toggleValue(value: CheckboxGroupValue): boolean | null {
		return setValueSelected(value, !selectedValues.has(value));
	}

	function selectAll() {
		if (isReadOnly) return;
		const nextValues = new Set(selectedValues);
		for (const value of getEnabledValues()) {
			nextValues.add(value);
		}
		setSelection(nextValues);
	}

	function clearAll() {
		if (isReadOnly) return;
		const nextValues = new Set(selectedValues);
		for (const value of getEnabledValues()) {
			nextValues.delete(value);
		}
		setSelection(nextValues);
	}

	function isSelected(value: CheckboxGroupValue) {
		return selectedValues.has(value);
	}

	function isCheckboxDisabled(value: CheckboxGroupValue) {
		return isDisabled || !!checkboxes.all.get(value)?.isDisabled;
	}

	function enabledRegistration() {
		return [...checkboxes.all.values()].find((checkbox) => !checkbox.isDisabled);
	}

	return {
		get name() {
			return name;
		},
		get isDisabled() {
			return isDisabled;
		},
		get isReadOnly() {
			return isReadOnly;
		},
		get isRequired() {
			return isRequired;
		},
		get orientation() {
			return orientation;
		},
		id: options.id,
		get labelledBy() {
			return labels.list;
		},
		get selectedValues() {
			return selectedValues;
		},
		get allSelected() {
			const values = [...checkboxes.all.keys()];
			return values.length > 0 && values.every(isSelected);
		},
		get someSelected() {
			const values = [...checkboxes.all.keys()];
			return values.some(isSelected) && !values.every(isSelected);
		},
		get isMissing() {
			if (!isRequired || isReadOnly || isDisabled) return false;
			// The server renders the group before its boxes: it knows only the value.
			if (!browser) return selectedValues.size === 0;
			return !!enabledRegistration() && ![...checkboxes.all.keys()].some(isSelected);
		},
		get form() {
			return enabledRegistration()?.form;
		},
		registerLabel: labels.register,
		registerCheckbox: asCommand(registerCheckbox),
		unregisterCheckbox: asCommand(unregisterCheckbox),
		setLive: asCommand(setLive),
		settle,
		setName: asCommand(setName),
		setDisabled: asCommand(setDisabled),
		setReadOnly: asCommand(setReadOnly),
		setRequired: asCommand(setRequired),
		setOrientation: asCommand(setOrientation),
		setSelectedValues: asCommand(setSelectedValues),
		reset: asCommand(() => void setSelection(new Set(initialValues))),
		toggleValue: asCommand(toggleValue),
		setValueSelected: asCommand(setValueSelected),
		selectAll: asCommand(selectAll),
		clearAll: asCommand(clearAll),
		isSelected,
		isCheckboxDisabled,
		getValue,
		getEnabledValues,
		getFirstEnabled: () => checkboxes.all.get(getEnabledValues()[0])?.element
	};
}

export function setCheckboxGroupContext(context: CheckboxGroupContext) {
	return setContext(CHECKBOX_GROUP_CONTEXT_KEY, context);
}

export function getCheckboxGroupContext() {
	return getContext<CheckboxGroupContext | undefined>(CHECKBOX_GROUP_CONTEXT_KEY);
}
