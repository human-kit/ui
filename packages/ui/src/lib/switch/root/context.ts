import { getContext, setContext } from 'svelte';

const SWITCH_CONTEXT_KEY = Symbol('switch');

export type SwitchContext = {
	id: string;
	inputId: string;
	inputRef: HTMLInputElement | null;
	setInputRef: (element: HTMLInputElement | null) => void;
	isChecked: boolean;
	isDisabled: boolean;
	isReadOnly: boolean;
	required: boolean;
	pressed: boolean;
	focused: boolean;
	focusVisible: boolean;
	toggle: (event?: Event) => void;
	setChecked: (checked: boolean, event?: Event) => void;
};

type SwitchContextValueKey = Exclude<keyof SwitchContext, 'setInputRef' | 'toggle' | 'setChecked'>;

/**
 * The context of one switch, with its getters on the prototype. An object literal of getters made
 * a closure and an accessor pair for each one, for each switch; this makes one object and keeps
 * one function, `read`, that answers every getter.
 */
export class SwitchContextView implements SwitchContext {
	#read: (key: SwitchContextValueKey) => unknown;
	#setChecked: (checked: boolean, event?: Event) => void;

	constructor(
		read: (key: SwitchContextValueKey) => unknown,
		setChecked: (checked: boolean, event?: Event) => void
	) {
		this.#read = read;
		this.#setChecked = setChecked;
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
	get isChecked() {
		return this.#read('isChecked') as boolean;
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
	get pressed() {
		return this.#read('pressed') as boolean;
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
		this.#setChecked(!this.isChecked, event);
	}
	setChecked(checked: boolean, event?: Event) {
		this.#setChecked(checked, event);
	}
}

export function setSwitchContext(context: SwitchContext) {
	setContext(SWITCH_CONTEXT_KEY, context);
}

export function getSwitchContext(): SwitchContext | undefined {
	return getContext<SwitchContext | undefined>(SWITCH_CONTEXT_KEY);
}

export function useSwitchContext(): SwitchContext {
	const context = getSwitchContext();
	if (!context) {
		throw new Error('Switch components must be used within Switch.Root.');
	}

	return context;
}
