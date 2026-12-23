/* eslint-disable svelte/prefer-svelte-reactivity --
 * The plain Map and Sets below are either scratch copies of the selection, handed to
 * `setSelection`, or the registry, which nothing renders from: the selection is a
 * `VersionedSet`, and `orderVersion` tracks who joins or leaves the group.
 */
import { getContext, setContext, untrack } from 'svelte';
import { VersionedSet } from '../../primitives/versioned-collections.svelte.js';
import { asCommand } from '../../internal/as-command.js';

// Only strings, unlike `ToggleGroupValue`. A grouped checkbox carries its value on a native
// `<input>`, which stores it as a string, so accepting numbers here would let `value={[1]}`
// miss a checkbox declared as `value="1"` — the same ambiguity `ToggleGroup` needs a
// dedicated numeric-string test to pin down.
export type CheckboxGroupValue = string;
export type CheckboxGroupOrientation = 'horizontal' | 'vertical';

type CheckboxRegistration = {
	value: CheckboxGroupValue;
	isDisabled: boolean;
	element?: HTMLElement | null;
	owner?: symbol;
};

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
	/** Registers a label id; the returned function unregisters it. */
	registerLabel: (id: string) => () => void;
	registerCheckbox: (
		value: CheckboxGroupValue,
		options: { isDisabled?: boolean; element?: HTMLElement | null; owner?: symbol }
	) => void;
	unregisterCheckbox: (value: CheckboxGroupValue) => void;
	setLive: (live: boolean) => void;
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
};

const CHECKBOX_GROUP_CONTEXT_KEY = Symbol('checkbox-group');

