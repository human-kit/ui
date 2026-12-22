import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLLabelAttributes } from 'svelte/elements';

/** The names of the native constraints that a message can replace. */
export type FieldConstraint = Exclude<keyof ValidityState, 'valid' | 'customError'>;

/** The result of a `validate` function: a message, a list of them, or nothing for a good value. */
export type FieldValidationResult = string | readonly string[] | null | undefined | void;

/** What the function that you give to `Field.Control` spreads on the control. */
export type FieldControlAttributes = {
	id: string;
	name: string | undefined;
	disabled: boolean | undefined;
	required: boolean | undefined;
	'aria-labelledby': string | undefined;
	'aria-describedby': string | undefined;
	'aria-invalid': 'true' | undefined;
};

export type FieldRootProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'id' | 'onerror'
> & {
	/** The id of the control. The label, the description and the error get theirs from it. */
	id?: string;
	/**
	 * The name of the value in the form. The control takes it. Use a path for an object or a list, for
	 * example `address.city` or `items[0].quantity`.
	 */
	name?: string;
	/** An error that your code holds. It replaces the errors that `Form.Root` finds. */
	error?: string | readonly string[] | null;
	/**
	 * Marks the value as not valid when there is no message to show.
	 * @default false
	 */
	invalid?: boolean;
	/**
	 * The control must have a value.
	 * @default false
	 */
	required?: boolean;
	/**
	 * Disables the control. `Form.Root` does not validate a disabled field.
	 * @default false
	 */
	disabled?: boolean;
	/**
	 * Checks the value in a `Form.Root`, after the native constraints. Return a message when the value
	 * is not valid. It can be asynchronous: `signal` stops when the value changes again.
	 */
	validate?: (
		value: unknown,
		signal: AbortSignal
	) => FieldValidationResult | Promise<FieldValidationResult>;
	/** Your messages for the native constraints, for example `{ valueMissing: 'Enter your email' }`. */
	messages?: Partial<Record<FieldConstraint, string>>;
	/** The label, the control, the description and the error. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLDivElement | null;
};

export type FieldLabelProps = Omit<HTMLLabelAttributes, 'children' | 'class' | 'id' | 'for'> & {
	/** The text. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLLabelElement | null;
};

export type FieldDescriptionProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'id' | 'hidden'
> & {
	/**
	 * Keeps the description while the field shows an error. By default the error takes its place.
	 * @default false
	 */
	persistent?: boolean;
	/** The text. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLDivElement | null;
};

export type FieldErrorProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'id' | 'aria-live'
> & {
	/** Draws the errors. By default the part shows the first one. */
	children?: Snippet<[errors: readonly string[]]>;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLDivElement | null;
};

export type FieldControlProps = {
	/**
	 * The value of a control that has no native `input` event. The field then follows it. A native
	 * control does not need it.
	 */
	value?: unknown;
	/** The control. Spread the argument on the element that gets the focus. */
	children: Snippet<[props: FieldControlAttributes]>;
};
