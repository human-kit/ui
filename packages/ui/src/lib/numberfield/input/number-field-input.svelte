<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';

	// The attributes that the input renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'type',
		'role',
		'value',
		'inputmode',
		'autocomplete',
		'disabled',
		'readonly',
		'required',
		'class',
		'aria-valuemin',
		'aria-valuemax',
		'aria-valuenow',
		'aria-valuetext',
		'aria-disabled',
		'aria-readonly',
		'aria-required',
		'aria-invalid',
		'data-number-field-input',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-out-of-range',
		'data-input-state',
		'data-focused',
		'data-focus-visible',
		'data-scrubbing'
	]);

	/** The input of a field: its rest props, and the validation message of the field. */
	class InputPart extends ElementPart {
		readonly #validationMessage: () => string;

		constructor(
			props: Record<string | symbol, unknown>,
			validationMessage: () => string,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, OWN_PROPS, undefined, bind);
			this.#validationMessage = validationMessage;
		}

		// The custom validity follows the field in the template effect of the element, instead of
		// in an effect of its own.
		override get sync(): undefined {
			const message = this.#validationMessage();
			(this.element as HTMLInputElement | null)?.setCustomValidity(message);
			return super.sync;
		}
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useNumberFieldContext } from '../root/context.js';
	import { normalizeStep } from '../root/number-utils.js';

	type NumberFieldInputProps = Omit<
		HTMLInputAttributes,
		| 'class'
		| 'type'
		| 'value'
		| 'role'
		| 'disabled'
		| 'readonly'
		| 'required'
		| 'aria-valuemin'
		| 'aria-valuemax'
		| 'aria-valuenow'
		| 'aria-valuetext'
		| 'aria-disabled'
		| 'aria-readonly'
		| 'aria-required'
		| 'aria-invalid'
		| 'name'
	> & {
		class?: string;
		element?: HTMLInputElement | null;
	};

	// No defaults in the destructuring: a default costs a prop signal per instance, and a page
	// can mount hundreds of fields. The defaults live where the value is read.
	let {
		class: className,
		id,
		inputmode,
		autocomplete,
		element = $bindable(),
		oninput: onInputExternal,
		onbeforeinput: onBeforeInputExternal,
		onfocus: onFocusExternal,
		onblur: onBlurExternal,
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		onpointerdown: onPointerDownExternal,
		// The other handlers of the consumer (`onwheel`, `onmouseenter`, ...) need nothing from the
		// input: they reach the element through `restProps`, and a listener exists only when the
		// consumer gives one.
		...restProps
	}: NumberFieldInputProps = $props();

	const numberField = useNumberFieldContext();
	// Handed the element by `bindElement` rather than in an effect of its own.
	const typed = new TypedBeforeHydration();

	// svelte-ignore state_referenced_locally
	const host = new InputPart(
		restProps,
		() => numberField.validationMessage,
		(node) => {
			element = node as HTMLInputElement | null;
			numberField.setInputRef(element);
		}
	);

	// The setter of `bind:this`, in place of an effect: it hands the element to the part, and to
	// `typed` after the `bind:value` has read what hydration found.
	function bindElement(node: HTMLInputElement | null) {
		host.connect(node);
		if (node) typed.settle(node);
	}

	function handleInput(event: Event) {
		// Pasted text with unsupported alphabetic characters (e.g. "1e5") is kept
		// as-is and flagged invalid by the parser instead of being stripped and
		// reinterpreted as a different number.
		numberField.setInputValue((event.currentTarget as HTMLInputElement).value, 'input', event);
	}

	function handleBeforeInput(event: InputEvent) {
		if (numberField.isDisabled || numberField.isReadOnly) return;
		if (!event.data || !/\p{L}/u.test(event.data)) return;

		event.preventDefault();
	}

	// The wheel steps a focused, hovered field only, so the listener exists only while the field
	// has the focus, and only when wheel scrub is on: an input does not slow the scroll of the
	// page with a listener that is not passive.
	function handleWheel(event: WheelEvent) {
		const input = event.currentTarget as HTMLInputElement;
		if (!numberField.allowWheelScrub || !numberField.focused || !input.matches(':hover')) return;
		if (numberField.isDisabled || numberField.isReadOnly) return;

		event.preventDefault();
		numberField.stepBy(event.deltaY < 0 ? 1 : -1, { reason: 'wheel', event });
	}

	function handleFocus(event: FocusEvent) {
		const input = event.currentTarget as HTMLInputElement;
		if (numberField.isDisabled) return;
		numberField.setFocused(true);
		numberField.setFocusVisible(shouldShowFocusVisible(input));
		numberField.syncFocusWithin();
		if (numberField.allowWheelScrub) {
			input.addEventListener('wheel', handleWheel, { passive: false });
		}
	}

	function handleBlur(event: FocusEvent) {
		(event.currentTarget as HTMLInputElement).removeEventListener('wheel', handleWheel);
		numberField.setFocused(false);
		numberField.commitInputValue('input-blur', event);
		queueMicrotask(() => {
			numberField.syncFocusWithin();
		});
	}

	function handlePointerModality(event: PointerEvent | MouseEvent) {
		trackInteractionModality(event, event.currentTarget as HTMLInputElement);
		numberField.setFocusVisible(false);
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, event.currentTarget as HTMLInputElement);
		numberField.setFocusVisible(true);

		if (numberField.isDisabled) return;

		if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			event.preventDefault();
			const direction = event.key === 'ArrowUp' ? 1 : -1;
			const baseStep = normalizeStep(numberField.step);
			const multiplier = event.shiftKey
				? numberField.largeStep / baseStep
				: event.metaKey || event.ctrlKey
					? numberField.smallStep / baseStep
					: 1;
			numberField.stepBy(direction, { reason: 'keyboard', event, multiplier });
			return;
		}

		if (event.key === 'PageUp' || event.key === 'PageDown') {
			event.preventDefault();
			numberField.stepBy(event.key === 'PageUp' ? 1 : -1, {
				reason: 'keyboard',
				event,
				multiplier: numberField.largeStep / normalizeStep(numberField.step)
			});
			return;
		}

		if (event.key === 'Home' && numberField.min !== undefined) {
			event.preventDefault();
			numberField.commitValue(numberField.min, 'keyboard', event);
			return;
		}

		if (event.key === 'End' && numberField.max !== undefined) {
			event.preventDefault();
			numberField.commitValue(numberField.max, 'keyboard', event);
			return;
		}

		if (event.key === 'Enter') {
			numberField.commitInputValue('keyboard', event);
		}
	}

	type Handler<E extends Event> = ((event: E & { currentTarget: HTMLInputElement }) => void) | null;

	// One handler for every event of the input, which Svelte delegates to the root of the app: one
	// function per field instead of a listener and a wrapper per event. The handler of the field
	// runs first, then the one of the consumer, as before. `focusin` and `focusout` stand in for
	// `focus` and `blur`: an input has no descendants, so they are the same moments, and they are
	// delegated.
	function handleEvent(event: Event) {
		let external: Handler<never> | undefined;
		switch (event.type) {
			case 'input':
				handleInput(event);
				external = onInputExternal as Handler<never>;
				break;
			case 'beforeinput':
				handleBeforeInput(event as InputEvent);
				external = onBeforeInputExternal as Handler<never>;
				break;
			case 'focusin':
				handleFocus(event as FocusEvent);
				external = onFocusExternal as Handler<never>;
				break;
			case 'focusout':
				handleBlur(event as FocusEvent);
				external = onBlurExternal as Handler<never>;
				break;
			case 'keydown':
				handleKeyDown(event as KeyboardEvent);
				external = onKeyDownExternal as Handler<never>;
				break;
			case 'mousedown':
				handlePointerModality(event as MouseEvent);
				external = onMouseDownExternal as Handler<never>;
				break;
			case 'pointerdown':
				handlePointerModality(event as PointerEvent);
				external = onPointerDownExternal as Handler<never>;
				break;
		}
		(external as ((event: Event) => void) | null | undefined)?.(event);
	}

	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? inputClient : inputServer;
