<script lang="ts" module>
	// The bits of the rendered `view`.
	const CHECKED = 1;
	const DISABLED = 2;
	const READONLY = 4;
	const REQUIRED = 8;
	const FOCUSED = 16;
	const FOCUS_VISIBLE = 32;
	const TABBABLE = 64;
</script>

<script lang="ts">
	import { onDestroy, untrack, type Snippet } from 'svelte';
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
		requestHiddenInputLabels,
		stopHiddenInputClick
	} from '../../primitives/hidden-input.js';
	import { useRadioGroupContext } from '../root/context.svelte.js';
	import { RadioGroupItemContextView, setRadioGroupItemContext } from './context.js';

	type RadioGroupItemProps = Omit<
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
		/** The id of the hidden input. A `<label for>` points to it. */
		id?: string;
		/** The radio element. Use `bind:element` to read it. */
		element?: HTMLSpanElement | null;
		/** The value this radio writes to the group. It must be unique inside the group. */
		value: string;
		/**
		 * Disables this radio alone. The group can disable every radio at once.
		 * @default false
		 */
		disabled?: boolean;
		/** The indicator and the content of the radio. */
		children?: Snippet;
		class?: string;
		/** The accessible name, for a radio with no text of its own. */
		'aria-label'?: string;
		/** The id of the element that names this radio. */
		'aria-labelledby'?: string;
		onkeydown?: HTMLAttributes<HTMLSpanElement>['onkeydown'];
		onkeyup?: HTMLAttributes<HTMLSpanElement>['onkeyup'];
		onfocus?: HTMLAttributes<HTMLSpanElement>['onfocus'];
		onblur?: HTMLAttributes<HTMLSpanElement>['onblur'];
		onclick?: HTMLAttributes<HTMLSpanElement>['onclick'];
		onpointerdown?: HTMLAttributes<HTMLSpanElement>['onpointerdown'];
		onpointerup?: HTMLAttributes<HTMLSpanElement>['onpointerup'];
		onpointercancel?: HTMLAttributes<HTMLSpanElement>['onpointercancel'];
		onpointerenter?: HTMLAttributes<HTMLSpanElement>['onpointerenter'];
		onpointerleave?: HTMLAttributes<HTMLSpanElement>['onpointerleave'];
		onmousedown?: HTMLAttributes<HTMLSpanElement>['onmousedown'];
		onmouseup?: HTMLAttributes<HTMLSpanElement>['onmouseup'];
		onmouseleave?: HTMLAttributes<HTMLSpanElement>['onmouseleave'];
	};

	const generatedId = $props.id();

	// No defaults in the destructuring (but the bindable `element`): each default costs a prop
	// signal per radio.
	let {
		id,
		element = $bindable(),
		value,
		disabled,
		children,
		class: className,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onclick: onClickExternal,
		onpointerdown: onPointerDownExternal,
		onpointerup: onPointerUpExternal,
		// The other handlers of the consumer (`onfocus`, `onblur`, `onpointerenter`, ...) need
		// nothing from the radio: they reach the element through `restProps`, and a listener exists
		// only when the consumer gives one.
		...restProps
	}: RadioGroupItemProps = $props();

	// A radio outside a group has nothing to answer, and no way to unselect itself. The group is
	// the component; this is one of its answers.
	const radioGroup = useRadioGroupContext();
	const registrationOwner = Symbol('radio-group-item');
	let registeredValue = untrack(() => value);

	const instanceId = untrack(() => id) ?? generatedId;
	const inputId = instanceId;
	const rootId = `${instanceId}-root`;

	let pressed = $state(false);
	// The names that the `<label>` elements of the hidden input give, when the consumer gives none.
	let labelledBy = $state<string | undefined>();
	let stopFocusVisible: (() => void) | null = null;

	// Registered while the script runs, before the element exists, so the group knows the radio at
	// its first render. The effect below repeats it with the element attached, which is what gives
	// the group its DOM order.
	untrack(() => {
		radioGroup.registerRadio(registeredValue, {
			isDisabled: Boolean(disabled),
			owner: registrationOwner
		});
	});

	$effect(() => {
		if (registeredValue !== value) {
			radioGroup.unregisterRadio(registeredValue);
		}

		registeredValue = value;
		radioGroup.registerRadio(value, {
			isDisabled: Boolean(disabled),
			element,
			owner: registrationOwner
		});
	});

	onDestroy(() => {
		radioGroup.unregisterRadio(registeredValue);
	});

	// Everything the template shows from the group, in one number. The template reads it with plain
	// expressions: Svelte puts an attribute expression that calls a function in a derived of its
	// own, and a radio paid one for each call into the group.
	const view = $derived(
		(radioGroup.isSelected(value) ? CHECKED : 0) |
			(radioGroup.isRadioDisabled(value) ? DISABLED : 0) |
			(radioGroup.isReadOnly ? READONLY : 0) |
			(radioGroup.isRequired ? REQUIRED : 0) |
			(radioGroup.isFocused(value) ? FOCUSED : 0) |
			(radioGroup.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
			(radioGroup.getTabIndex(value) === 0 ? TABBABLE : 0)
	);

	function isBlocked(): boolean {
		return radioGroup.isRadioDisabled(value) || radioGroup.isReadOnly;
	}

	// There is no unselecting. The platform gives the user no way to take a radio answer back,
	// so a second press on the selected radio changes nothing.
	function select(event?: Event) {
		if (isBlocked()) return;

		radioGroup.selectValue(value);

		if (event && element && document.activeElement !== element) {
			element.focus();
		}
	}

	// One handler for every event of the radio and of its hidden input. Svelte delegates all of
	// them to a listener at the root of the app, and one function per radio is cheaper than one
	// per event.
	function handleEvent(event: Event) {
		const root = event.currentTarget as HTMLSpanElement;
		switch (event.type) {
			case 'click': {
				trackInteractionModality(event, root);
				if (!event.defaultPrevented) {
					event.preventDefault();
					select(event);
				}
				onClickExternal?.(event as MouseEvent & { currentTarget: HTMLSpanElement });
				return;
			}
			// Space alone. Enter submits the form of a native radio, and it must not select.
			case 'keydown': {
				const key = event as KeyboardEvent & { currentTarget: HTMLSpanElement };
				if (!event.defaultPrevented && (key.key === ' ' || key.key === 'Spacebar')) {
					trackInteractionModality(event, root);
					radioGroup.setFocusVisible(
						radioGroup.isFocused(value) ? true : shouldShowFocusVisible(root)
					);
					event.preventDefault();
					if (!(key.repeat && pressed) && !isBlocked()) pressed = true;
				}
				onKeyDownExternal?.(key);
				return;
			}
			case 'keyup': {
				const key = event as KeyboardEvent & { currentTarget: HTMLSpanElement };
				if (!event.defaultPrevented && (key.key === ' ' || key.key === 'Spacebar')) {
					trackInteractionModality(event, root);
					event.preventDefault();
					const shouldSelect = pressed;
					pressed = false;
					if (shouldSelect) select(event);
				}
				onKeyUpExternal?.(key);
				return;
			}
			case 'pointerdown': {
				const pointer = event as PointerEvent & { currentTarget: HTMLSpanElement };
				trackInteractionModality(event, root);
				radioGroup.setFocusVisible(false);
				if (isBlocked()) {
					event.preventDefault();
					pressed = false;
				} else if (pointer.button === 0) {
					pressed = true;
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every radio for the life of the page.
					root.addEventListener('pointercancel', handleEvent, { once: true });
				}
				onPointerDownExternal?.(pointer);
				return;
			}
			case 'pointerup': {
				const pointer = event as PointerEvent & { currentTarget: HTMLSpanElement };
				if (pointer.button === 0) pressed = false;
				onPointerUpExternal?.(pointer);
				return;
			}
			case 'pointercancel':
				pressed = false;
				return;
			// `pointerover` / `pointerout` stand in for `pointerenter` / `pointerleave`, which Svelte
			// cannot delegate: those cost two listeners on every radio.
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (crossesBoundary(pointer) && !isBlocked() && (pointer.buttons & 1) === 1) {
					pressed = true;
				}
				return;
			}
			case 'pointerout':
				if (crossesBoundary(event as PointerEvent)) pressed = false;
				return;
			// `focusin` / `focusout` stand in for `focus` / `blur` for the same reason.
			case 'focusin':
				if (event.target !== root) return;
				radioGroup.setFocusedValue(value);
				radioGroup.setFocusVisible(shouldShowFocusVisible(root));
				// The focus ring must appear when a pointer press is followed by a key press, and
				// the modality alone changes there — no focus event fires to re-read it.
				stopFocusVisible?.();
				stopFocusVisible = followFocusVisible(root, setFocusVisible);
				return;
			case 'focusout':
				if (event.target !== root) return;
				stopFocusVisible?.();
				stopFocusVisible = null;
				if (radioGroup.isFocused(value)) {
					radioGroup.setFocusedValue(null);
					radioGroup.setFocusVisible(false);
				}
				pressed = false;
				return;
			// The `change` of the hidden input: a click on its label, or a script.
			case 'change': {
				const input = event.currentTarget as HTMLInputElement;
				if (!isBlocked()) radioGroup.selectValue(value);
				input.checked = radioGroup.isSelected(value);
				return;
			}
		}
	}

	function setFocusVisible(visible: boolean) {
		if (radioGroup.isFocused(value)) radioGroup.setFocusVisible(visible);
	}

	function setLabelledBy(ids: string | undefined) {
		labelledBy = ids;
	}

	// An action rather than `bind:this`: one effect instead of two, and the moment to look for the
	// labels of the hidden input without an effect of its own.
	function setup(node: HTMLSpanElement) {
		element = node;
		const input = hiddenInputOf(node);
		if (input && !ariaLabel && !ariaLabelledby) {
			requestHiddenInputLabels(input, rootId, setLabelledBy);
		}
		return { destroy: releaseElement };
	}

	function releaseElement() {
		element = null;
	}

	setRadioGroupItemContext(
		new RadioGroupItemContextView((key) => {
			switch (key) {
				case 'id':
					return rootId;
				case 'inputId':
					return inputId;
				case 'value':
					return value;
				case 'state':
					return radioGroup.isSelected(value) ? 'checked' : 'unchecked';
				case 'pressed':
					return pressed && !isBlocked();
				case 'isChecked':
					return radioGroup.isSelected(value);
				case 'isDisabled':
					return radioGroup.isRadioDisabled(value);
				case 'isReadOnly':
					return radioGroup.isReadOnly;
				case 'required':
					return radioGroup.isRequired;
				case 'focused':
					return radioGroup.isFocused(value);
				case 'focusVisible':
					return radioGroup.isFocusVisible(value);
			}
		}, select)
	);
