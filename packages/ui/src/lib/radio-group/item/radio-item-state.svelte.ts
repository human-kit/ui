import { untrack } from 'svelte';
import {
	shouldShowFocusVisible,
	trackInteractionModality
} from '../../primitives/input-modality.js';
import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
import { followPress } from '../../primitives/press.js';
import { writeBindable } from '../../primitives/bindable.js';
import type { ContentHost } from '../../primitives/content-host.svelte.js';
import {
	crossesBoundary,
	hiddenInputOf,
	isNativeDisabled,
	requestHiddenInputLabels
} from '../../primitives/hidden-input.js';
import {
	serverRest,
	stopRest,
	syncRest,
	type RestOwner
} from '../../primitives/rest-props.svelte.js';
import {
	applyAttributes,
	CHECKABLE_PROPS,
	CHECKED,
	DISABLED,
	FOCUS_VISIBLE,
	FOCUSED,
	INPUT_STYLE,
	PlainPart,
	PRESSED,
	READONLY,
	REQUIRED,
	serverAttributes,
	stateAttributes,
	TABBABLE,
	viewOf,
	type Attributes
} from '../../primitives/checkable.svelte.js';
import type { RadioGroupContext } from '../root/context.svelte.js';
import type { RadioGroupItemContext, RadioGroupItemState } from './context.js';

// The props that the radio renders or handles itself; the others go to the element as they are
// (see `syncRest`). A prop named like an attribute the radio renders does not replace it.
const ITEM_PROPS = new Set<string | symbol>([...CHECKABLE_PROPS, 'data-radio-group-item']);

const INDICATOR_PROPS = new Set<string | symbol>([
	...CHECKABLE_PROPS,
	'forceMount',
	'hidden',
	'aria-hidden',
	'data-radio-group-indicator'
]);

export type RadioItemProps = Record<string | symbol, unknown> & {
	children?: unknown;
	id?: string;
	value: string;
	disabled?: boolean;
	style?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
	onclick?: (event: MouseEvent) => void;
	onkeydown?: (event: KeyboardEvent) => void;
	onkeyup?: (event: KeyboardEvent) => void;
	onpointerdown?: (event: PointerEvent) => void;
	onpointerup?: (event: PointerEvent) => void;
};

// The radio, on its element and on its hidden input: the one handler of every radio finds it
// there.
const STATE = Symbol('radio');

type WithState = Element & { [STATE]?: RadioItemState };

/** The handler of every event of every radio, shared rather than a function per radio. */
export function handleRadioEvent(this: Element, event: Event) {
	(this as WithState)[STATE]?.handle(event);
}

function isSpace(event: KeyboardEvent): boolean {
	return event.key === ' ' || event.key === 'Spacebar';
}

/**
 * Everything a radio holds, in one object whose methods and getters live on the prototype. The
 * group holds the selection and the focus; the radio holds its press. It is also the context
 * that the indicator reads.
 */
