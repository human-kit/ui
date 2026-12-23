import { untrack, type Snippet } from 'svelte';
import { shouldShowFocusVisible, trackInteractionModality } from './input-modality.js';
import { followFocusVisible } from './focus-visible.svelte.js';
import { writeBindable } from './bindable.js';
import { hostContent, type ContentHost } from './content-host.svelte.js';
import {
	crossesBoundary,
	hiddenInputOf,
	onFormReset,
	pressKeyOf,
	requestHiddenInputLabels
} from './hidden-input.js';
import { serverRest, stopRest, syncRest, type RestOwner } from './rest-props.svelte.js';

/**
 * The parts of the controls that stand on a hidden native `<input>` (a switch, a checkbox, a
 * radio), rendered without a spread, a binding or a block on the client.
 *
 * A spread (`<span {...rest}>`) and the attributes of a template bring a large part of the
 * runtime of Svelte into the bundle (attribute diffing, class and style handling, `<select>`
 * bindings), and a block per element costs memory and mount time on a page of a thousand
 * controls. Here the template holds only the fixed attributes and the delegated handlers; one
 * effect per element (`syncedContent`) sets the rest, through `sync`. The server renders the
 * same attributes with a spread.
 */

// Interaction flags and the rendered state, in one number: a signal for each flag of each
// control is memory and mount time that buys nothing until the user interacts.
export const PRESSED = 1;
export const FOCUSED = 2;
export const FOCUS_VISIBLE = 4;
export const CHECKED = 8;
export const DISABLED = 16;
export const READONLY = 32;
export const REQUIRED = 64;
export const INDETERMINATE = 128;
export const TABBABLE = 256;

export type Attributes = Record<string, unknown>;

/** The style of the hidden input, the same literal as in the client templates. */
export const INPUT_STYLE =
	'position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;';

/**
 * Sets the attributes of `next` that changed since `applied`: `true` is `"true"`, and `false`,
 * `null` and `undefined` remove the attribute.
 */
export function applyAttributes(element: Element, applied: Attributes, next: Attributes) {
	for (const name in next) {
		let value = next[name];
		value = value == null || value === false ? undefined : String(value);
		if (applied[name] === value) continue;
		applied[name] = value;
		if (value === undefined) element.removeAttribute(name);
		else element.setAttribute(name, value as string);
	}
}

/** The attributes of `next` as the server renders them: without the ones that are off. */
export function serverAttributes(next: Attributes): Attributes {
	const out: Attributes = {};
	for (const name in next) {
		const value = next[name];
		if (value != null && value !== false) out[name] = value === true ? 'true' : value;
	}
	return out;
}

/** The state attributes that a control and the parts inside it (a thumb, an indicator) share. */
export function stateAttributes(view: number): Attributes {
	return {
		'data-checked': (view & CHECKED) !== 0,
		'data-unchecked': (view & (CHECKED | INDETERMINATE)) === 0,
		'data-indeterminate': (view & INDETERMINATE) !== 0,
		'data-pressed': (view & PRESSED) !== 0 && (view & (DISABLED | READONLY)) === 0,
		'data-disabled': (view & DISABLED) !== 0,
		'data-readonly': (view & READONLY) !== 0,
		'data-required': (view & REQUIRED) !== 0,
		'data-focused': (view & FOCUSED) !== 0,
		'data-focus-visible': (view & FOCUS_VISIBLE) !== 0 && (view & DISABLED) === 0
	};
}

/** The getters of the context of a control, which a part inside it reads. */
export type CheckableView = {
	isChecked: boolean;
	isIndeterminate?: boolean;
	isDisabled: boolean;
	isReadOnly: boolean;
	required: boolean;
	pressed: boolean;
	focused: boolean;
	focusVisible: boolean;
};

/** The view of a control, from the getters of its context. */
export function viewOf(context: CheckableView): number {
	return (
		(context.isChecked ? CHECKED : 0) |
		(context.isIndeterminate ? INDETERMINATE : 0) |
		(context.pressed ? PRESSED : 0) |
		(context.isDisabled ? DISABLED : 0) |
		(context.isReadOnly ? READONLY : 0) |
		(context.required ? REQUIRED : 0) |
		(context.focused ? FOCUSED : 0) |
		(context.focusVisible ? FOCUS_VISIBLE : 0)
	);
}

