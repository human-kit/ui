<script lang="ts" module>
	export type ToggleRenderState = {
		selected: boolean;
		pressed: boolean;
		hovered: boolean;
		focused: boolean;
		focusVisible: boolean;
		disabled: boolean;
	};

	// Interaction flags in one signal: a signal per flag per toggle is memory and mount time that
	// buys nothing until the user interacts. The upper bits are only in the rendered `view`.
	const HOVERED = 1;
	const PRESSED = 2;
	const FOCUSED = 4;
	const FOCUS_VISIBLE = 8;
	const SELECTED = 16;
	const DISABLED = 32;
	const TABBABLE = 64;

	/** The render state, with its getters on the prototype: one object per toggle. */
	class ToggleRenderView implements ToggleRenderState {
		#view: () => number;

		constructor(view: () => number) {
			this.#view = view;
		}

		get selected() {
			return (this.#view() & SELECTED) !== 0;
		}
		get pressed() {
			const view = this.#view();
			return (view & PRESSED) !== 0 && (view & DISABLED) === 0;
		}
		get hovered() {
			const view = this.#view();
			return (view & HOVERED) !== 0 && (view & DISABLED) === 0;
		}
		get focused() {
			return (this.#view() & FOCUSED) !== 0;
		}
		get focusVisible() {
			return (this.#view() & FOCUS_VISIBLE) !== 0;
		}
		get disabled() {
			return (this.#view() & DISABLED) !== 0;
		}
	}

	function keyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
		if (event.key === 'Enter') return 'Enter';
		if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
		return null;
	}

	function entersOrLeaves(event: PointerEvent, element: HTMLElement): boolean {
		const related = event.relatedTarget as Node | null;
		return !related || !element.contains(related);
	}
</script>

<script lang="ts">
	import { childrenAtMount } from '../../primitives/children-at-mount.svelte.js';
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { browser } from '../../internal/environment.js';
	import { LateProps } from '../../primitives/late-props.js';
	import {
		getToggleGroupContext,
		type ToggleGroupValue
	} from '../../toggle-group/root/context.svelte.js';

	type ToggleRootProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-pressed' | 'type' | 'value'
	> & {
		/**
		 * The stable identifier, which the component puts on the button. In a `ToggleGroup.Root`, the
		 * selection needs it. It does not show the selected state.
		 */
		value?: ToggleGroupValue;
		/**
		 * The selected state at the start, for when the component controls the state. In a
		 * `ToggleGroup`, the component ignores it.
		 * @default false
		 */
		defaultSelected?: boolean;
		/**
		 * The selected state. You can bind it. When your own code controls the state, `undefined`
		 * becomes `false`. In a `ToggleGroup`, the component ignores it.
		 */
		selected?: boolean;
		/** The component calls it when the user changes the selected state. */
		onChange?: (selected: boolean) => void;
		/**
		 * Stops the interaction with the toggle and removes it from the focus order.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * The content of the button. As a snippet, it can receive the current render state, for
		 * example `selected`.
		 */
		children?: Snippet<[ToggleRenderState]> | Snippet;
		class?: string;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
	};

	const generatedId = $props.id();

	// No defaults in the destructuring (but the bindable `element`): a default makes Svelte wrap
	// the prop in a signal of its own, and a plain prop is read straight from the props object.
	let {
		id,
		value,
		defaultSelected,
		selected = $bindable(),
		onChange,
		disabled,
		children,
		class: className,
		element = $bindable<HTMLButtonElement | null>(null),
		// The consumer's handler runs first, and a `preventDefault()` in it stops the toggle's own.
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onpointerdown: onPointerDownExternal,
		onpointerup: onPointerUpExternal,
		onmousedown: onMouseDownExternal,
		onmouseup: onMouseUpExternal,
		tabindex: tabIndexExternal,
		// Named rather than left in `restProps`: an icon toggle always has a name, and without
		// anything left to spread the button renders from the faster copy below.
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		'aria-describedby': ariaDescribedby,
		title,
		// The other handlers (`onfocus`, `onblur`, `onpointerenter`, `onmouseleave`, ...) need nothing
		// from the toggle: they reach the element through `restProps`, and a listener exists only
		// when the consumer gives one.
		...restProps
	}: ToggleRootProps = $props();

	const toggleGroup = getToggleGroupContext();
	const isInitiallyControlled = untrack(() => selected !== undefined);
	const registrationOwner = Symbol('toggle-root');

	let registeredValue = untrack(() => value);
	// The selected state of a standalone toggle that nobody controls yet.
	let currentSelected = $state(
		isInitiallyControlled
			? Boolean(untrack(() => selected))
			: Boolean(untrack(() => defaultSelected))
	);
	// Not reactive: set the first time `selected` has a value, after which the toggle follows it.
	let hasSyncedSelected = isInitiallyControlled;
	let flags = $state(0);
	// Not reactive: nothing renders the key, only the handlers compare it.
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopFocusVisible: (() => void) | null = null;

	if (toggleGroup) {
		untrack(() => {
			if (registeredValue === undefined) {
				throw new Error('Toggle.Root must provide a `value` when used inside `ToggleGroup.Root`.');
			}
			toggleGroup.registerToggle(registeredValue, {
				isDisabled: Boolean(disabled),
				owner: registrationOwner
			});
		});

		// Registers again when the value, the disabled state or the element changes: the group reads
		// its DOM order from the element, and drops the focus of a toggle that turns disabled.
		$effect(() => {
			if (value === undefined) {
				throw new Error('Toggle.Root must provide a `value` when used inside `ToggleGroup.Root`.');
			}
			if (registeredValue !== undefined && !Object.is(registeredValue, value)) {
				toggleGroup.unregisterToggle(registeredValue);
			}
			registeredValue = value;
			toggleGroup.registerToggle(value, {
				isDisabled: Boolean(disabled),
				element,
				owner: registrationOwner
			});
		});

		onDestroy(() => {
			if (registeredValue !== undefined) toggleGroup.unregisterToggle(registeredValue);
		});
	}

	function standaloneSelected(): boolean {
		if (selected !== undefined) {
			hasSyncedSelected = true;
			return Boolean(selected);
		}
		// A controlled toggle whose `selected` goes back to `undefined` reads as unselected.
		return hasSyncedSelected ? false : currentSelected;
	}

	// Everything the template shows, in one number. The template reads it with plain expressions:
	// Svelte puts an attribute expression that calls a function in a derived of its own, and the
	// toggle paid one for each of them.
	const view = $derived.by(() => {
		if (toggleGroup && value !== undefined) {
			return (
				(toggleGroup.isSelected(value) ? SELECTED : 0) |
				(toggleGroup.isToggleDisabled(value) ? DISABLED : 0) |
				(toggleGroup.isFocused(value) ? FOCUSED : 0) |
				(toggleGroup.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
				(toggleGroup.getTabIndex(value) === 0 ? TABBABLE : 0) |
				(flags & (HOVERED | PRESSED))
			);
		}
		const isDisabled = Boolean(disabled);
		return (
			(standaloneSelected() ? SELECTED : 0) |
			// A disabled toggle shows no interaction state.
			(isDisabled ? DISABLED : flags & (HOVERED | PRESSED | FOCUSED | FOCUS_VISIBLE))
		);
	});

	function inGroup(): boolean {
		return toggleGroup !== undefined && value !== undefined;
	}

	function setFlag(flag: number, on: boolean) {
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) flags = next;
	}

	function clearInteractionState() {
		setFlag(HOVERED | PRESSED, false);
		pressedKey = null;
	}

	function setFocusVisible(visible: boolean) {
		if (inGroup()) toggleGroup!.setFocusVisible(visible);
		else setFlag(FOCUS_VISIBLE, visible);
	}

	function setSelected(nextSelected: boolean) {
		if (view & DISABLED) return;

		if (toggleGroup) {
			if (value === undefined) return;
			const nextGroupedSelected = toggleGroup.toggleValue(value);
			if (nextGroupedSelected !== null) onChange?.(nextGroupedSelected);
			return;
		}

		if (!hasSyncedSelected) currentSelected = nextSelected;
		selected = nextSelected;
		onChange?.(nextSelected);
	}

	// One handler for every event of the toggle. Svelte delegates all of them to a listener at the
	// root of the app; the `enter`/`leave` and `focus`/`blur` pairs it cannot delegate are read from
	// `over`/`out` and `focusin`/`focusout`.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		const isDisabled = (view & DISABLED) !== 0;
		switch (event.type) {
			case 'click': {
				onClickExternal?.(event as MouseEvent & { currentTarget: HTMLButtonElement });
				if (event.defaultPrevented) return;
				if ((event as MouseEvent).detail > 0) trackInteractionModality(event, button);
				if (isDisabled) {
					event.preventDefault();
					clearInteractionState();
					return;
				}
				setSelected((view & SELECTED) === 0);
				return;
			}
			case 'keydown':
			case 'keyup': {
				const keyboard = event as KeyboardEvent & { currentTarget: HTMLButtonElement };
				if (event.type === 'keydown') onKeyDownExternal?.(keyboard);
				else onKeyUpExternal?.(keyboard);
				if (event.defaultPrevented) return;
				const key = keyOf(keyboard);
				if (!key) return;
				trackInteractionModality(event, button);
				setFocusVisible((flags & FOCUSED) !== 0 || shouldShowFocusVisible(button));
				if (isDisabled) {
					event.preventDefault();
					clearInteractionState();
					return;
				}
				if (event.type === 'keydown') {
					if (keyboard.repeat && flags & PRESSED && pressedKey === key) return;
					setFlag(PRESSED, true);
					pressedKey = key;
				} else if (pressedKey === key) {
					setFlag(PRESSED, false);
					pressedKey = null;
				}
				return;
			}
			case 'pointerdown':
			case 'mousedown': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (event.type === 'pointerdown') onPointerDownExternal?.(pointer);
				else onMouseDownExternal?.(pointer);
				if (event.defaultPrevented) return;
				trackInteractionModality(event, button);
				setFocusVisible(false);
				if (isDisabled) {
					event.preventDefault();
					clearInteractionState();
					return;
				}
				if (pointer.button !== 0) return;
				setFlag(PRESSED, true);
				pressedKey = null;
				if (event.type === 'pointerdown') {
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every toggle for the life of the page.
					button.addEventListener('pointercancel', handleEvent, { once: true });
				}
				return;
			}
			case 'pointerup':
			case 'mouseup': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (event.type === 'pointerup') onPointerUpExternal?.(pointer);
				else onMouseUpExternal?.(pointer);
				if (event.defaultPrevented) return;
				if (pointer.button === 0 && pressedKey === null) setFlag(PRESSED, false);
				return;
			}
			case 'pointercancel':
				setFlag(PRESSED, false);
				pressedKey = null;
				return;
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (!entersOrLeaves(pointer, button)) return;
				if (isDisabled) {
					setFlag(HOVERED, false);
					return;
				}
				setFlag(HOVERED, true);
				if ((pointer.buttons & 1) === 1 && pressedKey === null) setFlag(PRESSED, true);
				return;
			}
			case 'pointerout': {
				if (!entersOrLeaves(event as PointerEvent, button)) return;
				setFlag(HOVERED, false);
				if (pressedKey === null) setFlag(PRESSED, false);
				return;
			}
			case 'focusin': {
				if (event.target !== button) return;
				setFlag(FOCUSED, true);
				if (inGroup()) {
					toggleGroup!.setFocusedValue(value!);
					toggleGroup!.setFocusVisible(shouldShowFocusVisible(button));
				} else {
					setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(button));
				}
				// The focus ring must appear when a pointer press is followed by a key press, and
				// the modality alone changes there — no focus event fires to re-read it.
				stopFocusVisible?.();
				stopFocusVisible = followFocusVisible(button, setFocusVisible);
				return;
			}
			case 'focusout': {
				if (event.target !== button) return;
				stopFocusVisible?.();
				stopFocusVisible = null;
				setFlag(FOCUSED | FOCUS_VISIBLE, false);
				if (inGroup() && toggleGroup!.isFocused(value!)) {
					toggleGroup!.setFocusedValue(null);
					toggleGroup!.setFocusVisible(false);
				}
				clearInteractionState();
				return;
			}
		}
	}

	// The argument of the `children` snippet: getters over `view`, one object per toggle.
	const renderState = new ToggleRenderView(() => view);

	// Read once, at mount: see `childrenAtMount`.
	const content = childrenAtMount('Toggle.Root', () => children);

	// Two copies of the button: with the spread of `restProps`, and without it when nothing is left
	// to spread. A spread makes Svelte set every attribute and handler of the element through one
	// object that it diffs on each change. Which copy is chosen at mount; an attribute whose name
	// appears later (a parent spread that gains a key) reaches the plain copy through `late`,
	// without a block to switch copies. The server always renders the spread.
	const render = untrack(() => browser && Reflect.ownKeys(restProps).length === 0)
		? togglePlain
		: toggleWithSpread;
	const late = new LateProps(
		() => element,
		() => restProps,
		new Set()
	);

	// An action rather than `bind:this`: one effect instead of two on every toggle.
	function setup(node: HTMLButtonElement) {
		element = node;
		return {
			destroy() {
				element = null;
			}
		};
	}
