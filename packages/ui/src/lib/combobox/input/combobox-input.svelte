<script lang="ts" module>
	// The interaction state of the input, in one number.
	const HOVERED = 1;
	const FOCUSED = 2;
	const FOCUS_VISIBLE = 4;

	// The attributes that the input renders before the props of the consumer, as its spread did:
	// defaults that a prop of the same name replaces (see `syncOver`).
	const DEFAULTS: ReadonlySet<string> = new Set([
		'role',
		'aria-autocomplete',
		'aria-expanded',
		'aria-haspopup',
		'aria-controls',
		'aria-activedescendant',
		'autocomplete',
		'data-1p-ignore',
		'data-lpignore',
		'data-form-type'
	]);

	// Those, and the attributes that the input renders after the props: a prop of the same name
	// does not replace these.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...DEFAULTS,
		'value',
		'aria-readonly',
		'aria-required',
		'data-input-root',
		'data-disabled',
		'data-readonly',
		'data-invalid',
		'data-required',
		'data-hovered',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { isClosingRefusalMessage, watchRefusalMessage } from '../../primitives/refused-submit.js';
	import { stopRest, syncOver, type OverOwner } from '../../primitives/rest-props.svelte.js';
	import { getComboBoxTagDomId, useComboBoxContext } from '../root/context.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import { isAriaInvalidValue } from '../../utils/aria-invalid.js';

	type ComboBoxInputProps = HTMLInputAttributes & {
		/** The accessible name of the input. */
		'aria-label'?: string;
		/** The id of the element that gives this input its name. */
		'aria-labelledby'?: string;
		/** The id of the element that describes this input, for example the instructions. */
		'aria-describedby'?: string;
		class?: string;
		/** Marks the value as not valid. The component sets `aria-invalid` and `data-invalid`. */
		invalid?: boolean;
	};

	type Handler<E extends Event> = ((event: E & { currentTarget: HTMLInputElement }) => void) | null;

	const generatedId = $props.id();

	// The input renders the element of the shared `Input` itself, with the same attributes and
	// the same state, rather than through that component: the combobox needs none of its other
	// options, and a page that has a combobox and no plain input does not ship it.
	let {
		id,
		type,
		class: className,
		disabled,
		readonly,
		required,
		invalid,
		'aria-invalid': ariaInvalidProp,
		autofocus,
		oninput: onInputExternal,
		onfocus: onFocusExternal,
		onmousedown: onMouseDownExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		onpointerdown: onPointerDownExternal,
		onmouseenter: onMouseEnterExternal,
		onmouseleave: onMouseLeaveExternal,
		...restProps
	}: ComboBoxInputProps = $props();

	const ctx = useComboBoxContext();
	const field = ctx.field;
	const resolvedId = untrack(() => (field ? field.claim(id) : id)) ?? generatedId;
	// svelte-ignore state_referenced_locally
	const attributes = field?.named(restProps) ?? restProps;
	// Handed the element by `bindElement` rather than in an effect of its own.
	const typed = new TypedBeforeHydration();

	// Not reactive: only the handlers read it.
	let inputRef: HTMLInputElement | null = null;
	let flags = $state(0);

	function setFlag(flag: number, on: boolean) {
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) flags = next;
	}

	// The `disabled` and `readonly` of the consumer win over the ones of the combobox, as they
	// did through the shared input.
	const isDisabled = () => Boolean(disabled ?? ctx.isDisabled);

	// The setter of `bind:this`, in place of an effect: it hands the element to the combobox, and
	// to `typed` after the `bind:value` has read what hydration found.
	function bindElement(node: HTMLInputElement | null) {
		inputRef = node;
		if (!node) {
			stopRest(rest);
			return;
		}
		ctx.setInputRef(node);
		ctx.setTriggerRef(node);
		typed.settle(node);
		watchRefusalMessage(node);
		// Native `autofocus` focuses only the first such element that a document inserts, so it
		// fails for an input that mounts inside an open popover or dialog.
		if (autofocus) node.focus();
	}

	// The read is for Svelte before 5.38.5: it compares the value again at once, and a script can
	// send an `input` event before the combobox's own change is on screen, as `TagsInput` does.
	function adopt(value: unknown) {
		typed.read(ctx.displayValue);
		typed.adopt(value);
	}

	function handleInput(event: Event) {
		ctx.setFocusedTagId(null);
		const target = event.target as HTMLInputElement;
		ctx.setInputValue(target.value);
		// Open on input for all trigger modes when user types
		if (!ctx.isOpen && target.value.length > 0) {
			ctx.open({ reason: 'input' });
		}
	}

	let focusOpenRafId: number | null = null;

	function handleFocus() {
		if (!isDisabled()) {
			setFlag(FOCUSED, true);
			setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(inputRef));
		}
		ctx.setFocusVisible(shouldShowFocusVisible(inputRef));

		// Open on focus if trigger is 'focus'
		// Use a small delay to avoid opening immediately on programmatic focus
		// (e.g., from a focus trap). This gives time for refs to be set up.
		if (ctx.trigger === 'focus' && !ctx.isOpen) {
			cancelFocusOpen();
			focusOpenRafId = requestAnimationFrame(() => {
				focusOpenRafId = null;
				// Only open if focus is still on the input (it may have moved on
				// in the meantime, e.g. a focus trap passing through).
				// A disabled toolbar makes the input read-only, and the keyboard still reaches it.
				if (
					ctx.trigger === 'focus' &&
					!ctx.isOpen &&
					document.activeElement === inputRef &&
					!inputRef?.readOnly
				) {
					ctx.open();
				}
			});
		}
	}

	function cancelFocusOpen() {
		if (focusOpenRafId === null) return;
		cancelAnimationFrame(focusOpenRafId);
		focusOpenRafId = null;
	}

	$effect(() => cancelFocusOpen);

	function handleMouseDown(event: MouseEvent) {
		trackInteractionModality(event, inputRef);
		setFlag(FOCUS_VISIBLE, false);
		ctx.setFocusVisible(false);
		ctx.setFocusedTagId(null);
		// Open on press if trigger is 'press'
		if (ctx.trigger === 'press' && !ctx.isOpen && !ctx.isDisabled && !ctx.isReadOnly) {
			ctx.open();
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, inputRef);
		setFlag(FOCUS_VISIBLE, flags & FOCUSED ? true : shouldShowFocusVisible(inputRef));
		ctx.setFocusVisible(shouldShowFocusVisible(inputRef));
		ctx.handleKeydown(event);
		// The key opened the list before the frame of the focus. If the next key closes it in the same
		// frame, the focus must not open it again.
		if (ctx.isOpen) cancelFocusOpen();
	}

	function handleBlur(event: FocusEvent) {
		setFlag(FOCUSED | FOCUS_VISIBLE, false);
		ctx.setFocusVisible(false);
		// Restore selection label or deselect if empty
		ctx.handleInputBlur(event);
	}

	// One handler for every event of the input: the one of the combobox runs first, then the one
	// of the consumer, as before.
	function handleEvent(event: Event) {
		if (isClosingRefusalMessage()) return;
		let external: Handler<never> | undefined;
		switch (event.type) {
			case 'input':
				handleInput(event);
				external = onInputExternal as Handler<never>;
				break;
			case 'focus':
				handleFocus();
				external = onFocusExternal as Handler<never>;
				break;
			case 'blur':
				handleBlur(event as FocusEvent);
				external = onBlurExternal as Handler<never>;
				break;
			case 'keydown':
				handleKeyDown(event as KeyboardEvent);
				external = onKeyDownExternal as Handler<never>;
				break;
			case 'mousedown':
				handleMouseDown(event as MouseEvent);
				external = onMouseDownExternal as Handler<never>;
				break;
			case 'pointerdown':
				trackInteractionModality(event, inputRef);
				setFlag(FOCUS_VISIBLE, false);
				external = onPointerDownExternal as Handler<never>;
				break;
			case 'mouseenter':
				setFlag(HOVERED, !isDisabled());
				external = onMouseEnterExternal as Handler<never>;
				break;
			case 'mouseleave':
				setFlag(HOVERED, false);
				external = onMouseLeaveExternal as Handler<never>;
				break;
		}
		(external as ((event: Event) => void) | null | undefined)?.(event);
	}

	// The props of the consumer go to the input by hand instead of with a spread (see
	// `syncOver`): once `bind:this` handed the element over, and then last in the template
	// effect, after the defaults that a prop replaces.
	const rest: OverOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (inputRef) syncOver(rest, inputRef, attributes, OWN_PROPS, DEFAULTS);
			return undefined;
		}
	};
	$effect(() => {
		void rest.sync;
	});

	const invalidValue = () =>
		Boolean(invalid || field?.invalid || isAriaInvalidValue(ariaInvalidProp));

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? inputClient : inputServer;
</script>