</script>

{#snippet inputClient()}
	<input
		bind:this={() => host.element as HTMLInputElement | null, bindElement}
		id={host.sync ?? id ?? numberField.inputId}
		type="text"
		role="spinbutton"
		inputmode={inputmode ?? 'decimal'}
		autocomplete={autocomplete ?? 'off'}
		bind:value={() => typed.read(numberField.inputValue), typed.adopt}
		disabled={numberField.isDisabled}
		readonly={numberField.isReadOnly}
		required={numberField.isRequired}
		aria-valuemin={numberField.min}
		aria-valuemax={numberField.max}
		aria-valuenow={numberField.ariaValueNow}
		aria-valuetext={numberField.ariaValueText}
		aria-disabled={numberField.isDisabled || undefined}
		aria-readonly={numberField.isReadOnly || undefined}
		aria-required={numberField.isRequired || undefined}
		aria-invalid={numberField.isInvalid ? 'true' : undefined}
		data-number-field-input="true"
		data-disabled={numberField.isDisabled || undefined}
		data-readonly={numberField.isReadOnly || undefined}
		data-required={numberField.isRequired || undefined}
		data-invalid={numberField.isInvalid || undefined}
		data-out-of-range={numberField.isOutOfRange || undefined}
		data-input-state={numberField.inputState}
		data-focused={numberField.focused || undefined}
		data-focus-visible={numberField.focusVisible || undefined}
		data-scrubbing={numberField.scrubbing || undefined}
		oninput={handleEvent}
		onbeforeinput={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
		onkeydown={handleEvent}
		onmousedown={handleEvent}
		onpointerdown={handleEvent}
		class={className}
	/>
{/snippet}

{#snippet inputServer()}
	<input
		{...restProps}
		id={id ?? numberField.inputId}
		type="text"
		role="spinbutton"
		inputmode={inputmode ?? 'decimal'}
		autocomplete={autocomplete ?? 'off'}
		value={numberField.inputValue}
		disabled={numberField.isDisabled}
		readonly={numberField.isReadOnly}
		required={numberField.isRequired}
		aria-valuemin={numberField.min}
		aria-valuemax={numberField.max}
		aria-valuenow={numberField.ariaValueNow}
		aria-valuetext={numberField.ariaValueText}
		aria-disabled={numberField.isDisabled || undefined}
		aria-readonly={numberField.isReadOnly || undefined}
		aria-required={numberField.isRequired || undefined}
		aria-invalid={numberField.isInvalid ? 'true' : undefined}
		data-number-field-input="true"
		data-disabled={numberField.isDisabled || undefined}
		data-readonly={numberField.isReadOnly || undefined}
		data-required={numberField.isRequired || undefined}
		data-invalid={numberField.isInvalid || undefined}
		data-out-of-range={numberField.isOutOfRange || undefined}
		data-input-state={numberField.inputState}
		class={className}
	/>
{/snippet}

{@render render()}
