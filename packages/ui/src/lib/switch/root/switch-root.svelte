<script lang="ts" module>
	// Interaction flags in one signal: a page can mount a thousand switches, and a signal for each
	// flag of each one is memory and mount time that buys nothing until the user interacts.
	const PRESSED = 1;
	const FOCUSED = 2;
	const FOCUS_VISIBLE = 4;
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		crossesBoundary,
		forwardHiddenInputFocus,
		hiddenInputOf,
		onFormReset,
		pressKeyOf,
		requestHiddenInputLabels,
		stopHiddenInputClick
	} from '../../primitives/hidden-input.js';
	import { setSwitchContext, SwitchContextView } from './context.js';

	type SwitchRootProps = Omit<
		HTMLAttributes<HTMLSpanElement>,
		| 'children'
		| 'class'
		| 'id'
		| 'role'
		| 'aria-checked'
		| 'aria-disabled'
		| 'aria-readonly'
		| 'aria-required'
		| 'onclick'
		| 'onkeydown'
		| 'value'
	> & {
		/**
		 * The id of the hidden input, thus a `label[for]` element can point at the switch. If you give
		 * none, the component makes one.
		 */
		id?: string;
		/** A bindable reference to the root element. */
		element?: HTMLSpanElement | null;
		/** The name that the form submits while the switch is on. */
		name?: string;
		/**
		 * The value that the form submits while the switch is on. It does not change the visual state.
		 * @default 'on'
		 */
		value?: string;
		/** The id of the form of the hidden input. */
		form?: string;
		/** The checked state. By default it goes in the two directions: use `bind:checked`. */
		checked?: boolean;
		/**
		 * The checked state at the start, for when you give no `checked`.
		 * @default false
		 */
		defaultChecked?: boolean;
		/**
		 * Give your own code full control of the state. The component stops to write back to `checked`,
		 * and it reports only through `onCheckedChange`. Thus the parent can refuse a change: the parent
		 * does not send the new value down. The default is off, because `bind:checked` is the usual case
		 * and it needs the write-back.
		 * @default false
		 */
		controlledChecked?: boolean;
		/** The component calls it when the user changes the switch. */
		onCheckedChange?: (checked: boolean) => void;
		/**
		 * Stops the interaction with the switch and removes it from the focus order.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * Keeps the switch focusable, but stops the changes of the state.
		 * @default false
		 */
		readonly?: boolean;
		/**
		 * Makes the hidden input required for the form validation.
		 * @default false
		 */
		required?: boolean;
		children?: Snippet;
		class?: string;
		/** The accessible name, for when the user sees no name. */
		'aria-label'?: string;
		/** The id of the element that gives the switch its name. */
		'aria-labelledby'?: string;
		/** Replaces the default position in the tab order. */
		tabindex?: number;
		onclick?: HTMLAttributes<HTMLSpanElement>['onclick'];
		onkeydown?: HTMLAttributes<HTMLSpanElement>['onkeydown'];
		onkeyup?: HTMLAttributes<HTMLSpanElement>['onkeyup'];
		onfocus?: HTMLAttributes<HTMLSpanElement>['onfocus'];
		onblur?: HTMLAttributes<HTMLSpanElement>['onblur'];
		onpointerdown?: HTMLAttributes<HTMLSpanElement>['onpointerdown'];
		onpointerup?: HTMLAttributes<HTMLSpanElement>['onpointerup'];
		onpointercancel?: HTMLAttributes<HTMLSpanElement>['onpointercancel'];
		onpointerenter?: HTMLAttributes<HTMLSpanElement>['onpointerenter'];
		onpointerleave?: HTMLAttributes<HTMLSpanElement>['onpointerleave'];
		onmousedown?: HTMLAttributes<HTMLSpanElement>['onmousedown'];
		onmouseup?: HTMLAttributes<HTMLSpanElement>['onmouseup'];
		onmouseenter?: HTMLAttributes<HTMLSpanElement>['onmouseenter'];
		onmouseleave?: HTMLAttributes<HTMLSpanElement>['onmouseleave'];
	};

	const generatedId = $props.id();

	// No defaults in the destructuring: a default makes Svelte wrap the prop in a signal of its
	// own, and a plain prop is read straight from the props object. The defaults live where the
	// value is read.
	let {
		id,
		element = $bindable(),
		name,
		value,
		form,
		checked = $bindable(),
		defaultChecked,
		controlledChecked,
		onCheckedChange,
		disabled,
		readonly,
		required,
		children,
		class: className,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		tabindex,
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onpointerdown: onPointerDownExternal,
		onpointerup: onPointerUpExternal,
		// The other handlers of the consumer (`onfocus`, `onblur`, `onpointerenter`, ...) need
		// nothing from the switch: they reach the element through `restProps`, and a listener
		// exists only when the consumer gives one.
		...restProps
	}: SwitchRootProps = $props();

	const instanceId = untrack(() => id) ?? generatedId;
	const inputId = instanceId;
	const rootId = `${instanceId}-root`;
	const initialChecked = untrack(() => checked ?? defaultChecked ?? false);

	let checkedInternal = $state(initialChecked);
	let flags = $state(0);
	// The names that the `<label>` elements of the hidden input give, when the consumer gives none.
	let labelledBy = $state<string | undefined>();
	// Not reactive: nothing renders the key, only the handlers compare it.
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopFocusVisible: (() => void) | null = null;

	function setFlag(flag: number, on: boolean) {
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) flags = next;
	}

	// Controlled-ness is NOT inferred from `checked` being defined: `bind:checked={value}`
	// and `checked={value}` are indistinguishable at runtime, so inferring it silently
	// broke every `bind:checked` seeded with `false`. It is opt-in via `controlledChecked`.
	// Write the initial state back so `bind:` parents see the resolved default. Read
	// untracked: this is a deliberate one-time seed at init, not a reactive mirror.
	if (!untrack(() => controlledChecked)) {
		checked = initialChecked;
	}

	// The template repeats the body of `isChecked` inline rather than calling it: Svelte puts an
	// attribute expression that calls a function in a derived of its own.
	//
	// `checked` wins whenever it is supplied — that covers both `bind:checked` and a plain
	// `checked={...}` — and the internal state only carries the fully uncontrolled case.
	function isChecked(): boolean {
		return controlledChecked ? Boolean(checked) : (checked ?? checkedInternal);
	}

	function isBlocked(): boolean {
		return Boolean(disabled) || Boolean(readonly);
	}

	function clearPressState() {
		setFlag(PRESSED, false);
		pressedKey = null;
	}

	function publishChecked(nextChecked: boolean, event?: Event) {
		const previousChecked = isChecked();

		if (!controlledChecked) {
			checkedInternal = nextChecked;
			checked = nextChecked;
		}

		if (nextChecked !== previousChecked) {
			onCheckedChange?.(nextChecked);
		}

		if (event && element && document.activeElement !== element) {
			element.focus();
		}
	}

	function setChecked(nextChecked: boolean, event?: Event) {
		if (isBlocked()) return;
		publishChecked(nextChecked, event);
	}

	function requestNativeToggle(event?: Event) {
		if (isBlocked()) return;
		const input = hiddenInputOf(element);
		if (!input) {
			setChecked(!isChecked(), event);
			return;
		}

		input.click();
	}

	// One handler for every event of the root and of the hidden input. Svelte delegates all of
	// them to a listener at the root of the app, and one function per switch is cheaper than one
	// per event when a page mounts a thousand of them.
	function handleEvent(event: Event) {
		const root = event.currentTarget as HTMLSpanElement;
		switch (event.type) {
			case 'click': {
				onClickExternal?.(event as MouseEvent & { currentTarget: HTMLSpanElement });
				trackInteractionModality(event, root);
				if (event.defaultPrevented) return;
				event.preventDefault();
				requestNativeToggle(event);
				return;
			}
			case 'keydown': {
				const key = event as KeyboardEvent & { currentTarget: HTMLSpanElement };
				if (!event.defaultPrevented && pressKeyOf(key)) {
					trackInteractionModality(event, root);
					setFlag(FOCUS_VISIBLE, flags & FOCUSED ? true : shouldShowFocusVisible(root));
					event.preventDefault();
					if (!(key.repeat && flags & PRESSED)) {
						setFlag(PRESSED, true);
						pressedKey = pressKeyOf(key);
					}
				}
				onKeyDownExternal?.(key);
				return;
			}
			case 'keyup': {
				const key = event as KeyboardEvent & { currentTarget: HTMLSpanElement };
				const releasedKey = event.defaultPrevented ? null : pressKeyOf(key);
				if (releasedKey) {
					trackInteractionModality(event, root);
					setFlag(FOCUS_VISIBLE, flags & FOCUSED ? true : shouldShowFocusVisible(root));
					event.preventDefault();
					const shouldToggle = (flags & PRESSED) !== 0 && pressedKey === releasedKey;
					clearPressState();
					if (shouldToggle) requestNativeToggle(event);
				}
				onKeyUpExternal?.(key);
				return;
			}
			case 'pointerdown': {
				const pointer = event as PointerEvent & { currentTarget: HTMLSpanElement };
				trackInteractionModality(event, root);
				setFlag(FOCUS_VISIBLE, false);
				if (isBlocked()) {
					event.preventDefault();
					clearPressState();
				} else if (pointer.button === 0) {
					setFlag(PRESSED, true);
					pressedKey = null;
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every switch for the life of the page.
					root.addEventListener('pointercancel', handleEvent, { once: true });
				}
				onPointerDownExternal?.(pointer);
				return;
			}
			case 'pointerup': {
				const pointer = event as PointerEvent & { currentTarget: HTMLSpanElement };
				if (pointer.button === 0 && pressedKey === null) setFlag(PRESSED, false);
				onPointerUpExternal?.(pointer);
				return;
			}
			case 'pointercancel':
				clearPressState();
				return;
			// `pointerover` / `pointerout` stand in for `pointerenter` / `pointerleave`, which Svelte
			// cannot delegate: those cost two listeners on every switch.
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (!crossesBoundary(pointer)) return;
				if (!isBlocked() && (pointer.buttons & 1) === 1 && pressedKey === null) {
					setFlag(PRESSED, true);
				}
				return;
			}
			case 'pointerout':
				if (crossesBoundary(event as PointerEvent) && pressedKey === null) {
					setFlag(PRESSED, false);
				}
				return;
			// `focusin` / `focusout` stand in for `focus` / `blur` for the same reason.
			case 'focusin':
				if (event.target !== root) return;
				setFlag(FOCUSED, true);
				setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(root));
				// The focus ring must appear when a pointer press is followed by a key press, and
				// the modality alone changes there — no focus event fires to re-read it.
				stopFocusVisible?.();
				stopFocusVisible = followFocusVisible(root, setFocusVisible);
				return;
			case 'focusout':
				if (event.target !== root) return;
				stopFocusVisible?.();
				stopFocusVisible = null;
				setFlag(FOCUSED | FOCUS_VISIBLE, false);
				clearPressState();
				return;
			// The `change` of the hidden input: a click on the switch, on a label, or a script.
			case 'change': {
				const input = event.currentTarget as HTMLInputElement;
				if (!isBlocked()) publishChecked(input.checked, event);
				// Keep the native input in sync when the change is refused: disabled, read-only, or
				// a controlled parent that keeps its value.
				input.checked = isChecked();
				return;
			}
		}
	}

	function setFocusVisible(visible: boolean) {
		setFlag(FOCUS_VISIBLE, visible);
	}

	function resetToInitialState() {
		publishChecked(initialChecked);
		const input = hiddenInputOf(element);
		if (input) input.checked = isChecked();
	}

	function setLabelledBy(ids: string | undefined) {
		labelledBy = ids;
	}

	// An action rather than `bind:this`: one effect instead of two, and the moment to wire the
	// hidden input (form reset, label names) without an effect of its own.
	function setup(node: HTMLSpanElement) {
		element = node;
		const input = hiddenInputOf(node);
		if (input) {
			onFormReset(input, resetToInitialState);
			if (!ariaLabel && !ariaLabelledby) requestHiddenInputLabels(input, rootId, setLabelledBy);
		}
		return { destroy: releaseElement };
	}

	function releaseElement() {
		element = null;
	}

	setSwitchContext(
		new SwitchContextView((key) => {
			switch (key) {
				case 'id':
					return rootId;
				case 'inputId':
					return inputId;
				case 'inputRef':
					return hiddenInputOf(element);
				case 'isChecked':
					return isChecked();
				case 'isDisabled':
					return Boolean(disabled);
				case 'isReadOnly':
					return Boolean(readonly);
				case 'required':
					return Boolean(required);
				case 'pressed':
					return (flags & PRESSED) !== 0 && !isBlocked();
				case 'focused':
					return (flags & FOCUSED) !== 0;
				case 'focusVisible':
					return (flags & FOCUS_VISIBLE) !== 0 && !disabled;
			}
		}, setChecked)
	);
