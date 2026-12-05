import { untrack } from 'svelte';
import {
	shouldShowFocusVisible,
	trackInteractionModality
} from '../../primitives/input-modality.js';
import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
import { writeBindable } from '../../primitives/bindable.js';
import type { ContentHost } from '../../primitives/content-host.svelte.js';
import {
	serverRest,
	stopRest,
	syncRest,
	type RestOwner
} from '../../primitives/rest-props.svelte.js';
import type {
	ToggleGroupContext,
	ToggleGroupValue
} from '../../toggle-group/root/context.svelte.js';

export type ToggleRenderState = {
	selected: boolean;
	pressed: boolean;
	hovered: boolean;
	focused: boolean;
	focusVisible: boolean;
	disabled: boolean;
};

// Interaction flags in one signal: a signal per flag per toggle is memory and mount time that
// buys nothing until the user interacts. The upper bits are only in the computed `view`.
export const HOVERED = 1;
export const PRESSED = 2;
export const FOCUSED = 4;
export const FOCUS_VISIBLE = 8;
export const SELECTED = 16;
export const DISABLED = 32;
export const TABBABLE = 64;

// The props that the toggle renders or handles itself; the others go to the element as they
// are (see `syncRest`).
const OWN_PROPS = new Set<string | symbol>([
	'$$slots',
	'$$events',
	'$$legacy',
	'element',
	'selected',
	'children',
	'value',
	'defaultSelected',
	'onChange',
	'disabled',
	'id',
	'type',
	'tabindex',
	'aria-pressed',
	'data-toggle-root',
	'data-selected',
	'data-unselected',
	'data-pressed',
	'data-disabled',
	'data-hovered',
	'data-focused',
	'data-focus-visible',
	'data-grouped',
	'onclick',
	'onkeydown',
	'onkeyup',
	'onpointerdown',
	'onpointerup',
	'onmousedown',
	'onmouseup'
]);

// The attributes that follow `view`, by bit: [bit, name, shown when the bit is set].
const STATE_ATTRIBUTES: [number, string, boolean][] = [
	[SELECTED, 'data-selected', true],
	[SELECTED, 'data-unselected', false],
	[PRESSED, 'data-pressed', true],
	[DISABLED, 'data-disabled', true],
	[HOVERED, 'data-hovered', true],
	[FOCUSED, 'data-focused', true],
	[FOCUS_VISIBLE, 'data-focus-visible', true]
];

function keyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
	if (event.key === 'Enter') return 'Enter';
	if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
	return null;
}

function entersOrLeaves(event: PointerEvent, element: HTMLElement): boolean {
	const related = event.relatedTarget as Node | null;
	return !related || !element.contains(related);
}

export type ToggleProps = Record<string | symbol, unknown> & {
	children?: unknown;
	selected?: boolean;
	id?: string;
	value?: ToggleGroupValue;
	defaultSelected?: boolean;
	onChange?: (selected: boolean) => void;
	disabled?: boolean;
	tabindex?: number | null;
};

// The state of a toggle, on its element: the one handler of every toggle finds it there.
const STATE = Symbol('toggle state');

/** The handler of every event of every toggle, shared rather than a function per toggle. */
export function handleToggleEvent(this: Element, event: Event) {
	(this as Element & { [STATE]?: ToggleState })[STATE]?.handle(event);
}

// `#base` when the toggle follows its `selected` prop.
const FOLLOWS_PROP = Symbol('follows the prop');

/**
 * Everything a toggle holds, in one object whose methods and getters live on the prototype:
 * the interaction flags, the attributes it applied, and the render state that the `children`
 * snippet gets (this object itself).
 *
 * This is a toggle on its own. A toggle in a group is a `GroupedToggleState`, which the group
 * provides: a page without a group does not load what only a group needs.
 */
