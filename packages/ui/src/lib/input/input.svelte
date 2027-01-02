<script lang="ts" module>
	// The attributes that the input renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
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

	// The interaction state in one signal.
	const HOVERED = 1;
	const FOCUSED = 2;
	const FOCUS_VISIBLE = 4;
</script>

<script lang="ts">
	import { browser } from '../internal/environment.js';
	import { untrack } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../primitives/input-modality.js';
	import { takeField } from '../primitives/field-context.js';
	import { onFormReset } from '../primitives/form-reset.js';
	import { stopRest, syncRest, type RestOwner } from '../primitives/rest-props.svelte.js';
	import { TypedBeforeHydration } from '../primitives/typed-before-hydration.svelte.js';
	import { isAriaInvalidValue } from '../utils/aria-invalid.js';
	import type { ClassValue } from '../utils/cn.js';
	import { keptProp } from '../primitives/kept-prop.svelte.js';

	type AriaInvalidValue = HTMLInputAttributes['aria-invalid'];

	type InputProps = HTMLInputAttributes & {
		class?: ClassValue;
		/**
		 * Disables the input, with the native attribute.
		 * @default false
		 */
		disabled?: boolean | null;
		/**
		 * The native `readonly` attribute. The component also sets `aria-readonly`.
		 * @default false
		 */
		readonly?: boolean | null;
		/**
		 * Marks the value as not valid. The component sets `aria-invalid` and `data-invalid`.
		 * @default false
		 */
		invalid?: boolean;
		/**
		 * The native `required` attribute. The component also sets `aria-required`.
		 * @default false
		 */
		required?: boolean | null;
		/** The value. You can bind it. */
		value?: HTMLInputAttributes['value'];
		/** The value at the start, for when you give no `value`. A form reset goes back to it. */
		defaultValue?: HTMLInputAttributes['value'];
		/** A bindable reference to the input element. */
		element?: HTMLInputElement | null;
	};

	const generatedId = $props.id();

	// The other handlers of the consumer (`onmouseenter`, `onchange`...) need nothing from the
	// input: they reach the element with the rest of the props.
	let {
		id,
		type = 'text',
		class: className,
		disabled,
		readonly,
		required,
		invalid,
		'aria-invalid': ariaInvalidProp,
		autofocus,
		value: valueProp = $bindable<HTMLInputElement['value']>(),
		defaultValue,
		element = $bindable(),
		oninput: onInputExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		onpointerdown: onPointerDownExternal,
		...restProps
	}: InputProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	const field = takeField();
	const resolvedId = untrack(() => (field ? field.claim(id) : id)) ?? generatedId;
	// svelte-ignore state_referenced_locally
	const attributes = field?.rest(restProps) ?? restProps;
	const initialValue = untrack(() => keptValue.value ?? defaultValue);
	if (initialValue !== untrack(() => keptValue.value)) keptValue.value = initialValue;

	let inputRef: HTMLInputElement | null = $state(null);
	// Handed the element by `bindElement` rather than in an effect of its own.
	const typed = new TypedBeforeHydration();
	// `HOVERED`, `FOCUSED` and `FOCUS_VISIBLE`.
	let flags = $state(0);

	const resolvedInvalid = $derived(
		Boolean(invalid || field?.invalid || isAriaInvalidValue(ariaInvalidProp))
	);
	const renderedAriaInvalid = $derived.by<AriaInvalidValue | undefined>(() => {
		if (!resolvedInvalid) return undefined;
		return ariaInvalidProp === 'grammar' || ariaInvalidProp === 'spelling'
			? ariaInvalidProp
			: 'true';
	});

	// The props of the consumer go to the element by hand instead of with a spread, which brings
	// a large part of the runtime of Svelte into the bundle (see `syncRest`). The template reads
	// `sync` in its one effect, which runs again once the element is bound.
	const rest: RestOwner & { readonly sync: undefined } = {
		rest: null,
		get sync() {
			if (inputRef) syncRest(rest, inputRef, attributes, OWN_PROPS);
			return undefined;
		}
	};

	// The setter of `bind:this`, in place of an effect: it hands the element to `element`, and to
	// `typed` after the `bind:value` has read what hydration found.
	function bindElement(node: HTMLInputElement | null) {
		inputRef = node;
		element = node;
		if (!node) {
			stopRest(rest);
			return;
		}
		typed.settle(node);
		onFormReset(node, () => (keptValue.value = initialValue));
		// Native `autofocus` only focuses the first autofocus element inserted per document, so
		// it silently fails for inputs that mount inside an already-open popover/dialog or remount
		// as a view swaps. Focus the element on mount instead so it works every time it appears.
		if (untrack(() => autofocus)) node.focus();
	}

	$effect(() => {
		if (disabled || field?.disabled) flags = 0;
	});

	function setFlags(next: number) {
		if (next !== flags) flags = next;
	}

	// The binding below compares a number input's value as a number (`bind:value` does), so it
	// is handed one; the value itself stays the string the input writes.
	function boundValue() {
		const shown = typed.read(keptValue.value);
		if (type !== 'number' && type !== 'range') return shown;
		if (shown === '' || shown === null || shown === undefined) return null;
		const numeric = Number(shown);
		return Number.isNaN(numeric) ? shown : numeric;
	}

	// In the middle of the text, the binding gives the key to the owner. It then compares the text that
	// the owner made of it, such as the same one in capitals, and puts the caret back. At the end the
	// caret stays at the end: an old Svelte puts it back in front of a longer text.
	function adopt(value: unknown) {
		typed.adopt(value);
		// A letter after the caret. A field for a number has no caret, and its value has no letters.
		if ((value as string | null)?.[inputRef?.selectionEnd as number])
			keptValue.value = value as string;
	}

	type Handler = ((event: Event) => void) | null | undefined;

	// One handler for every event of the input, which Svelte delegates to the root of the app.
	// The handler of the input runs first, then the one of the consumer. `focusin`/`focusout` and
	// `mouseover`/`mouseout` stand in for `focus`/`blur` and `mouseenter`/`mouseleave`: an input
	// has no descendants, so they are the same moments, and they are delegated.
	function handleEvent(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		let external: unknown;
		switch (event.type) {
			case 'input':
				// The binding can have given this text to the owner.
				if (input.value !== keptValue.value) keptValue.value = input.value;
				external = onInputExternal;
				break;
			case 'focusin':
				if (!(disabled || field?.disabled)) {
					setFlags(
						(flags & HOVERED) | FOCUSED | (shouldShowFocusVisible(input) ? FOCUS_VISIBLE : 0)
					);
				}
				external = onFocusExternal;
				break;
			case 'focusout':
				setFlags(flags & HOVERED);
				external = onBlurExternal;
				break;
			case 'keydown':
				trackInteractionModality(event, input);
				setFlags(
					flags & FOCUSED || shouldShowFocusVisible(input)
						? flags | FOCUS_VISIBLE
						: flags & ~FOCUS_VISIBLE
				);
				external = onKeyDownExternal;
				break;
			case 'mousedown':
			case 'pointerdown':
				trackInteractionModality(event, input);
				setFlags(flags & ~FOCUS_VISIBLE);
				external = event.type === 'mousedown' ? onMouseDownExternal : onPointerDownExternal;
				break;
			case 'mouseover':
				setFlags(disabled || field?.disabled ? flags & ~HOVERED : flags | HOVERED);
				return;
			case 'mouseout':
				setFlags(flags & ~HOVERED);
				return;
		}
		(external as Handler)?.(event);
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? inputClient : inputServer;
</script>

{#snippet inputClient()}
	<input
		bind:this={() => inputRef, bindElement}
		id={rest.sync ?? resolvedId}
		{type}
		bind:value={boundValue, adopt}
		disabled={disabled || field?.disabled}
		{readonly}
		required={required || field?.required}
		aria-invalid={renderedAriaInvalid}
		aria-readonly={readonly || undefined}
		aria-required={required || field?.required || undefined}
		data-input-root="true"
		data-disabled={disabled || field?.disabled || undefined}
		data-readonly={readonly || undefined}
		data-invalid={resolvedInvalid || undefined}
		data-required={required || field?.required || undefined}
		data-hovered={(flags & HOVERED) !== 0 || undefined}
		data-focused={(flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={(flags & FOCUS_VISIBLE) !== 0 || undefined}
		oninput={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
		onkeydown={handleEvent}
		onmousedown={handleEvent}
		onpointerdown={handleEvent}
		onmouseover={handleEvent}
		onmouseout={handleEvent}
		class={className}
	/>
{/snippet}

{#snippet inputServer()}
	<input
		{...attributes}
		id={resolvedId}
		{type}
		value={keptValue.value}
		disabled={disabled || field?.disabled}
		{readonly}
		required={required || field?.required}
		aria-invalid={renderedAriaInvalid}
		aria-readonly={readonly || undefined}
		aria-required={required || field?.required || undefined}
		data-input-root="true"
		data-disabled={disabled || field?.disabled || undefined}
		data-readonly={readonly || undefined}
		data-invalid={resolvedInvalid || undefined}
		data-required={required || field?.required || undefined}
		class={className}
	/>
{/snippet}

{@render render()}