export class RadioItemState implements RadioGroupItemContext, ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLSpanElement | null = null;
	readonly props: RadioItemProps;
	readonly group: RadioGroupContext;
	readonly id: string;
	readonly inputId: string;
	#pressed = $state(false);
	// The names that the `<label>` elements of the hidden input give, when the consumer gives none.
	#labelledBy = $state<string | undefined>();
	#stopFocusVisible: (() => void) | null = null;
	#applied: Attributes = {};
	#inputApplied: Attributes = {};
	#registered: string;
	readonly #owner = Symbol('radio-group-item');

	constructor(props: RadioItemProps, generatedId: string, group: RadioGroupContext) {
		this.props = props;
		this.group = group;
		const id = untrack(() => props.id) ?? generatedId;
		this.inputId = id;
		this.id = `${id}-root`;
		// Registered while the script runs, before the element exists, so the group knows the radio
		// at its first render. `sync` repeats it with the element attached, which is what gives the
		// group its DOM order.
		const value = (this.#registered = untrack(() => props.value));
		group.registerRadio(value, {
			isDisabled: untrack(() => Boolean(props.disabled)),
			owner: this.#owner
		});
	}

	get content() {
		return this.props.children as ContentHost['content'];
	}

	get value() {
		return this.props.value;
	}

	/** Everything the radio shows, in one number. */
	get view(): number {
		const group = this.group;
		const value = this.props.value;
		return (
			(group.isSelected(value) ? CHECKED : 0) |
			(group.isRadioDisabled(value) ? DISABLED : 0) |
			(group.isReadOnly ? READONLY : 0) |
			(group.isRequired ? REQUIRED : 0) |
			(group.isFocused(value) ? FOCUSED : 0) |
			(group.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
			(group.getTabIndex(value) === 0 ? TABBABLE : 0) |
			(this.#pressed ? PRESSED : 0)
		);
	}

	get state(): RadioGroupItemState {
		return this.group.isSelected(this.props.value) ? 'checked' : 'unchecked';
	}
	get pressed() {
		return this.#pressed && !this.#isBlocked();
	}
	get isChecked() {
		return this.group.isSelected(this.props.value);
	}
	get isDisabled() {
		return this.group.isRadioDisabled(this.props.value);
	}
	get isReadOnly() {
		return this.group.isReadOnly;
	}
	get required() {
		return this.group.isRequired;
	}
	get focused() {
		return this.group.isFocused(this.props.value);
	}
	get focusVisible() {
		return this.group.isFocusVisible(this.props.value);
	}

	#isBlocked(): boolean {
		return (
			this.group.isRadioDisabled(this.props.value) ||
			this.group.isReadOnly ||
			isNativeDisabled(this.element)
		);
	}

	select(event?: Event) {
		if (untrack(() => this.#isBlocked())) return;
		this.group.selectValue(this.props.value);
		const element = this.element;
		if (event && element && document.activeElement !== element) element.focus();
	}

	connect(element: Element | null) {
		const props = this.props;
		if (element) {
			(element as WithState)[STATE] = this;
			const input = hiddenInputOf(element);
			if (input) {
				(input as WithState)[STATE] = this;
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

	/** Leaves the group, as the radio goes away. */
	unregister() {
		this.group.unregisterRadio(this.#registered, this.#owner);
	}

	#rootAttributes(view: number): Attributes {
		const props = this.props;
		const ariaLabel = props['aria-label'];
		return {
			id: this.id,
			tabindex: view & DISABLED ? undefined : view & TABBABLE ? 0 : -1,
			'aria-checked': view & CHECKED ? 'true' : 'false',
			'aria-disabled': (view & DISABLED) !== 0,
			'aria-label': ariaLabel,
			'aria-labelledby': props['aria-labelledby'] ?? (ariaLabel ? undefined : this.#labelledBy),
			...stateAttributes(view),
			style: props.style ? `${props.style};position:relative` : 'position:relative'
		};
	}

	#inputAttributes(): Attributes {
		const group = this.group;
		return {
			id: this.inputId,
			name: group.name,
			value: this.props.value,
			form: group.form
		};
	}

	/**
	 * Keeps the registration with the group, and applies the attributes of the radio and of its
	 * hidden input, and the props that the radio does not handle. Called from one effect, which
	 * then tracks everything they read.
	 */
	sync() {
		const element = this.element;
		if (!element) return;
		const props = this.props;
		const value = props.value;
		const isDisabled = Boolean(props.disabled);
		const group = this.group;
		untrack(() => {
			const isMoved = this.#registered !== value;
			if (isMoved) group.unregisterRadio(this.#registered, this.#owner);
			this.#registered = value;
			group.registerRadio(value, { isDisabled, element, owner: this.#owner });
			// The focus stays on the element, which has another value now.
			if (isMoved && element.matches(':focus')) group.setFocusedValue(value);
		});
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
		}
		syncRest(this, element, props, ITEM_PROPS);
	}

	#setFocusVisible(visible: boolean) {
		if (this.group.isFocused(this.props.value)) this.group.setFocusVisible(visible);
	}

	/** One handler for every event of the radio and of its hidden input. */
	handle(event: Event) {
		const props = this.props;
		const group = this.group;
		const value = props.value;
		const root = event.currentTarget as HTMLSpanElement;
		switch (event.type) {
			case 'click': {
				if (root !== this.element) {
					// The click of a `<label>` on the hidden input: the page must not see it. The browser
					// took the check from the other radio for it, and a refused click gives it back.
					event.stopPropagation();
					if (this.#isBlocked()) event.preventDefault();
					return;
				}
				trackInteractionModality(event, root);
				if (!event.defaultPrevented) {
					event.preventDefault();
					this.select(event);
				}
				props.onclick?.(event as MouseEvent);
				return;
			}
			case 'keydown': {
				const key = event as KeyboardEvent;
				if (!event.defaultPrevented && isSpace(key)) {
					trackInteractionModality(event, root);
					group.setFocusVisible(group.isFocused(value) ? true : shouldShowFocusVisible(root));
					event.preventDefault();
					if (!(key.repeat && this.#pressed) && !this.#isBlocked()) this.#pressed = true;
				}
				props.onkeydown?.(key);
				return;
			}
			case 'keyup': {
				const key = event as KeyboardEvent;
				if (!event.defaultPrevented && isSpace(key)) {
					trackInteractionModality(event, root);
					event.preventDefault();
					const shouldSelect = this.#pressed;
					this.#pressed = false;
					if (shouldSelect) this.select(event);
				}
				props.onkeyup?.(key);
				return;
			}
			case 'pointerdown': {
				const pointer = event as PointerEvent;
				trackInteractionModality(event, root);
				group.setFocusVisible(false);
				if (this.#isBlocked()) {
					event.preventDefault();
					this.#pressed = false;
				} else if (pointer.button === 0) {
					this.#pressed = true;
					followPress(pointer, () => (this.#pressed = false));
				}
				props.onpointerdown?.(pointer);
				return;
			}
			case 'pointerup': {
				const pointer = event as PointerEvent;
				if (pointer.button === 0) this.#pressed = false;
				props.onpointerup?.(pointer);
				return;
			}
			// `pointerover` / `pointerout` stand in for `pointerenter` / `pointerleave`, which Svelte
			// cannot delegate: those cost two listeners on every radio.
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (crossesBoundary(pointer) && !this.#isBlocked() && (pointer.buttons & 1) === 1) {
					this.#pressed = true;
				}
				return;
			}
			case 'pointerout':
				if (crossesBoundary(event as PointerEvent)) this.#pressed = false;
				return;
			// `focusin` / `focusout` stand in for `focus` / `blur` for the same reason.
			case 'focusin':
				if (event.target !== root) return;
				group.setFocusedValue(value);
				group.setFocusVisible(shouldShowFocusVisible(root));
				// The focus ring must appear when a pointer press is followed by a key press, and the
				// modality alone changes there — no focus event fires to re-read it.
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = followFocusVisible(root, (visible) =>
					this.#setFocusVisible(visible)
				);
				return;
			case 'focusout':
				if (event.target !== root) return;
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = null;
				if (group.isFocused(value)) {
					group.setFocusedValue(null);
					group.setFocusVisible(false);
				}
				this.#pressed = false;
				return;
			// The `change` of the hidden input: a click on a `<label>` of the radio, or a script.
			case 'change': {
				const input = event.currentTarget as HTMLInputElement;
				if (!this.#isBlocked()) group.selectValue(value);
				input.checked = group.isSelected(value);
				return;
			}
		}
	}

	/** What the server renders for the radio. Only the server snippet calls it. */
	serverRoot(): Attributes {
		return {
			...serverRest(this.props, ITEM_PROPS),
			role: 'radio',
			'data-radio-group-item': 'true',
			...serverAttributes(this.#rootAttributes(this.view))
		};
	}

	/** What the server renders for the hidden input. Only the server snippet calls it. */
	serverInput(): Attributes {
		const view = this.view;
		return {
			...serverAttributes(this.#inputAttributes()),
			tabindex: '-1',
			type: 'radio',
			checked: (view & CHECKED) !== 0,
			disabled: (view & DISABLED) !== 0,
			required: (view & REQUIRED) !== 0,
			'aria-hidden': 'true',
			'data-radio-group-input': 'true',
			style: INPUT_STYLE
		};
	}
}

/** An indicator: the state attributes of its radio, and its own props. */
export class RadioIndicatorState extends PlainPart {
	readonly root: RadioGroupItemContext;

	constructor(props: Record<string | symbol, unknown>, root: RadioGroupItemContext) {
		super(props, INDICATOR_PROPS);
		this.root = root;
	}

	attributes(): Attributes {
		const view = viewOf(this.root);
		// Rendered while not checked only with `forceMount`.
		const hidden = (view & CHECKED) === 0;
		return {
			...stateAttributes(view),
			hidden: hidden ? '' : undefined,
			'aria-hidden': hidden ? 'true' : undefined
		};
	}
}
