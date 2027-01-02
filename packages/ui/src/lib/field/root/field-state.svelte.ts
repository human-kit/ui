import { untrack } from 'svelte';
import type { FieldControl } from '../../primitives/field-context.js';
import type { FormField, FormHost } from '../../form/root/context.js';
import { nativeControls } from '../../form/root/native-controls.js';
import type { FieldRootProps } from '../types.js';
import { NO_MESSAGES as NONE, toMessages } from './messages.js';

type Props = Record<string | symbol, unknown>;
type Tracked = {
	value: () => unknown;
	submit: boolean;
};

/** The content of a value, to compare it with the one before. The JSON of each file is `{}`. */
const contentOf = (value: unknown) =>
	JSON.stringify(value, (_, entry) =>
		// A server with an old Node.js has no `File`.
		typeof File === 'function' && entry instanceof File
			? [entry.name, entry.size, entry.lastModified]
			: entry
	);

/**
 * `props` with the getters of `extra` over it.
 *
 * A proxy and not a copy, because the names of the props can change, and because the controls write
 * a bound prop through the setter of the object that they get.
 */
function overlay<T extends object>(props: T, extra: Record<string, () => unknown>): T {
	const own = (key: string | symbol): key is string => Object.hasOwn(extra, key);
	return new Proxy(props, {
		get: (target, key) => (own(key) ? extra[key]() : Reflect.get(target, key)),
		has: (target, key) => own(key) || Reflect.has(target, key),
		ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), ...Object.keys(extra)])],
		getOwnPropertyDescriptor: (target, key) =>
			own(key)
				? { configurable: true, enumerable: true, get: extra[key] }
				: Reflect.getOwnPropertyDescriptor(target, key)
	});
}

/** What a field holds. It is the context of its parts, and the entry of the field in its form. */
export class FieldState implements FormField {
	readonly props: FieldRootProps;
	readonly id: string;
	readonly form: FormHost | undefined;
	element: HTMLDivElement | null = null;

	touched = $state(false);
	dirty = $state(false);
	/** The errors that the form found, or that a server sent. */
	#found = $state.raw(NONE);
	#hasLabel = $state(false);
	#hasDescription = $state(false);
	#persistent = $state(false);
	#hasError = $state(false);
	// The server writes the control before the parts below it. Until the parts are in, the names say
	// what the server wrote.
	#mounted = $state(false);
	// The entry itself, because a control can replace one that had the same id.
	#control = $state.raw<{ id: string }>();
	// Plain, because a cleanup reads the value that a state had before the update: the new part of an
	// `{#if}` mounts before the old one goes.
	#controls: { id: string }[] = [];
	#taken = 0;
	#parts = { label: 0, description: 0, error: 0 };
	#tracked = $state.raw<Tracked | null>(null);

	constructor(props: FieldRootProps, generatedId: string, form: FormHost | undefined) {
		this.props = props;
		this.id = untrack(() => props.id) ?? generatedId;
		this.form = form;
		this.#found = untrack(() => form?.initialErrors(this.name) ?? NONE);
	}

	get name() {
		return this.props.name;
	}
	get required() {
		return !!this.props.required;
	}
	get disabled() {
		return !!this.props.disabled;
	}
	get errors(): readonly string[] {
		const given = toMessages(this.props.error);
		return given.length ? given : this.#found;
	}
	get invalid() {
		return !!this.props.invalid || this.errors.length > 0;
	}

	get labelId() {
		return `${this.id}-field-label`;
	}
	get descriptionId() {
		return `${this.id}-field-description`;
	}
	get errorId() {
		return `${this.id}-field-error`;
	}

