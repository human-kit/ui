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

	function crossesBoundary(event: PointerEvent): boolean {
		const related = event.relatedTarget as Node | null;
		return !related || !(event.currentTarget as Node).contains(related);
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

	function buttonLabel(
		element: HTMLElement,
		ariaLabel: string | undefined | null,
		ariaLabelledby: string | undefined | null
	): string {
		const directLabel = ariaLabel?.trim();
		if (directLabel) return directLabel;
		return (ariaLabelledby ? referencedText(element, ariaLabelledby) : '') || textOf(element);
	}

	/**
	 * The render state, with its getters on the prototype: one object and one function per button,
	 * where a fresh object on every change cost a derived and an allocation per update.
	 */
	class ButtonRenderView implements ButtonRenderState {
		#read: (key: keyof ButtonRenderState) => boolean;

		constructor(read: (key: keyof ButtonRenderState) => boolean) {
			this.#read = read;
		}

		get hovered() {
			return this.#read('hovered');
		}
		get pressed() {
			return this.#read('pressed');
		}
		get focused() {
			return this.#read('focused');
		}
		get focusVisible() {
			return this.#read('focusVisible');
		}
		get disabled() {
			return this.#read('disabled');
		}
		get pending() {
			return this.#read('pending');
		}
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

	// The template reads plain expressions, not function calls: Svelte puts an attribute
	// expression that calls a function in a derived of its own, and a button paid seven of them.
	let flags = $state(0);
	// Not reactive: nothing renders the key, only the handlers compare it.
	let pressedKey: 'Enter' | 'Space' | null = null;
	let stopFocusVisible: (() => void) | null = null;
	let lastPending = untrack(() => !!pendingProp);
	let pendingMessage = '';

	// Announces the change to pending through the shared live region of the document. Called from
	// the attribute expression of `aria-busy`, which runs whenever `pending` changes: an effect of
	// its own on every button cost memory for a state that most buttons never take.
	function trackPending(pending: boolean): 'true' | undefined {
		if (pending !== lastPending) {
			lastPending = pending;
			if (pending) {
				// After the render: the content of the button (a "Saving" label, say) changes in
				// the same update, and the announcement must name the button as it now reads.
				queueMicrotask(() => {
					if (!lastPending || !element?.isConnected) return;
					const label = buttonLabel(element, ariaLabel, ariaLabelledby) || 'Button';
					pendingMessage = `${label}, pending`;
					announcePolite(pendingMessage, element.ownerDocument);
				});
			} else if (pendingMessage) {
				clearAnnouncement(pendingMessage, element?.ownerDocument);
				pendingMessage = '';
			}
		}
		return pending ? 'true' : undefined;
	}

	// One handler for every event of the button. Svelte delegates all of them to a listener at
	// the root of the app; the `enter`/`leave` and `focus`/`blur` pairs it cannot delegate are
	// read from `over`/`out` and `focusin`/`focusout`. It computes the next flags and writes the
	// signal once.
	function handleEvent(event: Event) {
		const button = event.currentTarget as HTMLButtonElement;
		const blocked = !!pendingProp || !!disabledProp;
		let next = flags;
		switch (event.type) {
			case 'click': {
				const click = event as MouseEvent & { currentTarget: HTMLButtonElement };
				if (click.detail > 0) trackInteractionModality(event, button);
				// `disabled` matters here only in the focusable case: a natively disabled button
				// never dispatches a click at all. Preventing default also stops the consumer's
				// handler.
				if (blocked) {
					event.preventDefault();
					next &= ~(HOVERED | PRESSED);
					pressedKey = null;
				} else if (!event.defaultPrevented) {
					onClickExternal?.(click);
				}
				break;
			}
			case 'keydown':
			case 'keyup': {
				const keyboard = event as KeyboardEvent & { currentTarget: HTMLButtonElement };
				const key = keyOf(keyboard);
				if (key) {
					trackInteractionModality(event, button);
					next =
						next & FOCUSED || shouldShowFocusVisible(button)
							? next | FOCUS_VISIBLE
							: next & ~FOCUS_VISIBLE;
					if (blocked) {
						event.preventDefault();
						next &= ~(HOVERED | PRESSED);
						pressedKey = null;
						break;
					}
					if (event.type === 'keydown') {
						if (!(keyboard.repeat && next & PRESSED && pressedKey === key)) {
							next |= PRESSED;
							pressedKey = key;
						}
					} else if (pressedKey === key) {
						next &= ~PRESSED;
						pressedKey = null;
					}
				}
				if (event.defaultPrevented) break;
				if (event.type === 'keydown') onKeyDownExternal?.(keyboard);
				else onKeyUpExternal?.(keyboard);
				break;
			}
			case 'pointerdown':
			case 'mousedown': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				trackInteractionModality(event, button);
				next &= ~FOCUS_VISIBLE;
				if (blocked) {
					event.preventDefault();
					next &= ~(HOVERED | PRESSED);
					pressedKey = null;
					break;
				}
				if (pointer.button === 0) {
					next |= PRESSED;
					pressedKey = null;
					if (event.type === 'pointerdown') {
						// A cancelled pointer (a scroll that takes over a touch) ends the press.
						// Listened for the press only, rather than on every button for the life of
						// the page.
						button.addEventListener('pointercancel', handleEvent, { once: true });
					}
				}
				if (event.defaultPrevented) break;
				if (event.type === 'pointerdown') onPointerDownExternal?.(pointer);
				else onMouseDownExternal?.(pointer);
				break;
			}
			case 'pointerup':
			case 'mouseup': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (pointer.button === 0 && pressedKey === null) next &= ~PRESSED;
				if (event.type === 'pointerup') onPointerUpExternal?.(pointer);
				else onMouseUpExternal?.(pointer);
				break;
			}
			case 'pointercancel':
				next &= ~PRESSED;
				pressedKey = null;
				break;
			case 'pointerover': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (crossesBoundary(pointer)) {
					// The pointer enters the button.
					if (blocked) {
						next &= ~HOVERED;
					} else {
						next |= HOVERED;
						if ((pointer.buttons & 1) === 1 && pressedKey === null) next |= PRESSED;
					}
				}
				onPointerOverExternal?.(pointer);
				break;
			}
			case 'pointerout': {
				const pointer = event as PointerEvent & { currentTarget: HTMLButtonElement };
				if (crossesBoundary(pointer)) {
					// The pointer leaves the button.
					next &= ~HOVERED;
					if (pressedKey === null) next &= ~PRESSED;
				}
				onPointerOutExternal?.(pointer);
				break;
			}
			case 'focusin': {
				const focus = event as FocusEvent & { currentTarget: HTMLButtonElement };
				if (event.target === button) {
					next = shouldShowFocusVisible(button)
						? next | FOCUSED | FOCUS_VISIBLE
						: (next | FOCUSED) & ~FOCUS_VISIBLE;
					// The focus ring must appear when a pointer press is followed by a key press,
					// and the modality alone changes there — no focus event fires to re-read it.
					// The callback exists only while the button has the focus.
					stopFocusVisible?.();
					stopFocusVisible = followFocusVisible(button, (visible) => {
						flags = visible ? flags | FOCUS_VISIBLE : flags & ~FOCUS_VISIBLE;
					});
				}
				onFocusInExternal?.(focus);
				break;
			}
			case 'focusout': {
				const focus = event as FocusEvent & { currentTarget: HTMLButtonElement };
				if (event.target === button) {
					stopFocusVisible?.();
					stopFocusVisible = null;
					next &= ~(FOCUSED | FOCUS_VISIBLE | HOVERED | PRESSED);
					pressedKey = null;
				}
				onFocusOutExternal?.(focus);
				break;
			}
		}
		if (next !== flags) flags = next;
	}

	// The argument of the `children` snippet.
	const renderState = new ButtonRenderView((key) => {
		switch (key) {
			case 'hovered':
				return (flags & HOVERED) !== 0 && !pendingProp && !disabledProp;
			case 'pressed':
				return pendingProp
					? false
					: pressedOverride !== undefined
						? !!pressedOverride
						: ((flags & PRESSED) !== 0 && !disabledProp) ||
							(restProps['data-pressed-when-expanded'] === 'true' &&
								(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'));
			case 'focused':
				return (flags & FOCUSED) !== 0;
			case 'focusVisible':
				return (flags & FOCUS_VISIBLE) !== 0 && !disabledProp;
			case 'disabled':
				return !!disabledProp;
			case 'pending':
				return !!pendingProp;
		}
	});

	// An action rather than `bind:this`: one effect instead of two on every button.
	function setup(node: HTMLButtonElement) {
		element = node;
		return {
			destroy() {
				element = null;
			}
		};
	}
</script>

<button
	{...restProps}
	use:setup
	id={id ?? generatedId}
	type={type === 'submit' && pendingProp ? 'button' : (type ?? 'button')}
	disabled={!!disabledProp && !focusableWhenDisabledProp}
	aria-label={ariaLabel}
	aria-labelledby={ariaLabelledby}
	aria-disabled={pendingProp || (disabledProp && focusableWhenDisabledProp) ? 'true' : undefined}
	aria-busy={trackPending(!!pendingProp)}
	data-button-root="true"
	data-disabled={disabledProp || undefined}
	data-pending={pendingProp || undefined}
	data-hovered={((flags & HOVERED) !== 0 && !pendingProp && !disabledProp) || undefined}
	data-pressed={(pendingProp
		? false
		: pressedOverride !== undefined
			? !!pressedOverride
			: ((flags & PRESSED) !== 0 && !disabledProp) ||
				(restProps['data-pressed-when-expanded'] === 'true' &&
					(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'))) ||
		undefined}
	data-focused={(flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((flags & FOCUS_VISIBLE) !== 0 && !disabledProp) || undefined}
	class={className || undefined}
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
	{@render (children as Snippet<[ButtonRenderState]> | undefined)?.(renderState)}
</button>
