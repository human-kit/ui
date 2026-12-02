<script lang="ts">
	// Shared implementation for NumberField.Increment / NumberField.Decrement.

	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { useNumberFieldContext } from '../root/context.js';

	type NumberFieldStepperProps = HTMLButtonAttributes & {
		class?: string;
		children?: Snippet;
		direction: 1 | -1;
	};

	type ButtonMouseEvent = MouseEvent & { currentTarget: EventTarget & HTMLButtonElement };
	type ButtonPointerEvent = PointerEvent & { currentTarget: EventTarget & HTMLButtonElement };

	let {
		direction,
		children,
		class: className,
		onclick,
		onmousedown,
		onpointerdown,
		onpointerup,
		onpointercancel,
		onpointerleave,
		...restProps
	}: NumberFieldStepperProps = $props();

	const numberField = useNumberFieldContext();
	// The id that `ButtonRoot` gave a stepper without one.
	const generatedId = $props.id();
	// A plain field, not state: nothing renders from it.
	const refs: { button: HTMLButtonElement | null } = { button: null };
	let repeatDelay: ReturnType<typeof setTimeout> | null = null;
	let repeatInterval: ReturnType<typeof setInterval> | null = null;
	let steppedOnPointerDown = false;

	const isStepDisabled = $derived(
		numberField.isDisabled ||
			numberField.isReadOnly ||
			(direction === 1
				? numberField.max !== undefined &&
					numberField.value !== null &&
					numberField.value >= numberField.max
				: numberField.min !== undefined &&
					numberField.value !== null &&
					numberField.value <= numberField.min)
	);

	function clearRepeatTimers() {
		if (repeatDelay !== null) {
			clearTimeout(repeatDelay);
			repeatDelay = null;
		}
		if (repeatInterval !== null) {
			clearInterval(repeatInterval);
			repeatInterval = null;
		}
	}

	function stopRepeat() {
		clearRepeatTimers();
		removeWindowPointerListeners();
	}

	function handleWindowPointerEnd() {
		stopRepeat();
	}

	function addWindowPointerListeners() {
		if (typeof window === 'undefined') return;
		window.addEventListener('pointerup', handleWindowPointerEnd);
		window.addEventListener('pointercancel', handleWindowPointerEnd);
	}

	function removeWindowPointerListeners() {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointerup', handleWindowPointerEnd);
		window.removeEventListener('pointercancel', handleWindowPointerEnd);
	}

	function focusInput() {
		numberField.inputRef?.focus();
		numberField.syncFocusWithin();
	}

	function step(event: Event): boolean {
		if (isStepDisabled) return false;
		numberField.stepBy(direction, {
			reason: direction === 1 ? 'increment-press' : 'decrement-press',
			event
		});
		focusInput();
		return true;
	}

	function startRepeat(event: Event) {
		stopRepeat();
		// The button disables itself at the bound, which can suppress its own
		// pointerup; listen on window so the hold always ends with the press.
		addWindowPointerListeners();
		// A stepper that leaves the page during a hold ends the hold here, and not in an
		// `onDestroy`: that would be one more effect in each stepper, for a hold that is rare.
		repeatDelay = setTimeout(() => {
			if (!refs.button?.isConnected) return stopRepeat();
			repeatInterval = setInterval(() => {
				if (!refs.button?.isConnected || !step(event)) {
					stopRepeat();
				}
			}, 60);
		}, 400);
	}

	function handleMouseDown(event: ButtonMouseEvent) {
		event.preventDefault();
		onmousedown?.(event);
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (event.button !== 0) return;
		event.preventDefault();
		steppedOnPointerDown = step(event);
		if (steppedOnPointerDown) {
			startRepeat(event);
		}
		onpointerdown?.(event);
	}

	function handlePointerUp(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		stopRepeat();
		onpointerup?.(event);
	}

	function handlePointerCancel(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		stopRepeat();
		steppedOnPointerDown = false;
		onpointercancel?.(event);
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		stopRepeat();
		onpointerleave?.(event);
	}

	function handleClick(event: ButtonMouseEvent) {
		if (!steppedOnPointerDown) {
			step(event);
		}
		steppedOnPointerDown = false;
		onclick?.(event);
	}

	// The hover, press and focus state of a `Button.Root`, without its component.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, isStepDisabled, handleEvent);
		switch (event.type) {
			case 'click':
				if (!event.defaultPrevented) handleClick(event as ButtonMouseEvent);
				return;
			case 'mousedown':
				if (!event.defaultPrevented) handleMouseDown(event as ButtonMouseEvent);
				return;
			case 'pointerdown':
				if (!event.defaultPrevented) handlePointerDown(event as ButtonPointerEvent);
				return;
			case 'pointerup':
				handlePointerUp(event as ButtonPointerEvent);
				return;
		}
		forwardButtonEvent(restProps, event);
	}
</script>

<button
	{...restProps}
	bind:this={() => refs.button, (node) => (refs.button = node)}
	id={restProps.id ?? generatedId}
	type="button"
	tabindex={-1}
	aria-label={direction === 1 ? numberField.incrementAriaLabel : numberField.decrementAriaLabel}
	aria-controls={numberField.inputId}
	disabled={isStepDisabled}
	class={className}
	{...direction === 1
		? { 'data-number-field-increment': 'true' }
		: { 'data-number-field-decrement': 'true' }}
	data-disabled={isStepDisabled || undefined}
	data-readonly={numberField.isReadOnly || undefined}
	data-invalid={numberField.isInvalid || undefined}
	data-scrubbing={numberField.scrubbing || undefined}
	data-button-root="true"
	data-hovered={((interaction.flags & HOVERED) !== 0 && !isStepDisabled) || undefined}
	data-pressed={((interaction.flags & PRESSED) !== 0 && !isStepDisabled) || undefined}
	data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !isStepDisabled) || undefined}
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
	onpointercancel={handlePointerCancel}
	onpointerleave={handlePointerLeave}
>
	{#if children}
		{@render children()}
	{:else}
		{direction === 1 ? '+' : '-'}
	{/if}
</button>
