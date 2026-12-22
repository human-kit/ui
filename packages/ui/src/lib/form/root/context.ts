import { getContext, setContext } from 'svelte';
import type { FieldRootProps } from '../../field/types.js';
import type { FormErrors } from '../schema.js';

const KEY = Symbol('form-root');

/** What a form knows about a field. */
export interface FormField {
	readonly props: FieldRootProps;
	readonly name: string | undefined;
	readonly element: HTMLElement | null;
	readonly controlId: string;
	readonly disabled: boolean;
	readonly required: boolean;
	readonly invalid: boolean;
	readonly value: unknown;
	readonly tracksValue: boolean;
	readonly dirty: boolean;
	/** The errors to show. */
	setFound(errors: readonly string[]): void;
	resetValue(): void;
	resetState(): void;
}

/** The state of a form, from `bind:context` or from the argument of `children`. */
export interface FormContext {
	/** The form sends the values now. */
	readonly submitting: boolean;
	/** An asynchronous validation runs now, before the form sends the values. */
	readonly validating: boolean;
	/** The user tried to submit the form. */
	readonly submitted: boolean;
	/** The errors that no field shows. `Form.Error` shows them. */
	readonly errors: readonly string[];
	/** Validates each field and shows the errors. The result is `true` when all of them are valid. */
	validate(): Promise<boolean>;
	/** Shows errors that a server sent, by field name. An empty object removes them. */
	setErrors(errors: FormErrors): void;
	/** Moves the focus to the first field with an error. The result is `false` when there is none. */
	focusFirstError(): boolean;
}

/** `FormContext`, with what the fields and the parts use. */
export interface FormHost extends FormContext {
	register(field: FormField): () => void;
	/** The errors for a name that the page has from the start, for the HTML of the server. */
	initialErrors(name: string | undefined): readonly string[];
	/** Whether the error part of a field must not speak, because the focus reads the first error. */
	silences(field: FormField): boolean;
	fieldChanged(field: FormField): void;
	fieldBlurred(field: FormField): void;
	errorElement: HTMLElement | null;
}

export function setFormContext(context: FormHost): void {
	setContext(KEY, context);
}

export function getFormHost(): FormHost | undefined {
	return getContext<FormHost | undefined>(KEY);
}

/** The state of the form around a part of your own, or `undefined`. */
export function getFormContext(): FormContext | undefined {
	return getFormHost();
}

export function useForm(part: string): FormHost {
	const form = getFormHost();
	if (!form) throw new Error(`[${part}] must be used in a Form.Root.`);
	return form;
}