	/** The id that the label points at. */
	get controlId() {
		return this.#control?.id ?? this.id;
	}
	get labelledBy() {
		return this.#mounted && !this.#hasLabel ? undefined : this.labelId;
	}
	/** Whether the error part shows an error now. */
	get showsError() {
		return this.errors.length > 0 && (!this.#mounted || this.#hasError);
	}
	get describedBy() {
		const ids = [];
		const showsError = this.showsError;
		if ((!this.#mounted || this.#hasDescription) && (!showsError || this.#persistent)) {
			ids.push(this.descriptionId);
		}
		if (showsError) ids.push(this.errorId);
		return ids.join(' ') || undefined;
	}

	/** The value that a control submits only through the field, one entry for each hidden input. */
	get hiddenValues(): string[] {
		const tracked = this.#tracked;
		if (!tracked?.submit || !this.name || this.disabled) return [];
		const value = tracked.value();
		return (Array.isArray(value) ? value : [value]).filter((entry) => entry != null).map(String);
	}

	/** Follows the native events of the control: a control of this library reports its value. */
	connect(element: HTMLDivElement | null) {
		this.element = element;
		if (!element) return;
		const change = () => this.#tracked || this.changed();
		element.addEventListener('input', change);
		element.addEventListener('change', change);
		element.addEventListener('focusout', (event) => {
			// The focus is still in the field, or in the popup that it opened.
			if (element.contains(event.relatedTarget as Node | null)) return;
			if (element.querySelector('[aria-expanded=true]')) return;
			// Not at once: the browser also sends the event when Svelte removes the element with the
			// focus, and a state must not change during that update.
			queueMicrotask(() => {
				if (this.element !== element) return;
				this.touched = true;
				this.form?.fieldBlurred(this);
			});
		});
	}

	mount() {
		this.#mounted = true;
		return untrack(() => this.form?.register(this));
	}

	/** Counts a part of the field. Returns the cleanup. */
	addPart(part: 'label' | 'description' | 'error', persistent = false) {
		const count = (change: number) => {
			const present = (this.#parts[part] += change) > 0;
			if (part === 'label') this.#hasLabel = present;
			else if (part === 'error') this.#hasError = present;
			else this.#hasDescription = present;
		};
		count(1);
		if (part === 'description') this.#persistent = persistent;
		return () => count(-1);
	}

	setFound(errors: readonly string[]) {
		if (errors.length || this.#found.length) this.#found = errors;
	}

	/** The value: the one that a control reports, or the one of the native controls. */
	get value(): unknown {
		const tracked = this.#tracked;
		if (tracked) return tracked.value();
		const controls = nativeControls(this.element);
		const first = controls[0];
		if (!first) return undefined;
		if (first instanceof HTMLSelectElement && first.multiple) {
			return Array.from(first.selectedOptions, (option) => option.value);
		}
		if (first instanceof HTMLInputElement) {
			const inputs = controls as HTMLInputElement[];
			const checked = () => inputs.filter((input) => input.checked).map((input) => input.value);
			if (first.type === 'radio') return checked()[0] ?? null;
			if (first.type === 'checkbox') return inputs.length > 1 ? checked() : first.checked;
			if (first.type === 'file') return Array.from(first.files ?? []);
		}
		return first.value;
	}
	/** Whether a control reports the value, thus the field knows an empty one without the browser. */
	get tracksValue() {
		return this.#tracked !== null;
	}

	changed() {
		this.dirty = true;
		this.form?.fieldChanged(this);
	}

	resetState() {
		this.touched = this.dirty = false;
		this.#found = NONE;
	}

	/** What the control in the field gets (see `takeField`). */
	take(): FieldControl {
		// eslint-disable-next-line @typescript-eslint/no-this-alias -- for the getters of the object
		const field = this;
		const count = this.#taken++;
		const control = { id: count ? `${this.id}-${count + 1}` : this.id };
		const publish = () => (this.#control = this.#controls[0]);
		this.#controls.push(control);
		publish();
		$effect(() => () => {
			this.#controls = this.#controls.filter((entry) => entry !== control);
			if (!this.#controls.length) this.#taken = 0;
			publish();
		});

		const describe = (own: string | null | undefined) =>
			own && field.describedBy ? `${own} ${field.describedBy}` : own || field.describedBy;
		const naming = (props: Props) => ({
			'aria-labelledby': () =>
				props['aria-labelledby'] ?? (props['aria-label'] ? undefined : field.labelledBy),
			'aria-describedby': () => describe(props['aria-describedby'] as string | undefined)
		});
		const value = (props: Props) => ({ ...naming(props), name: () => props.name ?? field.name });

		return {
			id: control.id,
			get name() {
				return field.name;
			},
			get labelledBy() {
				return field.labelledBy;
			},
			get describedBy() {
				return field.describedBy;
			},
			get disabled() {
				return field.disabled;
			},
			get required() {
				return field.required;
			},
			get invalid() {
				return field.invalid;
			},
			claim(own) {
				if (own) control.id = own;
				return control.id;
			},
			describe,
			named: (props) => overlay(props, naming(props as Props)),
			rest: (props) => overlay(props, value(props as Props)),
			merge(target) {
				const props = target as Props;
				const id = this.claim(untrack(() => props.id) as string | undefined);
				return overlay(target, {
					...value(props),
					id: () => id,
					disabled: () => props.disabled || field.disabled,
					required: () => props.required || field.required,
					'aria-invalid': () => props['aria-invalid'] ?? (field.invalid ? 'true' : undefined),
					'data-invalid': () => (field.invalid ? 'true' : undefined)
				});
			},
			track(getValue, submit = false) {
				untrack(() => (field.#tracked = { value: getValue, submit }));
				let last = contentOf(untrack(getValue));
				$effect(() => {
					const next = contentOf(getValue());
					if (next === last) return;
					last = next;
					untrack(() => field.changed());
				});
				$effect(() => () => {
					if (field.#tracked?.value === getValue) field.#tracked = null;
				});
			}
		};
	}
}
