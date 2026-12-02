<script lang="ts" module>
	import { announcePolite, clearAnnouncement } from '../../primitives/live-announcer.js';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED
	} from '../../primitives/button-interaction.svelte.js';

	export type ButtonRenderState = {
		hovered: boolean;
		pressed: boolean;
		focused: boolean;
		focusVisible: boolean;
		disabled: boolean;
		pending: boolean;
	};

	// The attributes of the trigger copy of the button (read the `render` choice below).
	const TRIGGER_ATTRIBUTES = new Set<string | symbol>([
		'aria-describedby',
		'aria-haspopup',
		'aria-expanded',
		'aria-controls',
		'data-state',
		'data-dialog-trigger',
		'data-popover-trigger',
		'data-drawer-trigger',
		'data-tooltip-trigger',
		'data-pressed-when-expanded'
	]);
	const NO_NAMES = new Set<string | symbol>();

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
		#read: (key: keyof ButtonRenderState | 'busy') => boolean | 'true' | undefined;

		constructor(read: (key: keyof ButtonRenderState | 'busy') => boolean | 'true' | undefined) {
			this.#read = read;
		}

		// Not part of the render state: the value of `aria-busy`, read as a member in the template:
		// a function call there would cost a derived per button.
		get busy() {
			return this.#read('busy') as 'true' | undefined;
		}

		get hovered() {
			return this.#read('hovered') as boolean;
		}
		get pressed() {
			return this.#read('pressed') as boolean;
		}
		get focused() {
			return this.#read('focused') as boolean;
		}
		get focusVisible() {
			return this.#read('focusVisible') as boolean;
		}
		get disabled() {
			return this.#read('disabled') as boolean;
		}
		get pending() {
			return this.#read('pending') as boolean;
		}
	}
</script>

