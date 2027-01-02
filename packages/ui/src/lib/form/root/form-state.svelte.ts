/* eslint-disable svelte/prefer-svelte-reactivity --
   The fields, their entries and the timers are bookkeeping that nothing renders. */
import { flushSync, tick, untrack } from 'svelte';
import { focusFieldControl } from '../../field/root/focus-control.js';
import { NO_MESSAGES as NONE, toMessages } from '../../field/root/messages.js';
import type { FieldValidationResult } from '../../field/types.js';
import { issuesToErrors, type FormErrors } from '../schema.js';
import type { FormEnhance, FormRootProps } from '../types.js';
import type { FormField, FormHost } from './context.js';
import { formDataToObject, toPath } from './form-data.js';
import { nativeErrors } from './native-errors.js';

type Messages = readonly string[];
type ErrorMap = Record<string, Messages>;
type SchemaAnswer = { value?: unknown; issues?: Parameters<typeof issuesToErrors>[0] };

// The errors of a field by where they come from. The first list that is not empty shows.
type Entry = {
	/** The native constraints and the `validate` function. */
	own: Messages;
	schema: Messages;
	server: Messages;
	/** The field was validated, thus a change validates it again. */
	active: boolean;
	/** Ends when a new check of the field starts, or when the field goes. */
	check: AbortController | null;
};

const isPromise = (value: unknown): value is Promise<unknown> =>
	typeof (value as Promise<unknown> | null)?.then === 'function';

/** Whether the user cannot change the field: also when the browser disables it in a `<fieldset>`. */
const isOff = ({ disabled, element }: FormField) =>
	disabled || !!(element?.querySelector(':disabled') && !element.querySelector(':enabled'));

function toErrorMap(errors: FormErrors | null | undefined): ErrorMap {
	const map: ErrorMap = {};
	for (const key in errors) {
		const messages = toMessages(errors[key]);
		// A copy, thus an effect follows a list that changes in place.
		if (messages.length) map[toPath(key)] = [...messages];
	}
	return map;
}

/** The state of `Form.Root`, and the context of its fields. */
export class FormState implements FormHost {
	submitting = $state(false);
	validating = $state(false);
	submitted = $state(false);
	#rest = $state.raw(NONE);
	#quiet = $state(false);
	/** The field that had the focus at the submit: the focus does not move to it, thus it speaks. */
	#speaker: FormField | null = null;
	errorElement: HTMLElement | null = null;

	readonly #props: FormRootProps<unknown>;
	readonly #locale: () => string | undefined;
	readonly #fields = new Map<FormField, Entry>();
	#element: HTMLFormElement | null = null;
	#mounted = false;
	#passed = false;
	#resetting = false;
	// A server can still answer the last submit with errors.
	#waiting = false;
	#pressing = false;
	#blurred: FormField | null = null;
	// The number of changes, and of answers of the schema: an old answer has an old number.
	#changes = 0;
	// The number of resets: a submit that waits for its validation ends with the values it had.
	#resets = 0;
	#schemaRun = 0;
	#output: unknown;

	constructor(props: FormRootProps<unknown>, locale: () => string | undefined) {
		this.#props = props;
		this.#locale = locale;
		this.#rest = this.initialErrors('');
	}

	get errors(): Messages {
		return this.#rest;
	}

	silences(field: FormField): boolean {
		return this.#quiet && this.#speaker !== field;
	}