<!--
	`autocomplete="new-password"` where "off" is what you would expect: Chrome ignores "off"
	on a field it has classified as part of an address form, so a combobox called "País" got
	the browser's saved-addresses dropdown *over* its own option list. "new-password" is the
	one value Chromium honours as "never autofill this", and on a text input it shows no
	password UI of its own. The `data-*` attributes are the equivalent opt-out for the common
	password managers. Consumers can still override it through `restProps`.

	The state attributes are the ones of the shared `Input`, and `data-input-root` with them:
	a stylesheet written for the inputs of the page reaches this one too. A disabled input shows
	no interaction state.
-->
{#snippet inputClient()}
	<input
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={ctx.isOpen}
		aria-haspopup="listbox"
		aria-controls={ctx.isOpen ? `combobox-listbox-${ctx.instanceId}` : undefined}
		aria-activedescendant={ctx.focusedTagId !== null
			? getComboBoxTagDomId(ctx.instanceId, ctx.focusedTagId)
			: ctx.focusedItemId !== null
				? `combobox-item-${ctx.instanceId}-${ctx.focusedItemId}`
				: undefined}
		autocomplete="new-password"
		data-1p-ignore
		data-lpignore="true"
		data-form-type="other"
		bind:this={() => inputRef, bindElement}
		id={resolvedId}
		type={type ?? 'text'}
		bind:value={() => typed.read(ctx.displayValue), adopt}
		disabled={disabled ?? ctx.isDisabled}
		readonly={readonly ?? ctx.isReadOnly}
		required={required ?? (field?.required && ctx.selectedValue.size === 0)}
		aria-invalid={invalidValue()
			? ariaInvalidProp === 'grammar' || ariaInvalidProp === 'spelling'
				? ariaInvalidProp
				: 'true'
			: undefined}
		aria-readonly={(readonly ?? ctx.isReadOnly) || undefined}
		aria-required={required || field?.required || undefined}
		data-input-root="true"
		data-disabled={isDisabled() || undefined}
		data-readonly={(readonly ?? ctx.isReadOnly) || undefined}
		data-invalid={invalidValue() || undefined}
		data-required={required || field?.required || undefined}
		data-hovered={(!isDisabled() && (flags & HOVERED) !== 0) || undefined}
		data-focused={(!isDisabled() && (flags & FOCUSED) !== 0) || undefined}
		data-focus-visible={(!isDisabled() && (flags & FOCUS_VISIBLE) !== 0) || undefined}
		oninput={handleEvent}
		onfocus={handleEvent}
		onblur={handleEvent}
		onkeydown={handleEvent}
		onmousedown={handleEvent}
		onpointerdown={handleEvent}
		onmouseenter={handleEvent}
		onmouseleave={handleEvent}
		class={rest.sync ?? className}
	/>
{/snippet}

{#snippet inputServer()}
	<input
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={ctx.isOpen}
		aria-haspopup="listbox"
		aria-controls={ctx.isOpen ? `combobox-listbox-${ctx.instanceId}` : undefined}
		aria-activedescendant={ctx.focusedTagId !== null
			? getComboBoxTagDomId(ctx.instanceId, ctx.focusedTagId)
			: ctx.focusedItemId !== null
				? `combobox-item-${ctx.instanceId}-${ctx.focusedItemId}`
				: undefined}
		autocomplete="new-password"
		data-1p-ignore
		data-lpignore="true"
		data-form-type="other"
		{...attributes}
		id={resolvedId}
		type={type ?? 'text'}
		bind:value={() => typed.read(ctx.displayValue), adopt}
		disabled={disabled ?? ctx.isDisabled}
		readonly={readonly ?? ctx.isReadOnly}
		required={required ?? (field?.required && ctx.selectedValue.size === 0)}
		aria-invalid={invalidValue()
			? ariaInvalidProp === 'grammar' || ariaInvalidProp === 'spelling'
				? ariaInvalidProp
				: 'true'
			: undefined}
		aria-readonly={(readonly ?? ctx.isReadOnly) || undefined}
		aria-required={required || field?.required || undefined}
		data-input-root="true"
		data-disabled={isDisabled() || undefined}
		data-readonly={(readonly ?? ctx.isReadOnly) || undefined}
		data-invalid={invalidValue() || undefined}
		data-required={required || field?.required || undefined}
		data-hovered={(!isDisabled() && (flags & HOVERED) !== 0) || undefined}
		data-focused={(!isDisabled() && (flags & FOCUSED) !== 0) || undefined}
		data-focus-visible={(!isDisabled() && (flags & FOCUS_VISIBLE) !== 0) || undefined}
		class={className}
	/>
{/snippet}

{@render render()}