/**
 * The content of a part, then the one effect that applies its attributes (`sync`). A plain
 * `$effect.pre` costs less to make than an attribute of the template. Typed as a snippet, so
 * that `{@render}` takes it.
 */
export const syncedContent = ((anchor: Node, getState: () => ContentHost & { sync(): void }) => {
	(hostContent as unknown as (anchor: Node, getState: () => ContentHost) => void)(anchor, getState);
	const state = getState();
	$effect.pre(() => {
		state.sync();
	});
}) as unknown as Snippet<[ContentHost & { sync(): void }]>;

/** A part that renders its children and its props on one element, with no state of its own. */
export class PlainPart implements ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLElement | null = null;
	readonly props: Record<string | symbol, unknown>;
	readonly own: ReadonlySet<string | symbol>;
	#applied: Attributes = {};
	// The element that `#applied` and `rest` belong to.
	#appliedOn: Element | null = null;

	constructor(props: Record<string | symbol, unknown>, own: ReadonlySet<string | symbol>) {
		this.props = props;
		this.own = own;
	}

	get content() {
		return this.props.children as ContentHost['content'];
	}

	connect(element: Element | null) {
		this.element = element as HTMLElement | null;
		// A new element (a part inside an `{#if}` that shows again): what was applied belongs to
		// the old one.
		if (element && element !== this.#appliedOn) {
			if (this.#appliedOn) {
				this.#applied = {};
				if (this.rest) stopRest(this);
			}
			this.#appliedOn = element;
		}
		// Gone for good, unless the same effect renders a new snippet right away.
		if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
	}

	/** The attributes that follow the state. */
	attributes(): Attributes {
		return {};
	}

	sync() {
		const element = this.element;
		if (!element) return;
		applyAttributes(element, this.#applied, this.attributes());
		syncRest(this, element, this.props, this.own);
	}

	/** What the server renders: the props, the `fixed` attributes and the state. */
	serverAttributes(fixed: Attributes): Attributes {
		return {
			...serverRest(this.props, this.own),
			...fixed,
			...serverAttributes(this.attributes())
		};
	}
}

export type CheckableProps = Record<string | symbol, unknown> & {
	children?: unknown;
	id?: string;
	name?: string;
	value?: string;
	form?: string;
	disabled?: boolean;
	readonly?: boolean;
	required?: boolean;
	style?: string;
	tabindex?: number;
	'aria-label'?: string;
	'aria-labelledby'?: string;
	onclick?: (event: MouseEvent) => void;
	onkeydown?: (event: KeyboardEvent) => void;
	onkeyup?: (event: KeyboardEvent) => void;
	onpointerdown?: (event: PointerEvent) => void;
	onpointerup?: (event: PointerEvent) => void;
};

/** The props that every control renders or handles itself. */
export const CHECKABLE_PROPS: readonly string[] = [
	'$$slots',
	'$$events',
	'$$legacy',
	'children',
	'element',
	'id',
	'name',
	'value',
	'form',
	'disabled',
	'readonly',
	'required',
	'style',
	'tabindex',
	'role',
	'aria-label',
	'aria-labelledby',
	'aria-checked',
	'aria-disabled',
	'aria-readonly',
	'aria-required',
	'data-checked',
	'data-unchecked',
	'data-indeterminate',
	'data-pressed',
	'data-disabled',
	'data-readonly',
	'data-required',
	'data-focused',
	'data-focus-visible',
	'onclick',
	'onkeydown',
	'onkeyup',
	'onpointerdown',
	'onpointerup'
];

// The control, on its element and on its hidden input: the one handler of every control finds
// it there.
const STATE = Symbol('checkable');

type WithState = Element & { [STATE]?: Checkable };

/** The handler of every event of every control, shared rather than a function per control. */
export function handleCheckableEvent(this: Element, event: Event) {
	(this as WithState)[STATE]?.handle(event);
}

/**
 * A control that a press toggles (a switch, a checkbox), in one object whose methods and getters
 * live on the prototype. It is also the context that the parts inside it read.
 */
