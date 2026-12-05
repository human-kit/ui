<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';
	import type { CheckboxState } from './context.js';

	// Interaction flags in one signal: a page can mount a thousand checkboxes, and a signal for
	// each flag of each one is memory and mount time that buys nothing until the user interacts.
	const PRESSED = 1;
	const FOCUSED = 2;
	const FOCUS_VISIBLE = 4;
	// The bits of the rendered `view`.
	const CHECKED = 8;
	const INDETERMINATE = 16;
	const DISABLED = 32;
	const READONLY = 64;

	function stateOf(view: number): CheckboxState {
		return view & INDETERMINATE ? 'indeterminate' : view & CHECKED ? 'checked' : 'unchecked';
	}

	function resolveState(checked: boolean, indeterminate: boolean): CheckboxState {
		if (indeterminate) return 'indeterminate';
		return checked ? 'checked' : 'unchecked';
	}

	function getNextState(currentState: CheckboxState): CheckboxState {
		if (currentState === 'indeterminate') return 'checked';
		if (currentState === 'checked') return 'unchecked';
		return 'checked';
	}

	/** The element of a checkbox in a group, which keeps its registration with the group. */
	class GroupedPart extends ElementPart {
		readonly #register: () => void;

		constructor(
			props: Record<string | symbol, unknown>,
			bind: (element: HTMLElement | null) => void,
			content: () => unknown,
			register: () => void
		) {
			super(props, OWN_PROPS, undefined, bind, content);
			this.#register = register;
		}

		override get sync(): undefined {
			this.#register();
			return super.sync;
		}
	}

	// The attributes that the root renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'style',
		'aria-checked',
		'aria-disabled',
		'aria-readonly',
		'aria-required',
		'data-checkbox-root',
		'data-checked',
		'data-unchecked',
		'data-indeterminate',
		'data-pressed',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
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
		onFormReset,
		pressKeyOf,
		stopHiddenInputClick
	} from '../../primitives/hidden-input.js';
	import { getCheckboxGroupContext } from '../../checkbox-group/root/context.svelte.js';
	import { CheckboxContextView, setCheckboxContext } from './context.js';

	type CheckboxRootProps = Omit<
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
		id?: string;
		element?: HTMLSpanElement | null;
		name?: string;
		/** @default 'on' */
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
		 * Give your own code full control of `checked`. The component stops to write back to the prop,
		 * and it reports only through `onCheckedChange`. Thus the parent can refuse a change: the parent
		 * does not send the new value down. The default is off, because `bind:checked` is the usual case
		 * and it needs the write-back.
		 * @default false
		 */
		controlledChecked?: boolean;
		/**
		 * The indeterminate state. By default it goes in the two directions: use `bind:indeterminate`.
		 */
		indeterminate?: boolean;
		/**
		 * The indeterminate state at the start, for when you give no `indeterminate`.
		 * @default false
		 */
		defaultIndeterminate?: boolean;
		/**
		 * Give your own code full control of `indeterminate`. Read `controlledChecked`.
		 * @default false
		 */
		controlledIndeterminate?: boolean;
		/** The component calls it when the user changes the checked state. */
		onCheckedChange?: (checked: boolean) => void;
		/** The component calls it when the user changes the indeterminate state. From the indeterminate state, the first user action makes the checkbox checked. */
		onIndeterminateChange?: (indeterminate: boolean) => void;
		/** @default false */
		disabled?: boolean;
		/** @default false */
		readonly?: boolean;
		/** @default false */
		required?: boolean;
		children?: Snippet;
		class?: string;
		/** The accessible name, for when the user sees no name. */
		'aria-label'?: string;
		/** The id of the element that gives the checkbox its name. */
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
		indeterminate = $bindable(),
		defaultIndeterminate,
		controlledIndeterminate,
		onCheckedChange,
		onIndeterminateChange,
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
		// nothing from the checkbox: they reach the element through `restProps`, and a listener
		// exists only when the consumer gives one.
		...restProps
	}: CheckboxRootProps = $props();

	const instanceId = untrack(() => id) ?? generatedId;
	const inputId = instanceId;
	const rootId = `${instanceId}-root`;

	// Inside a `CheckboxGroup.Root` the group owns the checked state, and this checkbox becomes
	// one entry of its `value` array. Outside one the context is undefined and every path below
	// keeps the standalone behavior.
	const checkboxGroup = getCheckboxGroupContext();
	let registeredValue = untrack(() => value ?? 'on');

	const initialChecked = untrack(() => checked ?? defaultChecked ?? false);
	const initialIndeterminate = untrack(() => indeterminate ?? defaultIndeterminate ?? false);
	const initialState = resolveState(initialChecked, initialIndeterminate);

	// The uncontrolled state, when neither the prop nor a group holds it.
	let internalState = $state<CheckboxState>(initialState);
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

	let syncRegistration: (() => void) | undefined;

	if (checkboxGroup) {
		const registrationOwner = Symbol('checkbox-root');
		// Registered while the script runs, before the element exists, so the group knows the
		// checkbox at its first render. `syncRegistration` repeats it with the element attached,
		// which is what gives the group its DOM order.
		untrack(() => {
			checkboxGroup.registerCheckbox(registeredValue, {
				isDisabled: Boolean(disabled),
				owner: registrationOwner
			});
		});

		// Follows a new value or disabled state, and hands the group the element, from the
		// template effect of the root (see `GroupedPart`) rather than from an effect of its own.
		syncRegistration = () => {
			const nextValue = value ?? 'on';
			const nextDisabled = Boolean(disabled);
			const node = host.element;
			untrack(() => {
				if (registeredValue !== nextValue) {
					checkboxGroup.unregisterCheckbox(registeredValue);
				}

				registeredValue = nextValue;
				checkboxGroup.registerCheckbox(nextValue, {
					isDisabled: nextDisabled,
					element: node,
					owner: registrationOwner
				});
			});
		};

		onDestroy(() => {
			checkboxGroup.unregisterCheckbox(registeredValue);
		});
	}

	// A grouped checkbox adds the disabled and read-only state of the group to its own.
	// `required` is NOT among them: native `required` on a checkbox demands THAT box, so
	// spreading it would turn "at least one" into "every one". The group carries that
	// meaning itself, with `aria-required` on its own element.
	function isDisabled(): boolean {
		// The checkbox's own `disabled`, which is what it registers, and the group's: read here
		// rather than from the registry, which renders nothing and so is not tracked.
		return Boolean(disabled) || Boolean(checkboxGroup?.isDisabled);
	}

	function isReadOnly(): boolean {
		return Boolean(readonly) || Boolean(checkboxGroup?.isReadOnly);
	}

	// Controlled-ness is NOT inferred from the props being defined: `bind:checked={value}`
	// and `checked={value}` are indistinguishable at runtime, so inferring it silently
	// broke every `bind:checked` seeded with `false`. It is opt-in per prop instead.
	// Write the initial state back so `bind:` parents see the resolved default. Read
	// untracked: this is a deliberate one-time seed at init, not a reactive mirror.
	// Skipped when grouped: there the group holds the checked state, and seeding the prop would
	// report a value the group never agreed to.
	if (!checkboxGroup && !untrack(() => controlledChecked)) {
		checked = initialState === 'checked';
	}

	if (!untrack(() => controlledIndeterminate)) {
		indeterminate = initialState === 'indeterminate';
	}

	// The prop wins whenever it is supplied — that covers both `bind:` and a plain
	// value — and the internal state only carries the fully uncontrolled case. A group
	// outranks all of it.
	//
	// Everything the template shows, in one number. The template reads it with plain expressions:
	// Svelte puts an attribute expression that calls a function in a derived of its own, and a
	// checkbox paid a dozen of them.
	const view = $derived.by(() => {
		const state = resolveState(
			checkboxGroup
				? checkboxGroup.isSelected(value ?? 'on')
				: controlledChecked
					? Boolean(checked)
					: (checked ?? internalState === 'checked'),
			controlledIndeterminate
				? Boolean(indeterminate)
				: (indeterminate ?? internalState === 'indeterminate')
		);
		return (
			(state === 'checked' ? CHECKED : state === 'indeterminate' ? INDETERMINATE : 0) |
			(isDisabled() ? DISABLED : 0) |
			(isReadOnly() ? READONLY : 0)
		);
	});

	function clearPressState() {
		setFlag(PRESSED, false);
		pressedKey = null;
	}

	function publishState(nextState: CheckboxState, event?: Event) {
		const nextChecked = nextState === 'checked';
		const nextIndeterminate = nextState === 'indeterminate';
		const previousState = stateOf(view);
		const previousIndeterminate = previousState === 'indeterminate';
		let didChangeChecked = nextChecked !== (previousState === 'checked');

		if (checkboxGroup) {
			// The group owns the checked state, so the standalone `checked` prop is not written
			// back. The group reports the whole selection through its own `value` and `onChange`,
			// and it answers whether it took the change — a group that refuses one must not make
			// this checkbox announce it.
			didChangeChecked = checkboxGroup.setValueSelected(value ?? 'on', nextChecked) !== null;
		} else if (!controlledChecked) {
			checked = nextChecked;
		}

		if (!controlledIndeterminate) {
			indeterminate = nextIndeterminate;
		}

		if ((!checkboxGroup && !controlledChecked) || !controlledIndeterminate) {
			internalState = resolveState(
				!checkboxGroup && !controlledChecked ? nextChecked : internalState === 'checked',
				!controlledIndeterminate ? nextIndeterminate : internalState === 'indeterminate'
			);
		}

		if (didChangeChecked) {
			onCheckedChange?.(nextChecked);
		}

		if (nextIndeterminate !== previousIndeterminate) {
			onIndeterminateChange?.(nextIndeterminate);
		}

		if (event && element && document.activeElement !== element) {
			element.focus();
		}
	}

	function setState(nextState: CheckboxState, event?: Event) {
		if (isDisabled() || isReadOnly()) return;
		publishState(nextState, event);
	}

	function requestNativeToggle(event?: Event) {
		if (isDisabled() || isReadOnly()) return;
		const input = hiddenInputOf(element);
		if (!input) {
			setState(getNextState(stateOf(view)), event);
			return;
		}

		input.click();
	}

	// One handler for every event of the root and of the hidden input. Svelte delegates all of them to a listener at the
	// root of the app, and one function per checkbox is cheaper than one per event when a page
	// mounts a thousand of them.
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
				if (isDisabled() || isReadOnly()) {
					event.preventDefault();
					clearPressState();
				} else if (pointer.button === 0) {
					setFlag(PRESSED, true);
					pressedKey = null;
					// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
					// for the press only, rather than on every checkbox for the life of the page.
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
			// cannot delegate: those cost two listeners on every checkbox.
			case 'pointerover': {
				const pointer = event as PointerEvent;
				if (!crossesBoundary(pointer)) return;
				if (!isDisabled() && !isReadOnly() && (pointer.buttons & 1) === 1 && pressedKey === null) {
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
			// The `change` of the hidden input: a click on the checkbox, on a label, or a script.
			case 'change': {
				const input = event.currentTarget as HTMLInputElement;
				if (!isDisabled() && !isReadOnly()) {
					publishState(resolveState(input.checked, input.indeterminate), event);
				}
				// Keep the native input in sync when the change is refused: disabled, read-only, or
				// a controlled parent that keeps its value.
				input.checked = stateOf(view) === 'checked';
				input.indeterminate = false;
				return;
			}
		}
	}

	function setFocusVisible(visible: boolean) {
		setFlag(FOCUS_VISIBLE, visible);
	}

	function resetToInitialState() {
		publishState(initialState);
		const input = hiddenInputOf(element);
		if (input) input.checked = stateOf(view) === 'checked';
	}

	function setLabelledBy(ids: string | undefined) {
		labelledBy = ids;
	}

	// Called with the element by the effect that renders the children (see `hostContent`), and
	// with `null` when it goes: the moment to wire the hidden input (form reset, label names)
	// without an effect of its own.
	function bindElement(node: HTMLElement | null) {
		element = node as HTMLSpanElement | null;
		const input = hiddenInputOf(node);
		if (!input) return;
		if (!ariaLabel && !ariaLabelledby) requestHiddenInputLabels(input, rootId, setLabelledBy);
		// The element comes before it is in the document, and the form reset listens on the
		// document that the input ends up in.
		if (input.isConnected) onFormReset(input, resetToInitialState);
		else queueMicrotask(() => input.isConnected && onFormReset(input, resetToInitialState));
	}

	// The client renders the root without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host: ElementPart = checkboxGroup
		? new GroupedPart(
				restProps,
				bindElement,
				() => children,
				() => syncRegistration?.()
			)
		: new ElementPart(restProps, OWN_PROPS, undefined, bindElement, () => children);
	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? rootClient : rootServer;

	setCheckboxContext(
		new CheckboxContextView((key) => {
			switch (key) {
				case 'id':
					return rootId;
				case 'inputId':
					return inputId;
				case 'inputRef':
					return hiddenInputOf(element);
				case 'state':
					return stateOf(view);
				case 'pressed':
					return (flags & PRESSED) !== 0 && !isDisabled() && !isReadOnly();
				case 'isChecked':
					return stateOf(view) === 'checked';
				case 'isIndeterminate':
					return stateOf(view) === 'indeterminate';
				case 'isDisabled':
					return isDisabled();
				case 'isReadOnly':
					return isReadOnly();
				case 'required':
					return Boolean(required);
				case 'focused':
					return (flags & FOCUSED) !== 0;
				case 'focusVisible':
					return (flags & FOCUS_VISIBLE) !== 0 && !isDisabled();
			}
		}, setState)
	);
</script>

{#snippet rootClient()}
	<input
		id={inputId}
		tabindex="-1"
		type="checkbox"
		name={name ?? checkboxGroup?.name}
		value={value ?? 'on'}
		{form}
		checked={(view & CHECKED) !== 0}
		disabled={(view & DISABLED) !== 0}
		required={!!required}
		readonly={(view & READONLY) !== 0}
		aria-hidden="true"
		data-checkbox-input="true"
		onclick={stopHiddenInputClick}
		onchange={handleEvent}
		onfocusin={forwardHiddenInputFocus}
		style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
	/><span
		id={host.sync ?? rootId}
		role="checkbox"
		tabindex={view & DISABLED ? undefined : (tabindex ?? 0)}
		aria-checked={view & INDETERMINATE ? 'mixed' : view & CHECKED ? 'true' : 'false'}
		aria-disabled={(view & DISABLED) !== 0 || undefined}
		aria-readonly={(view & READONLY) !== 0 || undefined}
		aria-required={required || undefined}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : labelledBy)}
		data-checkbox-root="true"
		data-checked={(view & CHECKED) !== 0 || undefined}
		data-unchecked={(view & (CHECKED | INDETERMINATE)) === 0 || undefined}
		data-indeterminate={(view & INDETERMINATE) !== 0 || undefined}
		data-pressed={((flags & PRESSED) !== 0 && (view & (DISABLED | READONLY)) === 0) || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-readonly={(view & READONLY) !== 0 || undefined}
		data-required={required || undefined}
		data-focused={(flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((flags & FOCUS_VISIBLE) !== 0 && (view & DISABLED) === 0) || undefined}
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
		style={restProps.style ? `${restProps.style};position:relative` : 'position:relative'}
		>{@render hostContent(host)}</span
	>
{/snippet}

{#snippet rootServer()}
	<input
		id={inputId}
		tabindex="-1"
		type="checkbox"
		name={name ?? checkboxGroup?.name}
		value={value ?? 'on'}
		{form}
		checked={(view & CHECKED) !== 0}
		disabled={(view & DISABLED) !== 0}
		required={!!required}
		readonly={(view & READONLY) !== 0}
		aria-hidden="true"
		data-checkbox-input="true"
		onclick={stopHiddenInputClick}
		onchange={handleEvent}
		onfocusin={forwardHiddenInputFocus}
		style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
	/><span
		{...restProps}
		id={rootId}
		role="checkbox"
		tabindex={view & DISABLED ? undefined : (tabindex ?? 0)}
		aria-checked={view & INDETERMINATE ? 'mixed' : view & CHECKED ? 'true' : 'false'}
		aria-disabled={(view & DISABLED) !== 0 || undefined}
		aria-readonly={(view & READONLY) !== 0 || undefined}
		aria-required={required || undefined}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : labelledBy)}
		data-checkbox-root="true"
		data-checked={(view & CHECKED) !== 0 || undefined}
		data-unchecked={(view & (CHECKED | INDETERMINATE)) === 0 || undefined}
		data-indeterminate={(view & INDETERMINATE) !== 0 || undefined}
		data-pressed={((flags & PRESSED) !== 0 && (view & (DISABLED | READONLY)) === 0) || undefined}
		data-disabled={(view & DISABLED) !== 0 || undefined}
		data-readonly={(view & READONLY) !== 0 || undefined}
		data-required={required || undefined}
		data-focused={(flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((flags & FOCUS_VISIBLE) !== 0 && (view & DISABLED) === 0) || undefined}
		class={className}
		style:position="relative">{@render children?.()}</span
	>
{/snippet}

{@render render()}
