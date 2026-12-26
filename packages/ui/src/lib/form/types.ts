import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLFormAttributes } from 'svelte/elements';
import type { FormContext } from './root/context.js';
import type { FormErrors, StandardSchema } from './schema.js';

export type { FormContext } from './root/context.js';
export type { FormErrors, FormValidation, StandardSchema } from './schema.js';

export type FormTrigger = 'submit' | 'blur' | 'change';

export type FormSubmitDetails<Output = Record<string, unknown>> = {
	/** The values that the schema gives, or the values of the form when there is no schema. */
	values: Output;
	formData: FormData;
	/** The button that submitted the form. */
	submitter: HTMLElement | null;
};

type EnhanceUpdate = { update: (options?: { reset?: boolean }) => Promise<void> };

/** The `enhance` action of SvelteKit, or a function that calls it. */
export type FormEnhance = (
	form: HTMLFormElement,
	submit: () => (options: EnhanceUpdate) => Promise<void>
) => { destroy?: () => void } | void;

export type FormRootProps<Output = Record<string, unknown>> = Omit<
	HTMLFormAttributes,
	'children' | 'class' | 'onerror'
> & {
	/** A validator for the values, from any library that follows Standard Schema. */
	schema?: StandardSchema<Output>;
	/**
	 * The values to validate, when your code holds them with their types. By default the schema gets
	 * the entries of the form, thus each value is a string or a file.
	 */
	values?: unknown;
	/** Errors from a server, by field name. The key `''` is for the form. */
	errors?: FormErrors | null;
	/**
	 * When a field shows its first error. `blur` and `change` validate only a field that the user
	 * changed. A submit always validates each field.
	 * @default 'submit'
	 */
	validateOn?: FormTrigger;
	/**
	 * When a field that was validated is validated again.
	 * @default 'change'
	 */
	revalidateOn?: FormTrigger;
	/**
	 * Gets the values when they are valid, and the browser does not send the form. Return a promise to
	 * keep the submitting state. Return errors by field name to show them.
	 */
	onSubmit?: (
		details: FormSubmitDetails<Output>
	) => FormErrors | null | undefined | void | Promise<FormErrors | null | undefined | void>;
	/** The `enhance` action from `$app/forms`. The form action then runs without a page load. */
	enhance?: FormEnhance;
	/** The fields and the submit button. */
	children?: Snippet<[form: FormContext]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The state of the form. Use `bind:context` to read it. */
	context?: FormContext;
	/** A bindable reference to the element. */
	element?: HTMLFormElement | null;
};

export type FormErrorProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'aria-live'
> & {
	/** Draws the errors. By default the part shows the first one. */
	children?: Snippet<[errors: readonly string[]]>;
	/** The CSS class names of the element. */
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLDivElement | null;
};
