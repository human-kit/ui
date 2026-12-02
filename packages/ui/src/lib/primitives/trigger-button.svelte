<!--
	@component
	An internal disclosure trigger: a native button with the interaction attributes of `ButtonRoot`
	(`data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`), for the triggers that
	need none of its other features (`pending`, `focusableWhenDisabled`, a render-state snippet).

	A page can have hundreds of these, so the cost per instance matters. It has no effects and no
	live region, and it listens only through delegated events (`focusin`, `mouseover`...): those
	add no listener per element. It subscribes to the input modality only while it has the focus.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		subscribeInputModality,
		trackInteractionModality
	} from './input-modality.js';

	type TriggerButtonProps = Omit<HTMLButtonAttributes, 'children' | 'disabled'> & {
		children?: Snippet;
		disabled?: boolean;
		element?: HTMLButtonElement | null;
	};

	let {
		children,
		disabled = false,
		element = $bindable<HTMLButtonElement | null>(null),
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onpointerdown: onPointerDownExternal,
		onmousedown: onMouseDownExternal,
		onpointerup: onPointerUpExternal,
		onpointerover: onPointerOverExternal,
		onpointerout: onPointerOutExternal,
		onmouseover: onMouseOverExternal,
		onmouseout: onMouseOutExternal,
		onfocusin: onFocusInExternal,
		onfocusout: onFocusOutExternal,
		...restProps
	}: TriggerButtonProps = $props();

	let hovered = $state(false);
	let pressed = $state(false);
	let focused = $state(false);
	let focusVisible = $state(false);
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopWatchingModality: (() => void) | null = null;

	function pressKey(event: KeyboardEvent): 'Enter' | 'Space' | null {
		if (event.key === 'Enter') return 'Enter';
		if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
		return null;
	}

	function clearInteraction() {
		hovered = false;
		pressed = false;
		pressedKey = null;
	}

	/** True when the pointer moved between this button and an element outside of it. */
	function crossesBoundary(event: MouseEvent): boolean {
		const related = event.relatedTarget as Node | null;
		return !related || !element?.contains(related);
	}

	function stopWatching() {
		stopWatchingModality?.();
		stopWatchingModality = null;
	}

	function handleFocusIn(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
		focused = true;
		focusVisible = shouldShowFocusVisible(element);
		// A pointer press, then a key press, flips the modality with no focus event to re-read it.
		stopWatching();
		stopWatchingModality = subscribeInputModality(() => {
			if (!element?.isConnected) return stopWatching();
			focusVisible = shouldShowFocusVisible(element);
		});
		onFocusInExternal?.(event);
	}

	function handleFocusOut(event: FocusEvent & { currentTarget: HTMLButtonElement }) {
		stopWatching();
		focused = false;
		focusVisible = false;
		clearInteraction();
		onFocusOutExternal?.(event);
	}

	function handlePointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
		trackInteractionModality(event, element);
		focusVisible = false;
		if (disabled) {
			event.preventDefault();
			clearInteraction();
			return;
		}
		if (event.button === 0) {
			pressed = true;
			pressedKey = null;
		}
		onPointerDownExternal?.(event);
	}

	function handleMouseDown(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		trackInteractionModality(event, element);
		focusVisible = false;
		if (disabled) {
			event.preventDefault();
			clearInteraction();
			return;
		}
		if (event.button === 0) {
			pressed = true;
			pressedKey = null;
		}
		onMouseDownExternal?.(event);
	}

	type ButtonEvent<T extends Event> = T & { currentTarget: HTMLButtonElement };

	function handlePointerUp(event: ButtonEvent<PointerEvent>) {
		if (event.button === 0) {
			pressed = false;
			pressedKey = null;
		}
		onPointerUpExternal?.(event);
	}

	function handleMouseOver(event: ButtonEvent<MouseEvent>) {
		if (crossesBoundary(event)) hovered = !disabled;
		onMouseOverExternal?.(event);
	}

	function handleMouseOut(event: ButtonEvent<MouseEvent>) {
		if (crossesBoundary(event)) hovered = false;
		onMouseOutExternal?.(event);
	}

	function handlePointerOver(event: ButtonEvent<PointerEvent>) {
		// A press that left the button comes back pressed while the primary button is still down.
		if (!disabled && crossesBoundary(event) && (event.buttons & 1) === 1 && pressedKey === null) {
			pressed = true;
		}
		onPointerOverExternal?.(event);
	}

	function handlePointerOut(event: ButtonEvent<PointerEvent>) {
		// A `pointercancel` is followed by a `pointerout`, which ends the press here.
		if (crossesBoundary(event) && pressedKey === null) pressed = false;
		onPointerOutExternal?.(event);
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
		const key = pressKey(event);
		if (key) {
			trackInteractionModality(event, element);
			focusVisible = focused ? true : shouldShowFocusVisible(element);
			if (disabled) {
				event.preventDefault();
				clearInteraction();
				return;
			}
			if (!(event.repeat && pressed && pressedKey === key)) {
				pressed = true;
				pressedKey = key;
			}
		}
		onKeyDownExternal?.(event);
	}

	function handleKeyUp(event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
		const key = pressKey(event);
		if (key) {
			trackInteractionModality(event, element);
			focusVisible = focused ? true : shouldShowFocusVisible(element);
			if (disabled) {
				event.preventDefault();
				clearInteraction();
				return;
			}
			if (pressedKey === key) {
				pressed = false;
				pressedKey = null;
			}
		}
		onKeyUpExternal?.(event);
	}

	function handleClick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		if (event.detail > 0) trackInteractionModality(event, element);
		onClickExternal?.(event);
	}
</script>

<button
	{...restProps}
	bind:this={element}
	type="button"
	{disabled}
	data-button-root="true"
	data-disabled={disabled || undefined}
	data-hovered={(hovered && !disabled) || undefined}
	data-pressed={(pressed && !disabled) || undefined}
	data-focused={focused || undefined}
	data-focus-visible={(focusVisible && !disabled) || undefined}
	onclick={handleClick}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onkeydown={handleKeyDown}
	onkeyup={handleKeyUp}
	onpointerdown={handlePointerDown}
	onpointerup={handlePointerUp}
	onpointerover={handlePointerOver}
	onpointerout={handlePointerOut}
	onmousedown={handleMouseDown}
	onmouseover={handleMouseOver}
	onmouseout={handleMouseOut}
>
	{@render children?.()}
</button>
