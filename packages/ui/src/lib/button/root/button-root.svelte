<script lang="ts" module>
	import { announcePolite, clearAnnouncement } from '../../primitives/live-announcer.js';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import {
		serverRest,
		stopRest,
		syncRest,
		type RestOwner
	} from '../../primitives/rest-props.svelte.js';

	export type ButtonRenderState = {
		hovered: boolean;
		pressed: boolean;
		focused: boolean;
		focusVisible: boolean;
		disabled: boolean;
		pending: boolean;
	};

	// The props that the button renders or handles itself; the others go to the element as they
	// are (see `syncRest`).
	const OWN_PROPS = new Set<string | symbol>([
		'children',
		'pending',
		'disabled',
		'focusableWhenDisabled',
		'pressed',
		'id',
		'type',
		'aria-disabled',
		'aria-busy',
		'data-button-root',
		'data-disabled',
		'data-pending',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible',
		'onclick',
		'onkeydown',
		'onkeyup',
		'onpointerdown',
		'onpointerup',
		'onpointerover',
		'onpointerout',
		'onmousedown',
		'onmouseup',
		'onfocusin',
		'onfocusout'
	]);

	// The state attributes, one bit each in `view`, in this order. `aria-busy` follows `pending`.
	const STATE_ATTRIBUTES = [
		'data-disabled',
		'data-pending',
		'aria-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible'
	];
	const VIEW_PENDING = 2;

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

	type ButtonProps = Record<string | symbol, unknown> & {
		children?: unknown;
		id?: string | null;
		type?: string | null;
		pending?: boolean | null;
		disabled?: boolean | null;
		focusableWhenDisabled?: boolean | null;
		pressed?: boolean;
		'aria-label'?: string | null;
		'aria-labelledby'?: string | null;
		'aria-expanded'?: unknown;
		'data-pressed-when-expanded'?: unknown;
	};

	// The state of a button, on its element: the one handler of every button finds it there.
	const STATE = Symbol('button state');

	/**
	 * The handler of every event of every button, shared rather than a function per button. The
	 * flags update first; the handler of the consumer then runs, but for an activation that the
	 * button prevented.
	 */
	function handleButtonEvent(this: Element, event: Event) {
		const button = (this as Element & { [STATE]?: ButtonState })[STATE];
		if (!button) return;
		const props = button.props;
		button.update(event, !!props.pending || !!props.disabled, handleButtonEvent);
		forwardButtonEvent(props, event);
	}

	/**
	 * Everything a button holds, in one object whose methods and getters live on the prototype:
	 * the interaction flags, the attributes it applied, and the render state that the `children`
	 * snippet gets (this object itself).
	 */
	class ButtonState extends ButtonInteraction implements ButtonRenderState, ContentHost, RestOwner {
		rest: RestOwner['rest'] = null;
		element: HTMLButtonElement | null = null;
		readonly props: ButtonProps;
		readonly generatedId: string;
		readonly #bind: (element: HTMLButtonElement | null) => void;
		// What the element shows, to touch only what changed. -1: nothing applied yet.
		#view = -1;
		#id: string | undefined;
		// The template renders `type="button"`.
		#type = 'button';
		#pendingMessage = '';

		constructor(
			props: ButtonProps,
			generatedId: string,
			bind: (element: HTMLButtonElement | null) => void
		) {
			super();
			this.props = props;
			this.generatedId = generatedId;
			this.#bind = bind;
		}

		get content() {
			return this.props.children as ContentHost['content'];
		}

		connect(element: Element | null) {
			if (element) (element as Element & { [STATE]?: ButtonState })[STATE] = this;
			this.element = element as HTMLButtonElement | null;
			this.#bind(this.element);
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
		}

		get hovered() {
			const props = this.props;
			return (this.flags & HOVERED) !== 0 && !props.pending && !props.disabled;
		}
		get pressed() {
			const props = this.props;
			if (props.pending) return false;
			if (props.pressed !== undefined) return !!props.pressed;
			return (
				((this.flags & PRESSED) !== 0 && !props.disabled) ||
				(props['data-pressed-when-expanded'] === 'true' &&
					(props['aria-expanded'] === true || props['aria-expanded'] === 'true'))
			);
		}
		get focused() {
			return (this.flags & FOCUSED) !== 0;
		}
		get focusVisible() {
			return (this.flags & FOCUS_VISIBLE) !== 0 && !this.props.disabled;
		}
		get disabled() {
			return !!this.props.disabled;
		}
		get pending() {
			return !!this.props.pending;
		}

		typeFor(pending: boolean) {
			const type = this.props.type;
			return type === 'submit' && pending ? 'button' : (type ?? 'button');
		}

		/**
		 * Applies the attributes of the button, and returns its `disabled` property. Read from the
		 * template, which sets that property: the template effect then tracks every prop and flag
		 * that the attributes read, with one property in the template instead of a dozen
		 * attributes, each with a cached value on the element.
		 */
		get sync(): boolean {
			const props = this.props;
			const pending = !!props.pending;
			const disabled = !!props.disabled;
			const focusable = !!props.focusableWhenDisabled;
			const view =
				(disabled ? 1 : 0) |
				(pending ? VIEW_PENDING : 0) |
				(pending || (disabled && focusable) ? 4 : 0) |
				(this.hovered ? 8 : 0) |
				(this.pressed ? 16 : 0) |
				(this.focused ? 32 : 0) |
				(this.focusVisible ? 64 : 0);
			const id = props.id ?? this.generatedId;
			const type = this.typeFor(pending);
			const element = this.element;
			if (element) {
				if (id !== this.#id) element.setAttribute('id', (this.#id = id));
				if (type !== this.#type) element.setAttribute('type', (this.#type = type));
				const first = this.#view === -1;
				const changed = first ? view : view ^ this.#view;
				if (changed) {
					for (let bit = 0; bit < STATE_ATTRIBUTES.length; bit++) {
						if (!(changed & (1 << bit))) continue;
						if (view & (1 << bit)) element.setAttribute(STATE_ATTRIBUTES[bit], 'true');
						else element.removeAttribute(STATE_ATTRIBUTES[bit]);
					}
					if (changed & VIEW_PENDING) {
						if (pending) element.setAttribute('aria-busy', 'true');
						else element.removeAttribute('aria-busy');
						if (!first) this.#announce(pending);
					}
				}
				this.#view = view;
				syncRest(this, element, props, OWN_PROPS);
			}
			return disabled && !focusable;
		}

		// Announces the change to pending through the shared live region of the document: a region
		// per button was an element per button, and broke the required children of a tablist.
		#announce(pending: boolean) {
			if (pending) {
				// After the render: the content of the button (a "Saving" label, say) changes in the
				// same update, and the announcement must name the button as it now reads.
				queueMicrotask(() => {
					const element = this.element;
					if (!(this.#view & VIEW_PENDING) || !element?.isConnected) return;
					const props = this.props;
					const label =
						buttonLabel(element, props['aria-label'], props['aria-labelledby']) || 'Button';
					this.#pendingMessage = `${label}, pending`;
					announcePolite(this.#pendingMessage, element.ownerDocument);
				});
			} else if (this.#pendingMessage) {
				clearAnnouncement(this.#pendingMessage, this.element?.ownerDocument);
				this.#pendingMessage = '';
			}
		}
	}

	/**
	 * The attributes that the server renders: the same that `sync` applies on the client. A
	 * function rather than a getter, so that a client build drops it with the server snippet.
	 */
	function serverAttributes(button: ButtonState): Record<string, unknown> {
		const props = button.props;
		const pending = button.pending;
		const disabled = button.disabled;
		const focusable = !!props.focusableWhenDisabled;
		return {
			...serverRest(props, OWN_PROPS),
			id: props.id ?? button.generatedId,
			type: button.typeFor(pending),
			disabled: disabled && !focusable,
			'aria-disabled': pending || (disabled && focusable) ? 'true' : undefined,
			'aria-busy': pending ? 'true' : undefined,
			'data-button-root': 'true',
			'data-disabled': disabled || undefined,
			'data-pending': pending || undefined,
			'data-pressed': button.pressed || undefined
		};
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { BROWSER } from 'esm-env';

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

	// Only `element` is named: the button reads every other prop from `props`, as they are.
	let { element = $bindable<HTMLButtonElement | null>(null), ...props }: ButtonRootProps = $props();

	// `props` is the rest object of the props, the same object for the life of the button.
	// svelte-ignore state_referenced_locally
	const button = new ButtonState(props as ButtonProps, generatedId, (node) => (element = node));

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `BROWSER` is a constant of the build, read here rather than
	// through another module so that a bundler can drop the server copy. Both snippets take the
	// state as their argument, so Svelte makes them once for every button, not once per button.
	const render = BROWSER ? clientButton : serverButton;
</script>

{#snippet clientButton(button: ButtonState)}
	<button
		type="button"
		data-button-root="true"
		disabled={button.sync}
		onclick={handleButtonEvent}
		onkeydown={handleButtonEvent}
		onkeyup={handleButtonEvent}
		onpointerdown={handleButtonEvent}
		onpointerup={handleButtonEvent}
		onpointerover={handleButtonEvent}
		onpointerout={handleButtonEvent}
		onmousedown={handleButtonEvent}
		onmouseup={handleButtonEvent}
		onfocusin={handleButtonEvent}
		onfocusout={handleButtonEvent}>{@render hostContent(button)}</button
	>
{/snippet}

{#snippet serverButton(button: ButtonState)}
	<button {...serverAttributes(button)}
		>{@render (button.content as Snippet<[ButtonRenderState]> | undefined)?.(button)}</button
	>
{/snippet}

{@render render(button)}