	initialErrors(name: string | undefined): Messages {
		if (name === undefined || this.#mounted) return NONE;
		return untrack(() => toErrorMap(this.#props.errors)[toPath(name)] ?? NONE);
	}

	register(field: FormField) {
		const server = this.initialErrors(field.name);
		this.#fields.set(field, { own: NONE, schema: NONE, server, active: false, check: null });
		return () => {
			this.#fields.get(field)?.check?.abort();
			this.#fields.delete(field);
		};
	}

	/** Connects the listeners of the form. Returns the cleanup. */
	connect(element: HTMLFormElement) {
		this.#element = element;
		// The page works without JavaScript: only now the browser leaves the errors to the form.
		element.noValidate = true;
		const stop = new AbortController();
		const capture = { capture: true, signal: stop.signal };
		const release = () => {
			this.#pressing = false;
			this.#flushBlur();
		};
		// The capture phase, before the `submit` handlers of the consumer and of SvelteKit.
		element.addEventListener('submit', this.#handleSubmit, capture);
		element.addEventListener('reset', this.#handleReset, { signal: stop.signal });
		const page = element.ownerDocument;
		page.addEventListener('pointerdown', () => (this.#pressing = true), capture);
		page.addEventListener('pointerup', release, capture);
		page.addEventListener('pointercancel', release, capture);
		return () => {
			stop.abort();
			this.#element = null;
		};
	}

	enhance(element: HTMLFormElement, enhance: FormEnhance) {
		const action = enhance(element, () => {
			this.submitting = true;
			return async ({ update }) => {
				try {
					await update();
				} finally {
					this.submitting = false;
				}
			};
		});
		return () => action?.destroy?.();
	}

	/** Follows the `errors` prop. Call it in an effect. */
	syncErrors(given: FormErrors | null | undefined) {
		const errors = toErrorMap(given);
		untrack(() => {
			this.#mounted = true;
			this.#showServerErrors(errors);
		});
	}

	setErrors(errors: FormErrors) {
		this.#showServerErrors(toErrorMap(errors));
	}

	#showServerErrors(errors: ErrorMap) {
		this.#rest = this.#share(errors, 'server');
		if (!this.#waiting || !Object.keys(errors).length) return;
		this.#waiting = false;
		this.#quiet = true;
		// Not at once: the submitting state can still disable a control.
		void tick().then(() => this.focusFirstError());
	}

	/** Gives the errors to the nearest field of each path. Returns the ones with no field. */
	#share(errors: ErrorMap, source: 'schema' | 'server'): Messages {
		const fields = new Map<string, FormField>();
		for (const field of this.#fields.keys()) if (field.name) fields.set(toPath(field.name), field);
		const shared = new Map<FormField, string[]>();
		const rest: string[] = [];
		for (const key in errors) {
			let path = key;
			while (path && !fields.has(path)) path = path.slice(0, Math.max(0, path.lastIndexOf('.')));
			const field = fields.get(path);
			if (!field) rest.push(...errors[key]);
			else if (!isOff(field)) shared.set(field, [...(shared.get(field) ?? []), ...errors[key]]);
		}
		for (const [field, entry] of this.#fields) {
			if (source === 'schema' && !entry.active) continue;
			entry[source] = shared.get(field) ?? NONE;
			this.#publish(field, entry);
		}
		return rest;
	}

	#publish(field: FormField, { own, schema, server }: Entry) {
		field.setFound(own.length ? own : schema.length ? schema : server);
	}

	#values(submitter?: HTMLElement | null) {
		if (this.#props.values !== undefined) return this.#props.values;
		return formDataToObject(new FormData(this.#element!, submitter));
	}

	/** The native constraints and the `validate` function of one field. */
	#checkField(field: FormField, entry: Entry): Promise<void> | undefined {
		entry.check?.abort();
		entry.active = true;
		const off = isOff(field);
		entry.own = off ? NONE : nativeErrors(field, this.#locale());
		const validate = field.props.validate;
		if (off || entry.own.length || !validate) return;
		const check = (entry.check = new AbortController());
		const result = validate(field.value, check.signal);
		if (!isPromise(result)) {
			entry.own = toMessages(result as FieldValidationResult);
			return;
		}
		// Shown at once, thus a slow answer does not hold the errors of the other fields.
		return result.then((messages) => {
			if (check.signal.aborted) return;
			entry.own = toMessages(messages as FieldValidationResult);
			this.#publish(field, entry);
		});
	}

	/**
	 * Validates `fields`. The schema gets all of the values, and its errors go to each field that was
	 * validated before: one value can be the rule of another. The errors with no field show only when
	 * the form was submitted.
	 */
	#check(fields: FormField[], submitter?: HTMLElement | null) {
		const pending: Promise<unknown>[] = [];
		for (const field of fields) {
			const entry = this.#fields.get(field)!;
			const answer = this.#checkField(field, entry);
			if (answer) pending.push(answer);
			this.#publish(field, entry);
		}
		const schema = this.#props.schema;
		if (schema) {
			const run = ++this.#schemaRun;
			const show = (answer: SchemaAnswer) => {
				if (run !== this.#schemaRun) return;
				this.#output = answer.value;
				const rest = this.#share(issuesToErrors(answer.issues), 'schema');
				if (this.submitted) this.#rest = rest;
			};
			const answer = schema['~standard'].validate(this.#values(submitter));
			if (isPromise(answer)) pending.push(answer.then((value) => show(value as SchemaAnswer)));
			else show(answer);
		}
		return pending.length ? Promise.all(pending) : undefined;
	}

	/** Validates all of the fields. The result is a promise only when a check is asynchronous. */
	#checkAll(submitter?: HTMLElement | null): boolean | Promise<boolean> {
		this.submitted = true;
		this.#rest = NONE;
		for (const entry of this.#fields.values()) entry.server = NONE;
		const pending = this.#check([...this.#fields.keys()], submitter);
		const isValid = () =>
			!this.#rest.length &&
			[...this.#fields].every(([field, entry]) => {
				return !(entry.own.length || entry.schema.length) || isOff(field);
			});
		return pending ? pending.then(isValid) : isValid();
	}

	async validate() {
		flushSync();
		return (await this.#checkAll()) && !this.#outsideControl();
	}

	/** A native control with an error that is in no field: the browser shows it, as in any form. */
	#outsideControl() {
		return (Array.from(this.#element?.elements ?? []) as HTMLInputElement[]).find(
			(control) =>
				control.willValidate && !control.validity.valid && !control.closest('[data-field-root]')
		);
	}

	focusFirstError(): boolean {
		flushSync();
		const first = [...this.#fields.keys()]
			.filter((field) => field.invalid && field.element && !isOff(field))
			.sort((a, b) =>
				a.element!.compareDocumentPosition(b.element!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
			)[0];
		if (first) focusFieldControl(first.element!, first.controlId);
		// The label and the error too, and not only the control.
		const target = first?.element ?? (this.#rest.length ? this.errorElement : null);
		target?.scrollIntoView({ block: 'nearest' });
		return !!first;
	}

	#handleSubmit = (event: SubmitEvent) => {
		const form = this.#element;
		if (!form || event.target !== form) return;
		const stop = () => {
			event.preventDefault();
			event.stopImmediatePropagation();
		};
		if (this.submitting || this.validating) return stop();
		const submitter = event.submitter as HTMLButtonElement | null;
		// The hidden inputs follow the last change.
		flushSync();
		if (this.#passed || submitter?.formNoValidate) return this.#send(submitter, event);

		const active = form.ownerDocument.activeElement;
		this.#quiet = true;
		this.#speaker =
			[...this.#fields.keys()].find((field) => field.element?.contains(active)) ?? null;

		const result = this.#checkAll(submitter);
		if (!isPromise(result)) {
			if (this.#allow(result)) this.#send(submitter, event);
			else stop();
			return;
		}
		stop();
		this.validating = true;
		const changes = this.#changes;
		const resets = this.#resets;
		const isReset = () => resets !== this.#resets;
		void result
			.finally(() => isReset() || (this.validating = false))
			.then((valid) => {
				if (isReset() || !form.isConnected) return;
				// A value that changed in the meantime is validated again.
				const passed = changes === this.#changes;
				if (passed && !this.#allow(valid)) return;
				this.#passed = passed;
				form.requestSubmit(submitter?.form === form ? submitter : undefined);
				this.#passed = false;
			});
	};

	#allow(valid: boolean): boolean {
		if (!valid) {
			this.focusFirstError();
			return false;
		}
		const outside = this.#outsideControl();
		outside?.reportValidity();
		return !outside;
	}

	#send(submitter: HTMLElement | null, event: SubmitEvent) {
		this.#waiting = true;
		const { onSubmit, schema } = this.#props;
		if (!onSubmit) return;
		event.preventDefault();
		const result = onSubmit({
			values: schema ? this.#output : this.#values(submitter),
			formData: new FormData(this.#element!, submitter),
			submitter
		});
		if (!isPromise(result)) {
			if (result) this.setErrors(result);
			return;
		}
		this.submitting = true;
		void result
			.finally(() => (this.submitting = false))
			.then((errors) => errors && this.setErrors(errors as FormErrors));
	}

	#handleReset = (event: Event) => {
		if (event.target !== this.#element) return;
		this.#resetting = true;
		// The controls go back at the end of the event (see `onFormReset`), and a handler that comes
		// later can still stop it.
		setTimeout(() => {
			if (!event.defaultPrevented) {
				this.#waiting = this.submitted = this.validating = false;
				this.#schemaRun++;
				this.#resets++;
				this.#rest = NONE;
				// The fields hear of the first values, which are no change of the user.
				flushSync();
				for (const [field, entry] of this.#fields) {
					entry.check?.abort();
					Object.assign(entry, { own: NONE, schema: NONE, server: NONE, active: false });
					field.resetState();
				}
			}
			this.#resetting = false;
		});
	};

	fieldChanged(field: FormField) {
		const entry = this.#fields.get(field);
		if (!entry || this.#resetting) return;
		this.#changes++;
		if (entry.server.length) {
			entry.server = NONE;
			this.#publish(field, entry);
		}
		this.#run(field, entry, 'change');
	}

	fieldBlurred(field: FormField) {
		this.#blurred = field;
		if (!this.#pressing) this.#flushBlur();
	}

	// An error that comes between the press and the release moves the button under the pointer, and
	// the click is lost. On a phone the focus moves after the release, thus the timer.
	#flushBlur() {
		setTimeout(() => {
			const field = this.#blurred;
			if (!field || this.#pressing) return;
			this.#blurred = null;
			const entry = this.#fields.get(field);
			if (entry && field.dirty) this.#run(field, entry, 'blur');
		});
	}

	#run(field: FormField, entry: Entry, trigger: 'blur' | 'change') {
		const { validateOn = 'submit', revalidateOn = 'change' } = this.#props;
		if ((entry.active ? revalidateOn : validateOn) !== trigger) return;
		this.#quiet = false;
		void this.#check([field]);
	}
}