</script>

{#snippet toggleWithSpread()}
	<button
		{...restProps}
		use:setup
		id={id ?? generatedId}
		type="button"
		{value}
		disabled={(view & DISABLED) !== 0}
		aria-pressed={view & SELECTED ? 'true' : 'false'}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-describedby={ariaDescribedby}
		{title}
		data-toggle-root="true"
		data-selected={(view & SELECTED) !== 0 || undefined}
		data-unselected={(view & SELECTED) === 0 || undefined}
		data-pressed={(!(view & DISABLED) && (view & PRESSED) !== 0) || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-hovered={(!(view & DISABLED) && (view & HOVERED) !== 0) || undefined}
		data-focused={(view & FOCUSED) !== 0 || undefined}
		data-focus-visible={(view & FOCUS_VISIBLE) !== 0 || undefined}
		data-grouped={toggleGroup ? true : undefined}
		tabindex={toggleGroup && value !== undefined ? (view & TABBABLE ? 0 : -1) : tabIndexExternal}
		class={className}
		onclick={handleEvent}
		onkeydown={handleEvent}
		onkeyup={handleEvent}
		onpointerdown={handleEvent}
		onpointerup={handleEvent}
		onpointerover={handleEvent}
		onpointerout={handleEvent}
		onmousedown={handleEvent}
		onmouseup={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
	>
		{@render (content as Snippet<[ToggleRenderState]> | undefined)?.(renderState)}
	</button>
{/snippet}

{#snippet togglePlain()}
	<button
		use:setup
		data-late-props={late.track}
		id={id ?? generatedId}
		type="button"
		{value}
		disabled={(view & DISABLED) !== 0}
		aria-pressed={view & SELECTED ? 'true' : 'false'}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-describedby={ariaDescribedby}
		{title}
		data-toggle-root="true"
		data-selected={(view & SELECTED) !== 0 || undefined}
		data-unselected={(view & SELECTED) === 0 || undefined}
		data-pressed={(!(view & DISABLED) && (view & PRESSED) !== 0) || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-hovered={(!(view & DISABLED) && (view & HOVERED) !== 0) || undefined}
		data-focused={(view & FOCUSED) !== 0 || undefined}
		data-focus-visible={(view & FOCUS_VISIBLE) !== 0 || undefined}
		data-grouped={toggleGroup ? true : undefined}
		tabindex={toggleGroup && value !== undefined ? (view & TABBABLE ? 0 : -1) : tabIndexExternal}
		class={className}
		onclick={handleEvent}
		onkeydown={handleEvent}
		onkeyup={handleEvent}
		onpointerdown={handleEvent}
		onpointerup={handleEvent}
		onpointerover={handleEvent}
		onpointerout={handleEvent}
		onmousedown={handleEvent}
		onmouseup={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
	>
		{@render (content as Snippet<[ToggleRenderState]> | undefined)?.(renderState)}
	</button>
{/snippet}

{@render render()}
