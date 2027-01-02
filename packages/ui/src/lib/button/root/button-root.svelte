<script lang="ts" module>
	import { getContext, type Snippet } from 'svelte';
	import { announcePolite, clearAnnouncement } from '../../primitives/live-announcer.js';
	import { PENDING_ANNOUNCEMENT, type PendingAnnouncement } from '../../locale-provider/context.js';
	import {
		ButtonInteractionBase,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		BUTTON_EVENT_PROPS,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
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

	// The props that the button renders or handles itself; the others go to the element as they
	// are (see `syncRest`). The names of Svelte go too: the button reads the props object itself.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'children',
		'pending',
		'disabled',
		'focusableWhenDisabled',
		'pressed',
		'id',
		'type',
		'aria-busy',
		'data-button-root',
		...STATE_ATTRIBUTES,
		...BUTTON_EVENT_PROPS
	]);
	const VIEW_PENDING = 2;

	// The trimmed texts of `nodes`, joined by a space.
	function textOf(nodes: ArrayLike<Node | null>): string {
		return Array.from(nodes, (node) => node?.textContent?.trim())
			.filter(Boolean)
			.join(' ');
	}

	// The name of the button, as the announcement reads it: its label, the elements that label
	// it, or its content.
	function buttonLabel(element: HTMLElement, props: ButtonProps): string {
		const labelledby = props['aria-labelledby'];
		return (
			props['aria-label']?.trim() ||
			(labelledby
				? textOf(labelledby.split(/\s+/).map((id) => element.ownerDocument.getElementById(id)))
				: '') ||
			textOf(element.childNodes)
		);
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
		button.update(event, () => !!props.pending || !!props.disabled);
		forwardButtonEvent(props, event);
	}

	// The bits of `inputsOf`.
	const INPUT_DISABLED = 1;
	const INPUT_PENDING = 2;
	const INPUT_FOCUSABLE = 4;
	const INPUT_CONTROLLED = 8;
	const INPUT_PRESSED = 16;

	/** What the state props say, in one number. */
	function inputsOf(props: ButtonProps): number {
		const controlled = props.pressed !== undefined;
		const pressed = controlled
			? !!props.pressed
			: props['data-pressed-when-expanded'] === 'true' &&
				(props['aria-expanded'] === true || props['aria-expanded'] === 'true');
		return (
			(props.disabled ? INPUT_DISABLED : 0) |
			(props.pending ? INPUT_PENDING : 0) |
			(props.focusableWhenDisabled ? INPUT_FOCUSABLE : 0) |
			(controlled ? INPUT_CONTROLLED : 0) |
			(pressed ? INPUT_PRESSED : 0)
		);
	}

	// The bits of `viewOf`, beyond the state attributes.
	const VIEW_DISABLED = 1;
	const VIEW_HOVERED = 8;
	const VIEW_PRESSED = 16;
	const VIEW_FOCUSED = 32;
	const VIEW_FOCUS_VISIBLE = 64;

	/** Everything the element shows that follows the flags and the state props, in one number. */
	function viewOf(flags: number, inputs: number): number {
		const pending = (inputs & INPUT_PENDING) !== 0;
		const disabled = (inputs & INPUT_DISABLED) !== 0;
		const focusable = (inputs & INPUT_FOCUSABLE) !== 0;
		const pressed =
			!pending &&
			((inputs & INPUT_PRESSED) !== 0 ||
				(!(inputs & INPUT_CONTROLLED) && (flags & PRESSED) !== 0 && !disabled));
		return (
			(disabled ? VIEW_DISABLED : 0) |
			(pending ? VIEW_PENDING : 0) |
			(pending || (disabled && focusable) ? 4 : 0) |
			(flags & HOVERED && !pending && !disabled ? VIEW_HOVERED : 0) |
			(pressed ? VIEW_PRESSED : 0) |
			(flags & FOCUSED ? VIEW_FOCUSED : 0) |
			// A disabled button that keeps its place in the tab order must show where the keyboard is.
			(flags & FOCUS_VISIBLE && (!disabled || focusable) ? VIEW_FOCUS_VISIBLE : 0)
		);
	}

	/**
	 * Everything a button holds, in one object whose methods and getters live on the prototype:
	 * the interaction flags, the attributes it applied, and the render state that the `children`
	 * snippet gets (this object itself).
	 */
	class ButtonState
		extends ButtonInteractionBase
		implements ButtonRenderState, ContentHost, RestOwner
	{
		rest: RestOwner['rest'] = null;
		element: HTMLButtonElement | null = null;
		/** The props object that the component got, not a rest copy: reads skip a proxy. */
		readonly props: ButtonProps;
		readonly generatedId: string;
		// The interaction flags, as a plain number. A change applies the attributes right away (see
		// `flags`), so their effect does not track the flags, and a button whose props never change
		// keeps no effect for its attributes at all. A snippet that reads the render state tracks
		// `#version` instead, which changes only once a reaction has read the flags: writing a
		// signal makes Svelte schedule an update even when nothing reads it, and a press changes
		// the flags four or five times.
		#bits = 0;
		#version = $state(0);
		#changes = 0;
		#observed = false;
		// What the element shows, to touch only what changed. -1: nothing applied yet.
		#view = -1;
		// The state props from the last `sync`. A change of the flags must not read them: Svelte
		// warns when the button gets `focusout` while it goes away.
		#inputs = 0;
		#id: string | undefined;
		// The template renders `type="button"`, and no `disabled`.
		#type = 'button';
		#disabled = false;
		#pendingMessage = '';
		readonly #localized = getContext<PendingAnnouncement | undefined>(PENDING_ANNOUNCEMENT);

		constructor(props: ButtonProps, generatedId: string) {
			super();
			this.props = props;
			this.generatedId = generatedId;
		}

		get flags() {
			if ($effect.tracking()) {
				this.#observed = true;
				void this.#version;
			}
			return this.#bits;
		}
		set flags(next: number) {
			this.#bits = next;
			// Not `#version++`, which would read the signal.
			if (this.#observed) this.#version = ++this.#changes;
			const element = this.element;
			if (element && this.#view !== -1) this.#apply(element);
		}

		get content() {
			return this.props.children as ContentHost['content'];
		}

		connect(element: Element | null) {
			if (element) (element as Element & { [STATE]?: ButtonState })[STATE] = this;
			this.element = element as HTMLButtonElement | null;
			writeBindable(this.props, 'element', element);
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
		}

		get hovered() {
			return (viewOf(this.flags, inputsOf(this.props)) & VIEW_HOVERED) !== 0;
		}
		get pressed() {
			return (viewOf(this.flags, inputsOf(this.props)) & VIEW_PRESSED) !== 0;
		}
		get focused() {
			return (this.flags & FOCUSED) !== 0;
		}
		get focusVisible() {
			return (viewOf(this.flags, inputsOf(this.props)) & VIEW_FOCUS_VISIBLE) !== 0;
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
		 * Applies the attributes and the `disabled` property of the button. Called from one effect
		 * (see `clientContent`), which then tracks every prop that they read, instead of a dozen
		 * attributes in the template, each with a cached value on the element. It does not track
		 * the flags (see `flags`).
		 */
		sync() {
			const props = this.props;
			const element = this.element;
			if (!element) return;
			const id = props.id ?? this.generatedId;
			const type = this.typeFor(!!props.pending);
			// Before `disabled` goes on the element: that can send `focusout` at once.
			const inputs = (this.#inputs = inputsOf(props));
			const disabled = (inputs & (INPUT_DISABLED | INPUT_FOCUSABLE)) === INPUT_DISABLED;
			if (id !== this.#id) element.setAttribute('id', (this.#id = id));
			if (type !== this.#type) element.setAttribute('type', (this.#type = type));
			if (disabled !== this.#disabled) element.disabled = this.#disabled = disabled;
			this.#apply(element);
			syncRest(this, element, props, OWN_PROPS);
		}

		/** Applies the state attributes, for the current props and flags. */
		#apply(element: HTMLButtonElement) {
			const view = viewOf(this.#bits, this.#inputs);
			const first = this.#view === -1;
			const changed = first ? view : view ^ this.#view;
			this.#view = view;
			if (!changed) return;
			for (let bit = 0; bit < STATE_ATTRIBUTES.length; bit++) {
				if (!(changed & (1 << bit))) continue;
				if (view & (1 << bit)) element.setAttribute(STATE_ATTRIBUTES[bit], 'true');
				else element.removeAttribute(STATE_ATTRIBUTES[bit]);
			}
			if (changed & VIEW_PENDING) {
				const pending = (view & VIEW_PENDING) !== 0;
				if (pending) element.setAttribute('aria-busy', 'true');
				else element.removeAttribute('aria-busy');
				if (!first) this.#announce(pending);
			}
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
					const name = buttonLabel(element, this.props);
					this.#pendingMessage = this.#localized?.(name) ?? `${name || 'Button'}, pending`;
					announcePolite(this.#pendingMessage, element.ownerDocument);
				});
			} else if (this.#pendingMessage) {
				clearAnnouncement(this.#pendingMessage, this.element?.ownerDocument);
				this.#pendingMessage = '';
			}
		}
	}

	/**
	 * The only child of the client `<button>`: its content, then the effect that applies its
	 * attributes. A plain `$effect.pre` costs less to make than an attribute of the template, and
	 * it does not set `disabled` on every button that mounts. Typed as a snippet, so that
	 * `{@render}` takes it.
	 */
	const clientContent = ((anchor: Node, getState: () => ButtonState) => {
		(hostContent as unknown as (anchor: Node, getState: () => ButtonState) => void)(
			anchor,
			getState
		);
		const button = getState();
		$effect.pre(() => {
			button.sync();
		});
	}) as unknown as Snippet<[ButtonState]>;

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
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';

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

	// `element` is named only to declare it bindable. The button never assigns it, so Svelte makes
	// no prop signal for it; `connect` writes the binding (see `writeBindable`).
	let { element = $bindable(), ...props }: ButtonRootProps = $props();

	// The props object itself, not the rest proxy: Svelte compiles a member read on the rest
	// object to a read on the props object, so this call returns that object. The button reads
	// every prop from it, as it is, for its life.
	// svelte-ignore state_referenced_locally
	const button = new ButtonState(props.valueOf() as ButtonProps, generatedId);

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here rather than
	// through another module so that a bundler can drop the server copy. Both snippets take the
	// state as their argument, so Svelte makes them once for every button, not once per button.
	const render = browser ? clientButton : serverButton;
</script>

{#snippet clientButton(button: ButtonState)}
	<button
		type="button"
		data-button-root="true"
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
		onfocusout={handleButtonEvent}
	>
		{@render clientContent(button)}
	</button>
{/snippet}

{#snippet serverButton(button: ButtonState)}
	<button {...serverAttributes(button)}>
		{@render (button.content as Snippet<[ButtonRenderState]> | undefined)?.(button)}
	</button>
{/snippet}

{@render render(button)}
