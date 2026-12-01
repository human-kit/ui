<script lang="ts" module>
	import { announcePolite, clearAnnouncement } from '../../primitives/live-announcer.js';

	export type ButtonRenderState = {
		hovered: boolean;
		pressed: boolean;
		focused: boolean;
		focusVisible: boolean;
		disabled: boolean;
		pending: boolean;
	};

	// Interaction flags in one signal. Buttons are the most mounted part of the library (every
	// tab, trigger and stepper is one), and a signal per flag per button is memory and mount
	// time that buys nothing until the user interacts.
	const HOVERED = 1;
	const PRESSED = 2;
	const FOCUSED = 4;
	const FOCUS_VISIBLE = 8;

	function keyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
		if (event.key === 'Enter') return 'Enter';
		if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
		return null;
	}

	function referencedText(element: HTMLElement, ids: string): string {
		return ids
			.split(/\s+/)
			.map((token) => element.ownerDocument.getElementById(token)?.textContent?.trim() ?? '')
			.filter(Boolean)
			.join(' ')
			.trim();
	}

	function textOf(element: HTMLElement): string {
		return Array.from(element.childNodes)
			.map((node) => node.textContent?.trim() ?? '')
			.filter(Boolean)
			.join(' ')
			.trim();
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { cn } from '../../utils/cn.js';

	type ButtonRootProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-disabled'
	> & {
		/**
		 * The content. As a snippet with one argument, it receives the live render state: hovered,
		 * pressed, focused, and pending.
		 */
		children?: Snippet<[ButtonRenderState]> | Snippet;
		class?: string;
		/**
		 * Keeps the button focusable, but stops the activation. It announces the pending state politely.
		 * @default false
		 */
		pending?: boolean | null;
		/**
		 * Disables the button natively.
		 * @default false
		 */
		disabled?: boolean | null;
		/**
		 * Keeps a disabled button in the tab order. The button gets `aria-disabled` and not the native
		 * attribute. The component still stops the activation.
		 *
		 * Use it for a control that is unavailable more often than available. The move buttons of a
		 * transfer list are one example, and a toolbar that obeys a selection is another. If you disable
		 * those natively, a keyboard user does not find them, and the tab order changes while the user
		 * works. `pending` says "busy". This says "not applicable".
		 * @default false
		 */
		focusableWhenDisabled?: boolean | null;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
		/** Replaces the pressed state that the component holds. */
		pressed?: boolean;
	};

	const generatedId = $props.id();

	// No defaults in the destructuring (but the bindable `element`): a default makes Svelte wrap
	// the prop in a signal of its own, and a plain prop is read straight from the props object.
	let {
		id,
		type,
		children,
		class: className,
		pending: pendingProp,
		disabled: disabledProp,
		focusableWhenDisabled: focusableWhenDisabledProp,
		element = $bindable<HTMLButtonElement | null>(null),
		pressed: pressedOverride,
		onclick: onClickExternal,
		onkeydown: onKeyDownExternal,
		onkeyup: onKeyUpExternal,
		onpointerdown: onPointerDownExternal,
		onpointerup: onPointerUpExternal,
		onpointerover: onPointerOverExternal,
		onpointerout: onPointerOutExternal,
		onmousedown: onMouseDownExternal,
		onmouseup: onMouseUpExternal,
		onfocusin: onFocusInExternal,
		onfocusout: onFocusOutExternal,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		// The handlers that need nothing from the button (`onfocus`, `onblur`, `onpointerenter`,
		// `onmouseenter`, `onpointercancel`, ...) reach the element through `restProps`, so a listener
		// exists only when the consumer gives one.
		...restProps
	}: ButtonRootProps = $props();

	let flags = $state(0);
	// Not reactive: nothing renders the key, only the handlers compare it.
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopFocusVisible: (() => void) | null = null;
	let lastPending = untrack(() => Boolean(pendingProp));
	let pendingMessage = '';

	function setFlag(flag: number, on: boolean) {
		const next = on ? flags | flag : flags & ~flag;
		if (next !== flags) flags = next;
	}

	function clearInteractionState() {
		setFlag(HOVERED | PRESSED, false);
		pressedKey = null;
	}

	// Only a button that opts in with `data-pressed-when-expanded` shows `aria-expanded` as
	// pressed. Both come in through the props, so reading them is reactive; the observer that
	// watched the attribute before cost an effect on every button.
	function expandedPressed(): boolean {
		const rest = restProps as Record<string, unknown>;
		return (
			rest['data-pressed-when-expanded'] === 'true' && String(rest['aria-expanded']) === 'true'
		);
	}

	// `pressed` replaces the tracked state entirely; pending forces it off.
	function renderedPressed(): boolean {
		if (pendingProp) return false;
		if (pressedOverride !== undefined) return Boolean(pressedOverride);
		return ((flags & PRESSED) !== 0 && !disabledProp) || expandedPressed();
	}

	function renderState(): ButtonRenderState {
		return {
			hovered: (flags & HOVERED) !== 0 && !pendingProp && !disabledProp,
			pressed: renderedPressed(),
			focused: (flags & FOCUSED) !== 0,
			focusVisible: (flags & FOCUS_VISIBLE) !== 0 && !disabledProp,
			disabled: Boolean(disabledProp),
			pending: Boolean(pendingProp)
		};
	}

	function resolveButtonLabel(): string {
		const directLabel = ariaLabel?.trim();
		if (directLabel) return directLabel;
		if (!element) return '';
		return (ariaLabelledby ? referencedText(element, ariaLabelledby) : '') || textOf(element);
	}

	// Announces the change to pending through the shared live region of the document. Called from
	// the attribute expression of `aria-busy`, which runs whenever `pending` changes: an effect of
	// its own on every button cost memory for a state that most buttons never take.
	function trackPending(pending: boolean): 'true' | undefined {
		if (pending !== lastPending) {
			lastPending = pending;
			if (pending) {
				// After the render: the content of the button (a "Saving" label, say) changes in
				// the same update, and the announcement must name the button as it now reads.
				queueMicrotask(announcePending);
			} else if (pendingMessage) {
				clearAnnouncement(pendingMessage, element?.ownerDocument);
				pendingMessage = '';
			}
		}
		return pending ? 'true' : undefined;
	}

	function announcePending() {
		if (!lastPending || !element?.isConnected) return;
		pendingMessage = `${resolveButtonLabel() || 'Button'}, pending`;
		announcePolite(pendingMessage, element.ownerDocument);
	}

	function isBlocked(): boolean {
		return Boolean(pendingProp) || Boolean(disabledProp);
	}

	function setFocusVisible(visible: boolean) {
		setFlag(FOCUS_VISIBLE, visible);
	}

	// One handler for every event of the button. Svelte delegates all of them to a listener at
	// the root of the app; the `enter`/`leave` and `focus`/`blur` pairs it cannot delegate are
	// read from `over`/`out` and `focusin`/`focusout`. A page with a thousand buttons kept seven
	// listeners and a dozen closures on each one before.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		switch (event.type) {
			case 'click': {
				const click = event as MouseEvent & { currentTarget: HTMLButtonElement };
				if (click.detail > 0) trackInteractionModality(event, button);
				// `disabled` matters here only in the focusable case: a natively disabled button
				// never dispatches a click at all. Preventing default also stops the consumer's
				// handler.
				if (isBlocked()) {
					event.preventDefault();
					clearInteractionState();
					return;
				}
				if (!event.defaultPrevented) onClickExternal?.(click);
				return;
			}
			case 'keydown':
			case 'keyup': {
				const keyboard = event as KeyboardEvent & { currentTarget: HTMLButtonElement };
				const key = keyOf(keyboard);
				if (key) {
					trackInteractionModality(event, button);
					setFlag(FOCUS_VISIBLE, flags & FOCUSED ? true : shouldShowFocusVisible(button));
					if (isBlocked()) {
						event.preventDefault();
						clearInteractionState();
						return;
					}
					if (event.type === 'keydown') {
						if (!(keyboard.repeat && flags & PRESSED && pressedKey === key)) {
							setFlag(PRESSED, true);
							pressedKey = key;
						}
					} else if (pressedKey === key) {
						setFlag(PRESSED, false);
						pressedKey = null;
					}
				}
				if (event.defaultPrevented) return;
				if (event.type === 'keydown') onKeyDownExternal?.(keyboard);
				else onKeyUpExternal?.(keyboard);
				return;
			}
			case 'pointerdown':
			case 'mousedown': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				trackInteractionModality(event, button);
				setFlag(FOCUS_VISIBLE, false);
				if (isBlocked()) {
					event.preventDefault();
					clearInteractionState();
					return;
				}
				if (pointer.button === 0) {
					setFlag(PRESSED, true);
					pressedKey = null;
					if (event.type === 'pointerdown') {
						// A cancelled pointer (a scroll that takes over a touch) ends the press.
						// Listened for the press only, rather than on every button for the life of
						// the page.
						button.addEventListener('pointercancel', handleEvent, { once: true });
					}
				}
				if (event.defaultPrevented) return;
				if (event.type === 'pointerdown') onPointerDownExternal?.(pointer);
				else onMouseDownExternal?.(pointer);
				return;
			}
			case 'pointerup':
			case 'mouseup': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (pointer.button === 0 && pressedKey === null) setFlag(PRESSED, false);
				if (event.type === 'pointerup') onPointerUpExternal?.(pointer);
				else onMouseUpExternal?.(pointer);
				return;
			}
			case 'pointercancel':
				setFlag(PRESSED, false);
				pressedKey = null;
				return;
			case 'pointerover': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				const related = pointer.relatedTarget as Node | null;
				if (!related || !button.contains(related)) {
					// The pointer enters the button.
					if (isBlocked()) {
						setFlag(HOVERED, false);
					} else {
						setFlag(HOVERED, true);
						if ((pointer.buttons & 1) === 1 && pressedKey === null) setFlag(PRESSED, true);
					}
				}
				onPointerOverExternal?.(pointer);
				return;
			}
			case 'pointerout': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				const related = pointer.relatedTarget as Node | null;
				if (!related || !button.contains(related)) {
					// The pointer leaves the button.
					setFlag(HOVERED, false);
					if (pressedKey === null) setFlag(PRESSED, false);
				}
				onPointerOutExternal?.(pointer);
				return;
			}
			case 'focusin': {
				const focus = event as FocusEvent & { currentTarget: HTMLButtonElement };
				if (event.target === button) {
					setFlag(FOCUSED, true);
					setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(button));
					// The focus ring must appear when a pointer press is followed by a key press,
					// and the modality alone changes there — no focus event fires to re-read it.
					stopFocusVisible?.();
					stopFocusVisible = followFocusVisible(button, setFocusVisible);
				}
				onFocusInExternal?.(focus);
				return;
			}
			case 'focusout': {
				const focus = event as FocusEvent & { currentTarget: HTMLButtonElement };
				if (event.target === button) {
					stopFocusVisible?.();
					stopFocusVisible = null;
					setFlag(FOCUSED | FOCUS_VISIBLE, false);
					clearInteractionState();
				}
				onFocusOutExternal?.(focus);
				return;
			}
		}
	}

	// An action rather than `bind:this`: one effect instead of two on every button.
	function setup(node: HTMLButtonElement) {
		element = node;
		return { destroy: releaseElement };
	}

	function releaseElement() {
		element = null;
	}
</script>

<button
	{...restProps}
	use:setup
	id={id ?? generatedId}
	type={type === 'submit' && pendingProp ? 'button' : (type ?? 'button')}
	disabled={Boolean(disabledProp) && !focusableWhenDisabledProp}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	aria-disabled={pendingProp || (disabledProp && focusableWhenDisabledProp) ? 'true' : undefined}
	aria-busy={trackPending(Boolean(pendingProp))}
	data-button-root="true"
	data-disabled={disabledProp || undefined}
	data-pending={pendingProp || undefined}
	data-hovered={((flags & HOVERED) !== 0 && !isBlocked()) || undefined}
	data-pressed={renderedPressed() || undefined}
	data-focused={(flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((flags & FOCUS_VISIBLE) !== 0 && !disabledProp) || undefined}
	class={cn(className)}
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
	{#if children}
		{@render (children as Snippet<[ButtonRenderState]>)(renderState())}
	{/if}
</button>