export abstract class Checkable implements ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLSpanElement | null = null;
	/** The props object that the component got, not a rest copy (see `Button.Root`). */
	readonly props: CheckableProps;
	readonly id: string;
	readonly inputId: string;
	readonly #own: ReadonlySet<string | symbol>;
	#flags = $state(0);
	// The names that the `<label>` elements of the hidden input give, when the consumer gives none.
	#labelledBy = $state<string | undefined>();
	// For each bindable prop that has no binding to write, its value when the control took the
	// state over: the control shows its own state until the parent passes another value.
	#bases: Record<string, unknown> = {};
	// Not reactive: nothing renders the key, only the handlers compare it.
	#pressedKey: 'Enter' | 'Space' | null = null;
	#stopFocusVisible: (() => void) | null = null;
	#applied: Attributes = {};
	#inputApplied: Attributes = {};

	constructor(props: CheckableProps, generatedId: string, own: ReadonlySet<string | symbol>) {
		this.props = props;
		this.#own = own;
		const id = untrack(() => props.id) ?? generatedId;
		this.inputId = id;
		this.id = `${id}-root`;
	}

	get content() {
		return this.props.children as ContentHost['content'];
	}

	/** The state bits (`CHECKED`, `INDETERMINATE`, `DISABLED`, ...), without the interaction. */
	protected abstract get status(): number;

	/** Everything the control shows, in one number. */
	get view(): number {
		return this.#flags | this.status;
	}

	/** Sets the state that a press, a label or the form asks for. */
	protected abstract publish(checked: boolean, event?: Event): void;

	/** The state that the form reset restores. */
	protected abstract reset(): void;

	/**
	 * Whether the Enter key presses the control, as the Space key does. A native checkbox does not
	 * toggle on Enter: the key submits its form. A native switch has no rule for it, and the
	 * library switch keeps the Enter key as a press.
	 */
	protected get togglesOnEnter(): boolean {
		return true;
	}

	/** The default action of an Enter key that does not press: the submission of the form. */
	protected submitForm(_form: HTMLFormElement, _key: KeyboardEvent): void {}

	/** The next state of a press. */
	protected next(): boolean {
		return (untrack(() => this.view) & CHECKED) === 0;
	}

	/**
	 * Writes a bindable prop to the binding of the parent, or, without one, remembers the value
	 * the parent passes, to show the state of the control until the parent passes another one.
	 */
	protected write(key: string, value: unknown) {
		const current = this.props[key];
		if (!writeBindable(this.props, key, value)) this.#bases[key] = current;
	}

	/**
	 * Whether the control shows `held` rather than the bindable prop `key`: true from a `write`
	 * that found no binding, until the parent passes another value.
	 */
	protected holds(key: string): boolean {
		const bases = this.#bases;
		if (!(key in bases)) return false;
		if (Object.is(this.props[key], bases[key])) return true;
		// The parent passed another value: the control follows it again.
		delete bases[key];
		return false;
	}

	get inputRef() {
		return hiddenInputOf(this.element);
	}
	get isChecked() {
		return (this.view & CHECKED) !== 0;
	}
	get isDisabled() {
		return (this.view & DISABLED) !== 0;
	}
	get isReadOnly() {
		return (this.view & READONLY) !== 0;
	}
	get required() {
		return (this.view & REQUIRED) !== 0;
	}
	get pressed() {
		const view = this.view;
		return (view & PRESSED) !== 0 && (view & (DISABLED | READONLY)) === 0;
	}
	get focused() {
		return (this.view & FOCUSED) !== 0;
	}
	get focusVisible() {
		const view = this.view;
		return (view & FOCUS_VISIBLE) !== 0 && (view & DISABLED) === 0;
	}

	/** The root finds its hidden input from its own element; nothing needs to register it. */
	setInputRef() {}

	#isBlocked(): boolean {
		return (untrack(() => this.status) & (DISABLED | READONLY)) !== 0;
	}

	/** Sets the checked state, unless the control is disabled or read-only. */
	setChecked(checked: boolean, event?: Event) {
		if (this.#isBlocked()) return;
		this.publish(checked, event);
	}

	/** Moves the focus to the control after a change that an event made. */
	protected focusAfter(event?: Event) {
		const element = this.element;
		if (event && element && document.activeElement !== element) element.focus();
	}

	#setFlag(flag: number, on: boolean) {
		const flags = this.#flags;
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) this.#flags = next;
	}

	#clearPressState() {
		this.#setFlag(PRESSED, false);
		this.#pressedKey = null;
	}

	#requestNativeToggle(event?: Event) {
		if (this.#isBlocked()) return;
		const input = hiddenInputOf(this.element);
		if (input) input.click();
		else this.setChecked(this.next(), event);
	}

	connect(element: Element | null) {
		const props = this.props;
		if (element) {
			(element as WithState)[STATE] = this;
			const input = hiddenInputOf(element);
			if (input) {
				(input as WithState)[STATE] = this;
				const reset = () => {
					this.reset();
					input.checked = this.isChecked;
				};
				// The element comes before it is in the document, and the form reset listens on the
				// document that the input ends up in.
				if (input.isConnected) onFormReset(input, reset);
				else queueMicrotask(() => input.isConnected && onFormReset(input, reset));
				if (!untrack(() => props['aria-label'] || props['aria-labelledby'])) {
					requestHiddenInputLabels(input, this.id, (ids) => (this.#labelledBy = ids));
				}
			}
		}
		this.element = element as HTMLSpanElement | null;
		writeBindable(props, 'element', element);
		// Gone for good, unless the same effect renders a new snippet right away.
		if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
	}

	/** The attributes of the root that follow the view. */
	#rootAttributes(view: number): Attributes {
		const props = this.props;
		const ariaLabel = props['aria-label'];
		return {
			id: this.id,
			tabindex: view & DISABLED ? undefined : (props.tabindex ?? 0),
			'aria-checked': view & INDETERMINATE ? 'mixed' : view & CHECKED ? 'true' : 'false',
			'aria-disabled': (view & DISABLED) !== 0,
			'aria-readonly': (view & READONLY) !== 0,
			'aria-required': (view & REQUIRED) !== 0,
			'aria-label': ariaLabel,
			'aria-labelledby': props['aria-labelledby'] ?? (ariaLabel ? undefined : this.#labelledBy),
			...stateAttributes(view),
			style: props.style ? `${props.style};position:relative` : 'position:relative'
		};
	}

	/** The `name` of the hidden input. */
	protected get name(): string | undefined {
		return this.props.name;
	}

	/** The attributes of the hidden input that are not in the template. */
	#inputAttributes(): Attributes {
		const props = this.props;
		return { id: this.inputId, name: this.name, value: props.value ?? 'on', form: props.form };
	}

	/**
	 * Applies the attributes of the root and of its hidden input, and the props that the root
	 * does not handle. Called from one effect, which then tracks everything they read.
	 */
	sync() {
		const element = this.element;
		if (!element) return;
		const view = this.view;
		applyAttributes(element, this.#applied, this.#rootAttributes(view));
		const input = hiddenInputOf(element);
		if (input) {
			applyAttributes(input, this.#inputApplied, this.#inputAttributes());
			const checked = (view & CHECKED) !== 0;
			if (input.checked !== checked) input.checked = checked;
			const disabled = (view & DISABLED) !== 0;
			if (input.disabled !== disabled) input.disabled = disabled;
			const required = (view & REQUIRED) !== 0;
			if (input.required !== required) input.required = required;
			const readonly = (view & READONLY) !== 0;
			if (input.readOnly !== readonly) input.readOnly = readonly;
		}
		syncRest(this, element, this.props, this.#own);
	}

	/**
	 * One handler for every event of the root and of the hidden input. The handlers of the
	 * consumer that the root takes over run in the same order as before.
	 */
	handle(event: Event) {
		const props = this.props;
		const root = event.currentTarget as HTMLSpanElement;
		const type = event.type;
		switch (type) {
			case 'click': {
				props.onclick?.(event as MouseEvent);
				trackInteractionModality(event, root);
				if (event.defaultPrevented) return;
				event.preventDefault();
				this.#requestNativeToggle(event);
				return;
			}
			case 'keydown':
			case 'keyup': {
				const key = event as KeyboardEvent;
				let pressKey = event.defaultPrevented ? null : pressKeyOf(key);
				// An Enter key that does not press is the key of the form: it is left alone, with no
				// `preventDefault`, and it submits the form after the handler of the consumer.
				const submits = pressKey === 'Enter' && !this.togglesOnEnter;
				if (submits) pressKey = null;
				if (pressKey) {
					trackInteractionModality(event, root);
					this.#setFlag(FOCUS_VISIBLE, this.#flags & FOCUSED ? true : shouldShowFocusVisible(root));
					event.preventDefault();
					if (type === 'keydown') {
						if (!(key.repeat && this.#flags & PRESSED)) {
							this.#setFlag(PRESSED, true);
							this.#pressedKey = pressKey;
						}
					} else {
						const shouldToggle = (this.#flags & PRESSED) !== 0 && this.#pressedKey === pressKey;
						this.#clearPressState();
						if (shouldToggle) this.#requestNativeToggle(event);
					}
				}
				(type === 'keydown' ? props.onkeydown : props.onkeyup)?.(key);
				if (submits && type === 'keydown' && !key.repeat) {
					const form = hiddenInputOf(this.element)?.form;
					if (form) this.submitForm(form, key);
				}
				return;
			}
			case 'pointerdown': {
				const pointer = event as PointerEvent;
				trackInteractionModality(event, root);
				this.#setFlag(FOCUS_VISIBLE, false);
				if (this.#isBlocked()) {
					event.preventDefault();
					this.#clearPressState();
				} else if (pointer.button === 0) {
					this.#setFlag(PRESSED, true);
					this.#pressedKey = null;
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every control for the life of the page.
					root.addEventListener('pointercancel', handleCheckableEvent, { once: true });
				}
				props.onpointerdown?.(pointer);
				return;
			}
			case 'pointerup': {
				const pointer = event as PointerEvent;
				if (pointer.button === 0 && this.#pressedKey === null) this.#setFlag(PRESSED, false);
				props.onpointerup?.(pointer);
				return;
			}
			case 'pointercancel':
				this.#clearPressState();
				return;
			// `pointerover` / `pointerout` stand in for `pointerenter` / `pointerleave`, which Svelte
			// cannot delegate: those cost two listeners on every control.
			case 'pointerover':
			case 'pointerout': {
				const pointer = event as PointerEvent;
				if (!crossesBoundary(pointer) || this.#pressedKey !== null) return;
				if (type === 'pointerout') this.#setFlag(PRESSED, false);
				else if (!this.#isBlocked() && (pointer.buttons & 1) === 1) this.#setFlag(PRESSED, true);
				return;
			}
			// `focusin` / `focusout` stand in for `focus` / `blur` for the same reason.
			case 'focusin':
				if (event.target !== root) return;
				this.#setFlag(FOCUSED, true);
				this.#setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(root));
				// The focus ring must appear when a pointer press is followed by a key press, and
				// the modality alone changes there — no focus event fires to re-read it.
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = followFocusVisible(root, (visible) =>
					this.#setFlag(FOCUS_VISIBLE, visible)
				);
				return;
			case 'focusout':
				if (event.target !== root) return;
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = null;
				this.#setFlag(FOCUSED | FOCUS_VISIBLE, false);
				this.#clearPressState();
				return;
			// The `change` of the hidden input: a click on the control, on a label, or a script.
			case 'change': {
				const input = event.currentTarget as HTMLInputElement;
				if (!this.#isBlocked()) this.publish(input.checked, event);
				// Keep the native input in sync when the change is refused: disabled, read-only, or
				// a controlled parent that keeps its value.
				input.checked = untrack(() => this.isChecked);
				input.indeterminate = false;
				return;
			}
		}
	}

	/** What the server renders for the root. Only the server snippets call it. */
	serverRoot(fixed: Attributes): Attributes {
		return {
			...serverRest(this.props, this.#own),
			...fixed,
			...serverAttributes(this.#rootAttributes(this.view))
		};
	}

	/** What the server renders for the hidden input. Only the server snippets call it. */
	serverInput(fixed: Attributes): Attributes {
		const view = this.view;
		return {
			...serverAttributes(this.#inputAttributes()),
			...fixed,
			tabindex: '-1',
			type: 'checkbox',
			checked: (view & CHECKED) !== 0,
			disabled: (view & DISABLED) !== 0,
			required: (view & REQUIRED) !== 0,
			readonly: (view & READONLY) !== 0,
			'aria-hidden': 'true',
			style: INPUT_STYLE
		};
	}
}