export function valuesToArray(
	values: Set<CheckboxGroupValue>,
	order: CheckboxGroupValue[]
): CheckboxGroupValue[] {
	const orderedValues = order.filter((value) => values.has(value));
	const unknownValues = Array.from(values).filter((value) => !order.includes(value));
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
	let labelIds = $state<string[]>([]);
	// Mutated in place and tracked as a whole by one signal: a signal per value would cost every
	// checkbox of the page one more at mount, for a selection that changes a click at a time.
	const selectedValues = new VersionedSet<CheckboxGroupValue>();
	const initialValues = [...(options.initialValue ?? [])];
	for (const value of initialValues) selectedValues.add(value);
	// Whether the group is mounted and interactive. Plain `let`, not `$state`: nothing renders
	// from it, and the reads happen while checkboxes register and unregister, where a reactive
	// read would only add a dependency.
	let isLive = false;

	// Plain collections: they are read when a person acts, and the only reads that render (the
	// `allSelected` and `someSelected` of a parent checkbox) follow `orderVersion`, which moves
	// when a checkbox joins or leaves the group, not when one re-registers with its element.
	const checkboxes = new Map<CheckboxGroupValue, CheckboxRegistration>();
	const checkboxOrder: CheckboxGroupValue[] = [];
	let orderVersion = $state(0);
	// The count behind the signal, written without being read: a registration from an effect
	// must not make that effect depend on the order.
	let orderChanges = 0;

	function getOrderedValues() {
		const connected: { value: CheckboxGroupValue; element: HTMLElement }[] = [];
		const detachedValues: CheckboxGroupValue[] = [];

		for (const value of checkboxOrder) {
			const element = checkboxes.get(value)?.element;
			if (element?.isConnected) {
				connected.push({ value, element });
			} else {
				detachedValues.push(value);
			}
		}

		connected.sort((left, right) =>
			left.element.compareDocumentPosition(right.element) & Node.DOCUMENT_POSITION_FOLLOWING
				? -1
				: 1
		);

		return [...connected.map((entry) => entry.value), ...detachedValues];
	}

	function getEnabledValues() {
		return getOrderedValues().filter(
			(value) => checkboxes.has(value) && !isCheckboxDisabled(value)
		);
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

		selectedValues.clear();
		for (const value of nextValue) {
			selectedValues.add(value);
		}

		if (changeOptions?.notify !== false) {
			options.onValueChange?.(nextValue);
		}

		return true;
	}

	// Unlike `ToggleGroup`, a disabled checkbox keeps its selection: a checked and disabled
	// checkbox is a real state the platform supports, and dropping it would silently rewrite
	// the value a form was seeded with. Only a checkbox that leaves the tree leaves the value.
	function reconcileSelection(
		removedValue?: CheckboxGroupValue,
		changeOptions?: { notify?: boolean }
	) {
		if (removedValue === undefined || checkboxes.has(removedValue)) return;
		if (!selectedValues.has(removedValue)) return;

		const nextValues = new Set(selectedValues);
		nextValues.delete(removedValue);
		setSelection(nextValues, changeOptions);
	}

	function registerCheckbox(
		value: CheckboxGroupValue,
		registerOptions: { isDisabled?: boolean; element?: HTMLElement | null; owner?: symbol }
	) {
		const existingCheckbox = checkboxes.get(value);
		if (
			existingCheckbox !== undefined &&
			existingCheckbox.owner !== undefined &&
			registerOptions.owner !== undefined &&
			existingCheckbox.owner !== registerOptions.owner
		) {
			throw new Error('Checkbox.Root values must be unique within a CheckboxGroup.Root.');
		}

		// The same checkbox again, with its element now: the element only orders the values, and
		// nothing renders from it, so it is written in place. A `set` would wake every reader of
		// the entry while the whole group mounts.
		const isDisabled = Boolean(registerOptions.isDisabled);
		if (
			existingCheckbox !== undefined &&
			existingCheckbox.owner === registerOptions.owner &&
			existingCheckbox.isDisabled === isDisabled
		) {
			existingCheckbox.element = registerOptions.element;
			return;
		}

		checkboxes.set(value, {
			value,
			isDisabled,
			element: registerOptions.element,
			owner: registerOptions.owner
		});

		if (existingCheckbox === undefined) {
			checkboxOrder.push(value);
			orderVersion = ++orderChanges;
		}
	}

	// Turned on by the root as it renders and off as it goes away, which is the only way to
	// tell the two unregistrations apart: a checkbox removed from a live group leaves a group
	// behind that still has to show something, while a group on its way out has no one left
	// to show anything to.
	function setLive(live: boolean) {
		isLive = live;
	}

	function unregisterCheckbox(value: CheckboxGroupValue) {
		if (!checkboxes.has(value)) return;
		checkboxes.delete(value);

		const index = checkboxOrder.indexOf(value);
		if (index >= 0) {
			checkboxOrder.splice(index, 1);
			orderVersion = ++orderChanges;
		}

		// Outside the live window the checkbox is leaving because the group is — on the client
		// while it unmounts, on the server as the markup closes — and reporting a value change
		// there would tell a consumer already on its way out that the user cleared a box.
		if (!isLive) return;

		reconcileSelection(value);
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
		return isDisabled || Boolean(checkboxes.get(value)?.isDisabled);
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
			return labelIds.length > 0 ? labelIds.join(' ') : undefined;
		},
		get selectedValues() {
			return selectedValues;
		},
		get allSelected() {
			void orderVersion;
			return checkboxOrder.length > 0 && checkboxOrder.every((value) => selectedValues.has(value));
		},
		get someSelected() {
			void orderVersion;
			const selectedCount = checkboxOrder.filter((value) => selectedValues.has(value)).length;
			return selectedCount > 0 && selectedCount < checkboxOrder.length;
		},
		// `untrack` because the caller registers from an effect: reading `labelIds` here would
		// make that effect depend on what it writes, and the pair would run without end.
		registerLabel(id: string) {
			untrack(() => {
				labelIds = [...labelIds, id];
			});
			return () =>
				untrack(() => {
					labelIds = labelIds.filter((candidate) => candidate !== id);
				});
		},
		registerCheckbox: asCommand(registerCheckbox),
		unregisterCheckbox: asCommand(unregisterCheckbox),
		setLive: asCommand(setLive),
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
		getEnabledValues
	};
}

export function setCheckboxGroupContext(context: CheckboxGroupContext) {
	return setContext(CHECKBOX_GROUP_CONTEXT_KEY, context);
}

export function getCheckboxGroupContext() {
	return getContext<CheckboxGroupContext | undefined>(CHECKBOX_GROUP_CONTEXT_KEY);
}