</script>

<input
	id={inputId}
	tabindex="-1"
	type="checkbox"
	{name}
	value={value ?? 'on'}
	{form}
	checked={controlledChecked ? !!checked : (checked ?? checkedInternal)}
	disabled={!!disabled}
	required={!!required}
	readonly={!!readonly}
	aria-hidden="true"
	data-switch-input="true"
	onclick={stopHiddenInputClick}
	onchange={handleEvent}
	onfocusin={forwardHiddenInputFocus}
	style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
/><span
	{...restProps}
	use:setup
	id={rootId}
	role="switch"
	tabindex={disabled ? undefined : (tabindex ?? 0)}
	aria-checked={(controlledChecked ? !!checked : (checked ?? checkedInternal)) ? 'true' : 'false'}
	aria-disabled={disabled || undefined}
	aria-readonly={readonly || undefined}
	aria-required={required || undefined}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : labelledBy)}
	data-switch-root="true"
	data-checked={(controlledChecked ? !!checked : (checked ?? checkedInternal)) || undefined}
	data-unchecked={!(controlledChecked ? !!checked : (checked ?? checkedInternal)) || undefined}
	data-pressed={((flags & PRESSED) !== 0 && !disabled && !readonly) || undefined}
	data-disabled={disabled || undefined}
	data-readonly={readonly || undefined}
	data-required={required || undefined}
	data-focused={(flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((flags & FOCUS_VISIBLE) !== 0 && !disabled) || undefined}
	onclick={handleEvent}
	onkeydown={handleEvent}
	onkeyup={handleEvent}
	onpointerdown={handleEvent}
	onpointerup={handleEvent}
	onpointerover={handleEvent}
	onpointerout={handleEvent}
	onfocusin={handleEvent}
	onfocusout={handleEvent}
	class={className}
	style:position="relative">{@render children?.()}</span
>
