import { getContext, setContext } from 'svelte';

const CHECKBOX_CONTEXT_KEY = Symbol('checkbox');

export type CheckboxState = 'checked' | 'unchecked' | 'indeterminate';

export type CheckboxContext = {
	id: string;
	inputId: string;
	inputRef: HTMLInputElement | null;
	setInputRef: (element: HTMLInputElement | null) => void;
	state: CheckboxState;
	pressed: boolean;
	isChecked: boolean;
	isIndeterminate: boolean;
	isDisabled: boolean;
	isReadOnly: boolean;
	required: boolean;
	focused: boolean;
	focusVisible: boolean;
	toggle: (event?: Event) => void;
	setState: (state: CheckboxState, event?: Event) => void;
};

type CheckboxContextValueKey = Exclude<
	keyof CheckboxContext,
	'setInputRef' | 'toggle' | 'setState'
>;

function nextCheckboxState(state: CheckboxState): CheckboxState {
	return state === 'checked' ? 'unchecked' : 'checked';
}

/**
 * The context of one checkbox, with its getters on the prototype. An object literal of getters
 * made a closure and an accessor pair for each one, for each checkbox; this makes one object and
 * keeps one function, `read`, that answers every getter.
 */
export class CheckboxContextView implements CheckboxContext {
	#read: (key: CheckboxContextValueKey) => unknown;
	#setState: (state: CheckboxState, event?: Event) => void;

	constructor(
		read: (key: CheckboxContextValueKey) => unknown,
		setState: (state: CheckboxState, event?: Event) => void
	) {
		this.#read = read;
		this.#setState = setState;
	}

	get id() {
		return this.#read('id') as string;
	}
	get inputId() {
		return this.#read('inputId') as string;
	}
	get inputRef() {
		return this.#read('inputRef') as HTMLInputElement | null;
	}
	get state() {
		return this.#read('state') as CheckboxState;
	}
	get pressed() {
		return this.#read('pressed') as boolean;
	}
	get isChecked() {
		return this.#read('isChecked') as boolean;
	}
	get isIndeterminate() {
		return this.#read('isIndeterminate') as boolean;
	}
	get isDisabled() {
		return this.#read('isDisabled') as boolean;
	}
	get isReadOnly() {
		return this.#read('isReadOnly') as boolean;
	}
	get required() {
		return this.#read('required') as boolean;
	}
	get focused() {
		return this.#read('focused') as boolean;
	}
	get focusVisible() {
		return this.#read('focusVisible') as boolean;
	}
	/** The root finds its hidden input from its own element; nothing needs to register it. */
	setInputRef() {}
	toggle(event?: Event) {
		this.#setState(nextCheckboxState(this.state), event);
	}
	setState(state: CheckboxState, event?: Event) {
		this.#setState(state, event);
	}
}

export function setCheckboxContext(context: CheckboxContext) {
	setContext(CHECKBOX_CONTEXT_KEY, context);
}

export function getCheckboxContext(): CheckboxContext | undefined {
	return getContext<CheckboxContext | undefined>(CHECKBOX_CONTEXT_KEY);
}

export function useCheckboxContext(): CheckboxContext {
	const context = getCheckboxContext();
	if (!context) {
		throw new Error('Checkbox components must be used within Checkbox.Root.');
	}

	return context;
}
