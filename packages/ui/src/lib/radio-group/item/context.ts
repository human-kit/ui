import { getContext, setContext } from 'svelte';

const RADIO_GROUP_ITEM_CONTEXT_KEY = Symbol('radio-group-item');

export type RadioGroupItemState = 'checked' | 'unchecked';

export type RadioGroupItemContext = {
	id: string;
	inputId: string;
	value: string;
	state: RadioGroupItemState;
	pressed: boolean;
	isChecked: boolean;
	isDisabled: boolean;
	isReadOnly: boolean;
	required: boolean;
	focused: boolean;
	focusVisible: boolean;
	select: (event?: Event) => void;
};

type RadioGroupItemContextValueKey = Exclude<keyof RadioGroupItemContext, 'select'>;

/**
 * The context of one radio, with its getters on the prototype. An object literal of getters made
 * a closure and an accessor pair for each one, for each radio; this makes one object and keeps
 * one function, `read`, that answers every getter.
 */
export class RadioGroupItemContextView implements RadioGroupItemContext {
	#read: (key: RadioGroupItemContextValueKey) => unknown;
	#select: (event?: Event) => void;

	constructor(
		read: (key: RadioGroupItemContextValueKey) => unknown,
		select: (event?: Event) => void
	) {
		this.#read = read;
		this.#select = select;
	}

	get id() {
		return this.#read('id') as string;
	}
	get inputId() {
		return this.#read('inputId') as string;
	}
	get value() {
		return this.#read('value') as string;
	}
	get state() {
		return this.#read('state') as RadioGroupItemState;
	}
	get pressed() {
		return this.#read('pressed') as boolean;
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
	get focused() {
		return this.#read('focused') as boolean;
	}
	get focusVisible() {
		return this.#read('focusVisible') as boolean;
	}
	select(event?: Event) {
		this.#select(event);
	}
}

export function setRadioGroupItemContext(context: RadioGroupItemContext) {
	setContext(RADIO_GROUP_ITEM_CONTEXT_KEY, context);
}

export function getRadioGroupItemContext(): RadioGroupItemContext | undefined {
	return getContext<RadioGroupItemContext | undefined>(RADIO_GROUP_ITEM_CONTEXT_KEY);
}

export function useRadioGroupItemContext(): RadioGroupItemContext {
	const context = getRadioGroupItemContext();
	if (!context) {
		throw new Error('Radio components must be used within RadioGroup.Item.');
	}

	return context;
}