export class ToggleState implements ToggleRenderState, ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLButtonElement | null = null;
	/** The props object that the component got, not a rest copy (see `Button.Root`). */
	readonly props: ToggleProps;
	readonly generatedId: string;
	/** The group of the toggle; set by the grouped toggle. */
	group: ToggleGroupContext | undefined = undefined;
	// The hover, press and focus bits, and the selected state that the toggle holds itself, as
	// plain values. A change applies the attributes right away (see `#refresh`), so their effect
	// does not track them, and a toggle whose props never change keeps no effect for its
	// attributes. A snippet that reads the render state tracks `#version` instead, which changes
	// only once a reaction has read them: writing a signal makes Svelte schedule an update even
	// when nothing reads it, and a press changes the flags four or five times.
	#bits = 0;
	#held = false;
	#version = $state(0);
	#changes = 0;
	#observed = false;
	// Set the first time `selected` has a value, after which the toggle follows it.
	#synced: boolean;
	// The value of `selected` when the toggle took the state over, for a `selected` without a
	// binding to write: the toggle shows `#held` until the parent passes another value.
	#base: unknown = FOLLOWS_PROP;
	// While `sync` reads the view: its effect does not track `#version`.
	#untracked = false;
	// Not reactive: nothing renders the key, only the handlers compare it.
	#pressedKey: 'Enter' | 'Space' | null = null;
	#stopFocusVisible: (() => void) | null = null;
	// What the element shows, to touch only what changed. -1: nothing applied yet.
	#view = -1;
	#id: string | undefined;
	#value: string | undefined;
	#tabindex: string | undefined;
	// The template renders no `disabled`.
	#disabled = false;

	constructor(props: ToggleProps, generatedId: string) {
		this.props = props;
		this.generatedId = generatedId;
		const initial = untrack(() => props.selected);
		this.#synced = initial !== undefined;
		this.#held = Boolean(initial ?? untrack(() => props.defaultSelected));
	}

	/** The hover, press and focus bits. */
	get flags(): number {
		this.#track();
		return this.#bits;
	}
	set flags(next: number) {
		this.#bits = next;
		this.#refresh();
	}

	#track() {
		if (!this.#untracked && $effect.tracking()) {
			this.#observed = true;
			void this.#version;
		}
	}

	get content() {
		return this.props.children as ContentHost['content'];
	}

	connect(element: Element | null) {
		if (element) (element as Element & { [STATE]?: ToggleState })[STATE] = this;
		this.element = element as HTMLButtonElement | null;
		writeBindable(this.props, 'element', element);
		// Gone for good, unless the same effect renders a new snippet right away.
		if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
	}

	#isSelected(): boolean {
		const selected = this.props.selected;
		this.#track();
		const current = this.#held;
		if (this.#base !== FOLLOWS_PROP) {
			if (Object.is(selected, this.#base)) return current;
			// The parent passed another value: the toggle follows it again.
			this.#base = FOLLOWS_PROP;
		}
		if (selected !== undefined) {
			this.#synced = true;
			return Boolean(selected);
		}
		// A controlled toggle whose `selected` goes back to `undefined` reads as unselected.
		return this.#synced ? false : current;
	}

	/** Everything the element shows, in one number. */
	get view(): number {
		return (
			(this.#isSelected() ? SELECTED : 0) |
			// A disabled toggle shows no interaction state.
			(this.props.disabled ? DISABLED : this.flags & (HOVERED | PRESSED | FOCUSED | FOCUS_VISIBLE))
		);
	}

	get selected() {
		return (this.view & SELECTED) !== 0;
	}
	get pressed() {
		const view = this.view;
		return (view & PRESSED) !== 0 && (view & DISABLED) === 0;
	}
	get hovered() {
		const view = this.view;
		return (view & HOVERED) !== 0 && (view & DISABLED) === 0;
	}
	get focused() {
		return (this.view & FOCUSED) !== 0;
	}
	get focusVisible() {
		return (this.view & FOCUS_VISIBLE) !== 0;
	}
	get disabled() {
		return (this.view & DISABLED) !== 0;
	}

	tabIndexFor(view: number): number | null | undefined {
		void view;
		return this.props.tabindex;
	}

	/** The view that the element shows, without tracking the state of the toggle itself. */
	#shownView(): number {
		this.#untracked = true;
		try {
			const view = this.view;
			// A disabled toggle shows no press or hover.
			return view & DISABLED ? view & ~(PRESSED | HOVERED) : view;
		} finally {
			this.#untracked = false;
		}
	}

	/**
	 * Applies the attributes and the `disabled` property of the toggle. Called from one effect
	 * (see `Toggle.Root`), which then tracks every prop (and state of the group) that they read.
	 */
	sync() {
		const props = this.props;
		const view = this.#shownView();
		const element = this.element;
		if (element) {
			const disabled = (view & DISABLED) !== 0;
			if (disabled !== this.#disabled) element.disabled = this.#disabled = disabled;
			const id = props.id ?? this.generatedId;
			if (id !== this.#id) element.setAttribute('id', (this.#id = id));
			const value = props.value === undefined ? undefined : `${props.value}`;
			if (value !== this.#value) {
				if (value === undefined) element.removeAttribute('value');
				else element.setAttribute('value', value);
				this.#value = value;
			}
			this.#apply(element, view);
			syncRest(this, element, props, OWN_PROPS);
		}
	}

	/** Applies the attributes that follow the view. */
	#apply(element: HTMLButtonElement, view: number) {
		const tabIndex = this.tabIndexFor(view);
		const tabindex = tabIndex == null ? undefined : `${tabIndex}`;
		if (tabindex !== this.#tabindex) {
			if (tabindex === undefined) element.removeAttribute('tabindex');
			else element.setAttribute('tabindex', tabindex);
			this.#tabindex = tabindex;
		}
		const first = this.#view === -1;
		const changed = first ? -1 : view ^ this.#view;
		this.#view = view;
		if (changed & SELECTED) {
			element.setAttribute('aria-pressed', view & SELECTED ? 'true' : 'false');
		}
		for (const [bit, name, whenSet] of STATE_ATTRIBUTES) {
			if (!(changed & bit)) continue;
			if (((view & bit) !== 0) === whenSet) element.setAttribute(name, 'true');
			else if (!first) element.removeAttribute(name);
		}
		if (first && this.group) element.setAttribute('data-grouped', 'true');
	}

	// Applies a change of the state of the toggle itself, which the template does not track.
	#refresh() {
		// Not `#version++`, which would read the signal: `setSelected` may run in an effect.
		if (this.#observed) this.#version = ++this.#changes;
		const element = this.element;
		if (element && this.#view !== -1) untrack(() => this.#apply(element, this.#shownView()));
	}

	setFlag(flag: number, on: boolean) {
		const next = on ? this.flags | flag : this.flags & ~flag;
		if (next !== this.flags) this.flags = next;
	}

	#clearInteractionState() {
		this.setFlag(HOVERED | PRESSED, false);
		this.#pressedKey = null;
	}

	setFocusVisible(visible: boolean) {
		this.setFlag(FOCUS_VISIBLE, visible);
	}

	/** Called as the toggle takes focus (`true`) and loses it (`false`). */
	focusChanged(focused: boolean) {
		void focused;
	}

	setSelected(nextSelected: boolean) {
		if (this.view & DISABLED) return;
		const props = this.props;
		const selected = props.selected;
		// Without a binding to write, the toggle holds the state until the parent passes another
		// value, as a prop that a component assigns does.
		if (!writeBindable(props, 'selected', nextSelected)) this.#base = selected;
		this.#held = nextSelected;
		this.#refresh();
		props.onChange?.(nextSelected);
	}

	/**
	 * One handler for every event of the toggle. The handler of the consumer runs first, and a
	 * `preventDefault()` in it stops the toggle's own.
	 */
	handle(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		const type = event.type;
		const isDisabled = (this.view & DISABLED) !== 0;
		// The events whose handlers the toggle takes over (see `OWN_PROPS`); the others reach the
		// element through `syncRest`.
		if (OWN_PROPS.has(`on${type}`)) {
			(this.props[`on${type}`] as ((event: Event) => void) | undefined)?.(event);
			if (event.defaultPrevented) return;
		}
		switch (type) {
			case 'click': {
				if ((event as MouseEvent).detail > 0) trackInteractionModality(event, button);
				if (isDisabled) {
					event.preventDefault();
					this.#clearInteractionState();
					return;
				}
				this.setSelected((this.view & SELECTED) === 0);
				return;
			}
			case 'keydown':
			case 'keyup': {
				const keyboard = event as KeyboardEvent;
				const key = keyOf(keyboard);
				if (!key) return;
				trackInteractionModality(event, button);
				this.setFocusVisible((this.flags & FOCUSED) !== 0 || shouldShowFocusVisible(button));
				if (isDisabled) {
					event.preventDefault();
					this.#clearInteractionState();
					return;
				}
				if (type === 'keydown') {
					if (keyboard.repeat && this.flags & PRESSED && this.#pressedKey === key) return;
					this.setFlag(PRESSED, true);
					this.#pressedKey = key;
				} else if (this.#pressedKey === key) {
					this.setFlag(PRESSED, false);
					this.#pressedKey = null;
				}
				return;
			}
			case 'pointerdown':
			case 'mousedown': {
				trackInteractionModality(event, button);
				this.setFocusVisible(false);
				if (isDisabled) {
					event.preventDefault();
					this.#clearInteractionState();
					return;
				}
				if ((event as PointerEvent).button !== 0) return;
				this.setFlag(PRESSED, true);
				this.#pressedKey = null;
				if (type === 'pointerdown') {
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every toggle for the life of the page.
					button.addEventListener('pointercancel', handleToggleEvent, { once: true });
				}
				return;
			}
			case 'pointerup':
			case 'mouseup': {
				if ((event as PointerEvent).button === 0 && this.#pressedKey === null) {
					this.setFlag(PRESSED, false);
				}
				return;
			}
			case 'pointercancel':
				this.setFlag(PRESSED, false);
				this.#pressedKey = null;
				return;
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (!entersOrLeaves(pointer, button)) return;
				if (isDisabled) {
					this.setFlag(HOVERED, false);
					return;
				}
				this.setFlag(HOVERED, true);
				if ((pointer.buttons & 1) === 1 && this.#pressedKey === null) {
					this.setFlag(PRESSED, true);
				}
				return;
			}
			case 'pointerout': {
				if (!entersOrLeaves(event as PointerEvent, button)) return;
				this.setFlag(HOVERED, false);
				if (this.#pressedKey === null) this.setFlag(PRESSED, false);
				return;
			}
			case 'focusin': {
				if (event.target !== button) return;
				this.setFlag(FOCUSED, true);
				this.focusChanged(true);
				this.setFocusVisible(shouldShowFocusVisible(button));
				// The focus ring must appear when a pointer press is followed by a key press, and
				// the modality alone changes there — no focus event fires to re-read it.
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = followFocusVisible(button, (visible) =>
					this.setFocusVisible(visible)
				);
				return;
			}
			case 'focusout': {
				if (event.target !== button) return;
				this.#stopFocusVisible?.();
				this.#stopFocusVisible = null;
				this.setFlag(FOCUSED | FOCUS_VISIBLE, false);
				this.focusChanged(false);
				this.#clearInteractionState();
				return;
			}
		}
	}
}

/**
 * The attributes that the server renders: the same that `sync` applies on the client. Only the
 * server snippet calls it, so a client build drops it.
 */
export function serverToggleAttributes(toggle: ToggleState): Record<string, unknown> {
	const props = toggle.props;
	const view = toggle.view;
	const tabIndex = toggle.tabIndexFor(view);
	const shown = (bit: number) => ((view & DISABLED) === 0 && (view & bit) !== 0) || undefined;
	return {
		...serverRest(props, OWN_PROPS),
		id: props.id ?? toggle.generatedId,
		type: 'button',
		value: props.value,
		disabled: (view & DISABLED) !== 0,
		'aria-pressed': view & SELECTED ? 'true' : 'false',
		'data-toggle-root': 'true',
		'data-selected': (view & SELECTED) !== 0 || undefined,
		'data-unselected': (view & SELECTED) === 0 || undefined,
		'data-pressed': shown(PRESSED),
		'data-disabled': (view & DISABLED) !== 0 || undefined,
		'data-hovered': shown(HOVERED),
		'data-focused': (view & FOCUSED) !== 0 || undefined,
		'data-focus-visible': (view & FOCUS_VISIBLE) !== 0 || undefined,
		'data-grouped': toggle.group ? true : undefined,
		tabindex: tabIndex ?? undefined
	};
}