<script lang="ts">
	import { childrenAtMount } from '../../primitives/children-at-mount.svelte.js';
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { LateProps } from '../../primitives/late-props.js';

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
	const interaction = new ButtonInteraction();
	let lastPending = untrack(() => !!pendingProp);
	let pendingMessage = '';

	// Announces the change to pending through the shared live region of the document. Called from
	// the template, through the `busy` getter that `aria-busy` reads, which runs whenever `pending`
	// changes: an effect of its own on every button cost memory for a state that most buttons never
	// take.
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

	// One handler for every event of the button. The interaction updates the flags first; the
	// handler of the consumer then runs, but for an activation that the button prevented.
	function handleEvent(event: Event) {
		interaction.update(event, !!pendingProp || !!disabledProp, handleEvent);
		switch (event.type) {
			case 'click':
				if (!event.defaultPrevented) {
					onClickExternal?.(event as MouseEvent & { currentTarget: HTMLButtonElement });
				}
				return;
			case 'keydown':
				if (!event.defaultPrevented) {
					onKeyDownExternal?.(event as KeyboardEvent & { currentTarget: HTMLButtonElement });
				}
				return;
			case 'keyup':
				if (!event.defaultPrevented) {
					onKeyUpExternal?.(event as KeyboardEvent & { currentTarget: HTMLButtonElement });
				}
				return;
			case 'pointerdown':
				if (!event.defaultPrevented) {
					onPointerDownExternal?.(event as PointerEvent & { currentTarget: HTMLButtonElement });
				}
				return;
			case 'mousedown':
				if (!event.defaultPrevented) {
					onMouseDownExternal?.(event as MouseEvent & { currentTarget: HTMLButtonElement });
				}
				return;
			case 'pointerup':
				onPointerUpExternal?.(event as PointerEvent & { currentTarget: HTMLButtonElement });
				return;
			case 'mouseup':
				onMouseUpExternal?.(event as MouseEvent & { currentTarget: HTMLButtonElement });
				return;
			case 'pointerover':
				onPointerOverExternal?.(event as PointerEvent & { currentTarget: HTMLButtonElement });
				return;
			case 'pointerout':
				onPointerOutExternal?.(event as PointerEvent & { currentTarget: HTMLButtonElement });
				return;
			case 'focusin':
				onFocusInExternal?.(event as FocusEvent & { currentTarget: HTMLButtonElement });
				return;
			case 'focusout':
				onFocusOutExternal?.(event as FocusEvent & { currentTarget: HTMLButtonElement });
				return;
		}
	}

	// Read once, at mount: see `childrenAtMount`.
	const content = childrenAtMount('Button.Root', () => children);
	// Three copies of the button. A spread makes Svelte set every attribute and handler of the
	// element through one object that it diffs on each change, which was a fifth of the mount of a
	// button: the spread copy is for a button with attributes this component does not name. The
	// other two name each attribute; the trigger copy also has the attributes that the triggers of
	// the library give their button. They are not in the plain copy because every attribute costs
	// memory on every button, also when it has no value.
	//
	// Which copy is chosen at mount, by the names of the attributes given then. An attribute whose
	// name appears later (a parent spread that gains a key) reaches the plain and the trigger
	// copies through `late`, without a block per button to switch copies. The server always
	// renders the spread.
	const render = untrack(() => {
		if (!browser) return spreadButton;
		const names = Reflect.ownKeys(restProps);
		if (names.length === 0) return plainButton;
		return names.every((name) => TRIGGER_ATTRIBUTES.has(name)) ? triggerButton : spreadButton;
	});
	const late = new LateProps(
		() => element,
		() => restProps,
		render === triggerButton ? TRIGGER_ATTRIBUTES : NO_NAMES
	);
	// The argument of the `children` snippet.
	const renderState = new ButtonRenderView((key) => {
		switch (key) {
			case 'busy':
				return trackPending(!!pendingProp);
			case 'hovered':
				return (interaction.flags & HOVERED) !== 0 && !pendingProp && !disabledProp;
			case 'pressed':
				return pendingProp
					? false
					: pressedOverride !== undefined
						? !!pressedOverride
						: ((interaction.flags & PRESSED) !== 0 && !disabledProp) ||
							(restProps['data-pressed-when-expanded'] === 'true' &&
								(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'));
			case 'focused':
				return (interaction.flags & FOCUSED) !== 0;
			case 'focusVisible':
				return (interaction.flags & FOCUS_VISIBLE) !== 0 && !disabledProp;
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

{#snippet spreadButton()}
	<button
		{...restProps}
		use:setup
		id={id ?? generatedId}
		type={type === 'submit' && pendingProp ? 'button' : (type ?? 'button')}
		disabled={!!disabledProp && !focusableWhenDisabledProp}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-disabled={pendingProp || (disabledProp && focusableWhenDisabledProp) ? 'true' : undefined}
		aria-busy={renderState.busy}
		data-button-root="true"
		data-disabled={disabledProp || undefined}
		data-pending={pendingProp || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !pendingProp && !disabledProp) ||
			undefined}
		data-pressed={(pendingProp
			? false
			: pressedOverride !== undefined
				? !!pressedOverride
				: ((interaction.flags & PRESSED) !== 0 && !disabledProp) ||
					(restProps['data-pressed-when-expanded'] === 'true' &&
						(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'))) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabledProp) || undefined}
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
		{@render (content as Snippet<[ButtonRenderState]> | undefined)?.(renderState)}
	</button>
{/snippet}

{#snippet plainButton()}
	<button
		use:setup
		data-late-props={late.track}
		id={id ?? generatedId}
		type={type === 'submit' && pendingProp ? 'button' : (type ?? 'button')}
		disabled={!!disabledProp && !focusableWhenDisabledProp}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-disabled={pendingProp || (disabledProp && focusableWhenDisabledProp) ? 'true' : undefined}
		aria-busy={renderState.busy}
		data-button-root="true"
		data-disabled={disabledProp || undefined}
		data-pending={pendingProp || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !pendingProp && !disabledProp) ||
			undefined}
		data-pressed={(pendingProp
			? false
			: pressedOverride !== undefined
				? !!pressedOverride
				: ((interaction.flags & PRESSED) !== 0 && !disabledProp) ||
					(restProps['data-pressed-when-expanded'] === 'true' &&
						(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'))) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabledProp) || undefined}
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
		{@render (content as Snippet<[ButtonRenderState]> | undefined)?.(renderState)}
	</button>
{/snippet}

{#snippet triggerButton()}
	<button
		use:setup
		data-late-props={late.track}
		id={id ?? generatedId}
		type={type === 'submit' && pendingProp ? 'button' : (type ?? 'button')}
		disabled={!!disabledProp && !focusableWhenDisabledProp}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-describedby={restProps['aria-describedby']}
		aria-haspopup={restProps['aria-haspopup']}
		aria-expanded={restProps['aria-expanded']}
		aria-controls={restProps['aria-controls']}
		data-state={restProps['data-state']}
		data-dialog-trigger={restProps['data-dialog-trigger']}
		data-popover-trigger={restProps['data-popover-trigger']}
		data-drawer-trigger={restProps['data-drawer-trigger']}
		data-tooltip-trigger={restProps['data-tooltip-trigger']}
		data-pressed-when-expanded={restProps['data-pressed-when-expanded']}
		aria-disabled={pendingProp || (disabledProp && focusableWhenDisabledProp) ? 'true' : undefined}
		aria-busy={renderState.busy}
		data-button-root="true"
		data-disabled={disabledProp || undefined}
		data-pending={pendingProp || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !pendingProp && !disabledProp) ||
			undefined}
		data-pressed={(pendingProp
			? false
			: pressedOverride !== undefined
				? !!pressedOverride
				: ((interaction.flags & PRESSED) !== 0 && !disabledProp) ||
					(restProps['data-pressed-when-expanded'] === 'true' &&
						(restProps['aria-expanded'] === true || restProps['aria-expanded'] === 'true'))) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabledProp) || undefined}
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
		{@render (content as Snippet<[ButtonRenderState]> | undefined)?.(renderState)}
	</button>
{/snippet}

{@render render()}
