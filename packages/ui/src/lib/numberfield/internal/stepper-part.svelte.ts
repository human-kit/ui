import type { Snippet } from 'svelte';
import { ElementPart } from '../../primitives/element-part.js';
import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
import {
	shouldShowFocusVisible,
	trackInteractionModality
} from '../../primitives/input-modality.js';
import { followPress } from '../../primitives/press.js';
import type { NumberFieldContext } from '../root/context.js';

// The attributes that a stepper renders itself: a prop of the same name does not replace them.
// The handlers of the consumer are not among them: they reach the element with the other props,
// and run after the handler of the stepper.
const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
	'id',
	'type',
	'tabindex',
	'aria-label',
	'aria-controls',
	'disabled',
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

// The interaction state of a stepper in one signal.
const HOVERED = 1;
const PRESSED = 2;
const FOCUSED = 4;
const FOCUS_VISIBLE = 8;

type Props = Record<string | symbol, unknown> & { id?: string | null };

/**
 * The state of `NumberField.Increment` and `NumberField.Decrement`: the element of the button
 * (see `ElementPart`), its hover, press and focus state, and the press that steps the value, and
 * steps it again while it is held.
 *
 * A stepper is out of the tab order and keeps the focus on the input when it is pressed, so it
 * has no keyboard press of its own: an `Enter` or a `Space` on it (after a focus by script) is a
 * `click`, which steps.
 */
export class StepperPart extends ElementPart {
	readonly field: NumberFieldContext;
	readonly direction: 1 | -1;
	readonly generatedId: string;
	#flags = $state(0);
	#repeatDelay: ReturnType<typeof setTimeout> | undefined;
	#repeatInterval: ReturnType<typeof setInterval> | undefined;
	#steppedOnPointerDown = false;
	// The press is a finger or a pen: it steps when it ends (or when it has been held), not when it
	// starts, and it leaves the focus where it is, so that the keyboard of the phone stays closed.
	#touchPress = false;
	#stopFocusVisible: (() => void) | null = null;
	// The button of the hold, which listens for the pointer leaving it while the hold lasts.
	#holdTarget: EventTarget | null = null;

	// A getter rather than a derived: it is cheap, and a derived is memory in each stepper.
	get isStepDisabled(): boolean {
		const field = this.field;
		if (field.isDisabled || field.isReadOnly) return true;
		const value = field.value;
		if (value === null) return false;
		return this.direction === 1
			? field.max !== undefined && value >= field.max
			: field.min !== undefined && value <= field.min;
	}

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
		return (this.#flags & HOVERED) !== 0 && !this.isStepDisabled;
	}

	get pressed() {
		return (this.#flags & PRESSED) !== 0 && !this.isStepDisabled;
	}

	get focused() {
		return (this.#flags & FOCUSED) !== 0;
	}

	get focusVisible() {
		return (this.#flags & FOCUS_VISIBLE) !== 0 && !this.isStepDisabled;
	}

	#set(flag: number, on: boolean) {
		const next = on ? this.#flags | flag : this.#flags & ~flag;
		if (next !== this.#flags) this.#flags = next;
	}

	#stopRepeat = () => {
		clearTimeout(this.#repeatDelay);
		clearInterval(this.#repeatInterval);
		this.#set(PRESSED, false);
		this.#holdTarget?.removeEventListener('pointerleave', this.#stopRepeat);
		this.#holdTarget = null;
	};

	#endPress = (event: PointerEvent) => {
		this.#stopRepeat();
		if (event.type !== 'pointercancel') {
			// The `click` of a mouse comes in this task, or never: the button is disabled at the bound,
			// or the release was in a different place. The next `click` alone is then a new press.
			if (!this.#touchPress) setTimeout(() => (this.#steppedOnPointerDown = false));
			return;
		}
		// A cancelled pointer (a scroll that takes over a touch) gets no `click` after it.
		this.#steppedOnPointerDown = false;
		this.#touchPress = false;
	};

	#step(event: Event, focusInput = true): boolean {
		if (this.isStepDisabled) return false;
		const field = this.field;
		field.stepBy(this.direction, {
			reason: this.direction === 1 ? 'increment-press' : 'decrement-press',
			event
		});
		if (focusInput) {
			field.inputRef?.focus();
			field.syncFocusWithin();
		}
		return true;
	}

	#startRepeat(event: PointerEvent) {
		this.#stopRepeat();
		this.#set(PRESSED, true);
		// Heard on the window: the button disables itself at the bound, which can suppress its own
		// `pointerup`.
		followPress(event, this.#endPress);
		// A mouse that leaves the button ends the hold too. Listened for the hold only, rather
		// than on every stepper for the life of the page.
		this.#holdTarget = event.currentTarget;
		this.#holdTarget?.addEventListener('pointerleave', this.#stopRepeat);
		// A stepper that leaves the page during a hold ends the hold here, and not in an
		// `onDestroy`: that would be one more effect in each stepper, for a hold that is rare.
		const focusInput = !this.#touchPress;
		this.#repeatDelay = setTimeout(() => {
			if (!this.element?.isConnected) return this.#stopRepeat();
			// A finger has not stepped yet: the hold is its first step, and its `click` is spent.
			if (this.#touchPress) {
				this.#steppedOnPointerDown = this.#step(event, false);
				if (!this.#steppedOnPointerDown) return this.#stopRepeat();
			}
			this.#repeatInterval = setInterval(() => {
				if (!this.element?.isConnected || !this.#step(event, focusInput)) this.#stopRepeat();
			}, 60);
		}, 400);
	}

	/** The one handler of every event of the button, which Svelte delegates to the root of the app. */
	handleEvent = (event: Event) => {
		const button = event.currentTarget as HTMLButtonElement;
		const pointer = event as PointerEvent;
		switch (event.type) {
			case 'click': {
				const touch = this.#touchPress;
				this.#touchPress = false;
				if (!event.defaultPrevented && !this.#steppedOnPointerDown) this.#step(event, !touch);
				this.#steppedOnPointerDown = false;
				break;
			}
			case 'mousedown':
				trackInteractionModality(event, button);
				// The focus stays on the input.
				event.preventDefault();
				break;
			case 'pointerdown':
				trackInteractionModality(event, button);
				if (event.defaultPrevented || pointer.button !== 0) return;
				if (pointer.pointerType === 'touch' || pointer.pointerType === 'pen') {
					// A touch can be the start of a scroll: it steps at the `click`, which a scroll
					// (a `pointercancel`) never gets, or at the end of a hold.
					this.#touchPress = true;
					this.#steppedOnPointerDown = false;
					if (!this.isStepDisabled) this.#startRepeat(pointer);
					break;
				}
				event.preventDefault();
				this.#steppedOnPointerDown = this.#step(event);
				if (this.#steppedOnPointerDown) this.#startRepeat(pointer);
				break;
			case 'pointerover':
			case 'pointerout': {
				// The pointer crosses the edge of the button, not of one of its children.
				const related = pointer.relatedTarget as Node | null;
				if (!related || !button.contains(related)) this.#set(HOVERED, event.type === 'pointerover');
				break;
			}
			case 'focusin':
				this.#set(FOCUSED, true);
				this.#set(FOCUS_VISIBLE, shouldShowFocusVisible(button));
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = followFocusVisible(button, (visible) =>
					this.#set(FOCUS_VISIBLE, visible)
				);
				break;
			case 'focusout':
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = null;
				this.#set(FOCUSED | FOCUS_VISIBLE, false);
				break;
		}
	};
}