</script>

<input
	id={inputId}
	tabindex="-1"
	type="radio"
	name={radioGroup.name}
	{value}
	form={radioGroup.form}
	checked={(view & CHECKED) !== 0}
	disabled={(view & DISABLED) !== 0}
	required={(view & REQUIRED) !== 0}
	aria-hidden="true"
	data-radio-group-input="true"
	onclick={stopHiddenInputClick}
	onchange={handleEvent}
	onfocusin={forwardHiddenInputFocus}
	style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
/><span
	{...restProps}
	use:setup
	id={rootId}
	role="radio"
	tabindex={view & DISABLED ? undefined : view & TABBABLE ? 0 : -1}
	aria-checked={view & CHECKED ? 'true' : 'false'}
	aria-disabled={(view & DISABLED) !== 0 || undefined}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : labelledBy)}
	data-radio-group-item="true"
	data-checked={(view & CHECKED) !== 0 || undefined}
	data-unchecked={(view & CHECKED) === 0 || undefined}
	data-pressed={(pressed && (view & (DISABLED | READONLY)) === 0) || undefined}
	data-disabled={(view & DISABLED) !== 0 || undefined}
	data-readonly={(view & READONLY) !== 0 || undefined}
	data-required={(view & REQUIRED) !== 0 || undefined}
	data-focused={(view & FOCUSED) !== 0 || undefined}
	data-focus-visible={(view & FOCUS_VISIBLE) !== 0 || undefined}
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
