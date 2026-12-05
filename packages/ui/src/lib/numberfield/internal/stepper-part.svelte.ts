import type { Snippet } from 'svelte';
import {
	BUTTON_EVENT_PROPS,
	ButtonInteraction,
	FOCUSED,
	FOCUS_VISIBLE,
	HOVERED,
	PRESSED,
	forwardButtonEvent
} from '../../primitives/button-interaction.svelte.js';
import { ElementPart } from '../../primitives/element-part.js';
import type { NumberFieldContext } from '../root/context.js';

// The props that a stepper renders or handles itself: a prop of the same name does not replace
// them.
const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
	...BUTTON_EVENT_PROPS,
	'id',
	'type',
	'tabindex',
	'aria-label',
	'aria-controls',
	'disabled',
	'class',
	'data-number-field-increment',
	'data-number-field-decrement',
	'data-disabled',
	'data-readonly',
	'data-invalid',
	'data-scrubbing',
	'data-button-root',
	'data-hovered',
	'data-pressed',
	'data-focused',
	'data-focus-visible'
]);

type Props = Record<string | symbol, unknown> & { id?: string | null };

/**
 * The state of `NumberField.Increment` and `NumberField.Decrement`: the element of the button
 * (see `ElementPart`), its hover, press and focus state, and the press that steps the value, and
 * steps it again while it is held.
 *
 * The two parts render their own `<button>` with it, instead of one shared component inside each:
 * a component per stepper is memory and mount time on a page with many fields.
 */
export class StepperPart extends ElementPart {
	readonly field: NumberFieldContext;
	readonly direction: 1 | -1;
	readonly generatedId: string;
	// The hover, press and focus state of a `Button.Root`, without its component.
	readonly interaction = new ButtonInteraction();
	#repeatDelay: ReturnType<typeof setTimeout> | null = null;
	#repeatInterval: ReturnType<typeof setInterval> | null = null;
	#steppedOnPointerDown = false;

	readonly isStepDisabled = $derived.by(() => {
		const field = this.field;
		if (field.isDisabled || field.isReadOnly) return true;
		const value = field.value;
		if (value === null) return false;
		return this.direction === 1
			? field.max !== undefined && value >= field.max
			: field.min !== undefined && value <= field.min;
	});

	constructor(
		field: NumberFieldContext,
		direction: 1 | -1,
		props: Props,
		generatedId: string,
		content: () => Snippet | undefined
	) {
		super(props, OWN_PROPS, undefined, undefined, content);
		this.field = field;
		this.direction = direction;
		this.generatedId = generatedId;
	}

	get id(): string {
		return (this.props as Props).id ?? this.generatedId;
	}

	get ariaLabel(): string {
		return this.direction === 1 ? this.field.incrementAriaLabel : this.field.decrementAriaLabel;
	}

	get hovered() {
		return (this.interaction.flags & HOVERED) !== 0 && !this.isStepDisabled;
	}

	get pressed() {
		return (this.interaction.flags & PRESSED) !== 0 && !this.isStepDisabled;
	}

	get focused() {
		return (this.interaction.flags & FOCUSED) !== 0;
	}

	get focusVisible() {
		return (this.interaction.flags & FOCUS_VISIBLE) !== 0 && !this.isStepDisabled;
	}

	#clearRepeatTimers() {
		if (this.#repeatDelay !== null) {
			clearTimeout(this.#repeatDelay);
			this.#repeatDelay = null;
		}
		if (this.#repeatInterval !== null) {
			clearInterval(this.#repeatInterval);
			this.#repeatInterval = null;
		}
	}

	// The button of the hold, which listens for the pointer leaving it while the hold lasts.
	#holdTarget: EventTarget | null = null;

	#stopRepeat = () => {
		this.#clearRepeatTimers();
		this.#holdTarget?.removeEventListener('pointerleave', this.#stopRepeat);
		this.#holdTarget = null;
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointerup', this.#stopRepeat);
		window.removeEventListener('pointercancel', this.#stopRepeat);
	};

	#step(event: Event): boolean {
		if (this.isStepDisabled) return false;
		const field = this.field;
		field.stepBy(this.direction, {
			reason: this.direction === 1 ? 'increment-press' : 'decrement-press',
			event
		});
		field.inputRef?.focus();
		field.syncFocusWithin();
		return true;
	}

	#startRepeat(event: Event) {
		this.#stopRepeat();
		// The button disables itself at the bound, which can suppress its own pointerup; listen on
		// window so the hold always ends with the press.
		window.addEventListener('pointerup', this.#stopRepeat);
		window.addEventListener('pointercancel', this.#stopRepeat);
		// A pointer that leaves the button ends the hold too. Listened for the hold only, rather
		// than on every stepper for the life of the page.
		this.#holdTarget = event.currentTarget;
		this.#holdTarget?.addEventListener('pointerleave', this.#stopRepeat);
		// A stepper that leaves the page during a hold ends the hold here, and not in an
		// `onDestroy`: that would be one more effect in each stepper, for a hold that is rare.
		this.#repeatDelay = setTimeout(() => {
			if (!this.element?.isConnected) return this.#stopRepeat();
			this.#repeatInterval = setInterval(() => {
				if (!this.element?.isConnected || !this.#step(event)) this.#stopRepeat();
			}, 60);
		}, 400);
	}

	/** The one handler of every event of the button, which Svelte delegates to the root of the app. */
	handleEvent = (event: Event) => {
		const props = this.props;
		this.interaction.update(event, this.isStepDisabled, this.handleEvent);
		switch (event.type) {
			case 'click':
				if (event.defaultPrevented) return;
				if (!this.#steppedOnPointerDown) this.#step(event);
				this.#steppedOnPointerDown = false;
				break;
			case 'mousedown':
				if (event.defaultPrevented) return;
				// The focus stays on the input. The handler of the consumer runs all the same.
				event.preventDefault();
				callHandler(props.onmousedown, event);
				return;
			case 'pointerdown':
				if (event.defaultPrevented || (event as PointerEvent).button !== 0) return;
				event.preventDefault();
				this.#steppedOnPointerDown = this.#step(event);
				if (this.#steppedOnPointerDown) this.#startRepeat(event);
				callHandler(props.onpointerdown, event);
				return;
			case 'pointerup':
				this.#stopRepeat();
				break;
			case 'pointercancel':
				this.#stopRepeat();
				this.#steppedOnPointerDown = false;
				return;
		}
		forwardButtonEvent(props, event);
	};
}

function callHandler(handler: unknown, event: Event) {
	if (typeof handler === 'function') handler.call(event.currentTarget, event);
}
