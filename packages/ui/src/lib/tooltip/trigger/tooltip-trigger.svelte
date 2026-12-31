<script lang="ts" module>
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
	import type { TooltipContext } from '../root/context.js';
	import type { TooltipTriggerRenderState } from '../types.js';

	// The props that the trigger renders or handles itself; the others go to the element as they
	// are (see `syncRest`).
	const OWN_PROPS = new Set<string | symbol>([
		'children',
		'element',
		'id',
		'type',
		'disabled',
		'aria-describedby',
		'data-button-root',
		'data-tooltip-trigger',
		'data-state',
		'data-disabled',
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

	// The state attributes, one bit each in `view`, in this order: the attributes of a `Button.Root`.
	const STATE_ATTRIBUTES = [
		'data-disabled',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible'
	];

	type TriggerProps = Record<string | symbol, unknown> & {
		children?: unknown;
		id?: string | null;
		disabled?: boolean | null;
		'aria-describedby'?: string | null;
	};

	// The state of a trigger, on its element: the one handler of every trigger finds it there.
	const STATE = Symbol('tooltip trigger state');

	/**
	 * The handler of every event of every trigger, shared rather than a function per trigger. The
	 * flags update first; the handler of the consumer then runs, as on a `Button.Root`.
	 */
	function handleTriggerEvent(this: Element, event: Event) {
		const trigger = (this as Element & { [STATE]?: TriggerState })[STATE];
		if (!trigger) return;
		trigger.update(event, () => !!trigger.props.disabled);
		forwardButtonEvent(trigger.props, event);
	}

	/**
	 * The `<button>` of a trigger, with the hover, press and focus state of a `Button.Root`, but
	 * without its component: a tooltip needs no pending state, and the button component brought
	 * its announcer and its state machine into every app with a tooltip. Everything lives in one
	 * object, which is also the render state that the `children` snippet gets.
	 */
	class TriggerState
		extends ButtonInteraction
		implements TooltipTriggerRenderState, ContentHost, RestOwner
	{
		rest: RestOwner['rest'] = null;
		element: HTMLButtonElement | null = null;
		readonly props: TriggerProps;
		readonly ctx: TooltipContext;
		readonly generatedId: string;
		readonly #bind: (element: HTMLButtonElement | null, from?: Element) => void;
		// What the element shows, to touch only what changed. -1: nothing applied yet.
		#view = -1;
		#id: string | undefined;
		#describedBy: string | null = null;
		#open: boolean | undefined;

		constructor(
			props: TriggerProps,
			ctx: TooltipContext,
			generatedId: string,
			bind: (element: HTMLButtonElement | null, from?: Element) => void
		) {
			super();
			this.props = props;
			this.ctx = ctx;
			this.generatedId = generatedId;
			this.#bind = bind;
		}

		get open() {
			return this.ctx.isOpen;
		}

		get content() {
			return this.props.children as ContentHost['content'];
		}

		connect(element: Element | null, from?: Element) {
			if (element) (element as Element & { [STATE]?: TriggerState })[STATE] = this;
			this.element = element as HTMLButtonElement | null;
			this.#bind(this.element, from);
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
		}

		/** The ids that the button points at: the content while it is in the DOM. */
		describedBy(open: boolean): string | null {
			const own = this.props['aria-describedby'] || null;
			if (!open) return own;
			return own ? `${own} ${this.ctx.contentId}` : this.ctx.contentId;
		}

		/**
		 * Applies the attributes of the button, and returns its `disabled` property. Read from the
		 * template, which sets that property: the template effect then tracks every prop and flag
		 * that the attributes read.
		 */
		get sync(): boolean {
			const props = this.props;
			const disabled = !!props.disabled;
			const flags = this.flags;
			const view =
				(disabled ? 1 : 0) |
				((flags & HOVERED) !== 0 && !disabled ? 2 : 0) |
				((flags & PRESSED) !== 0 && !disabled ? 4 : 0) |
				((flags & FOCUSED) !== 0 ? 8 : 0) |
				((flags & FOCUS_VISIBLE) !== 0 && !disabled ? 16 : 0);
			const open = this.ctx.isOpen;
			const id = props.id ?? this.generatedId;
			const describedBy = this.describedBy(open);
			const element = this.element;
			if (element) {
				if (id !== this.#id) element.setAttribute('id', (this.#id = id));
				if (open !== this.#open) {
					this.#open = open;
					element.setAttribute('data-state', open ? 'open' : 'closed');
				}
				if (describedBy !== this.#describedBy) {
					this.#describedBy = describedBy;
					if (describedBy) element.setAttribute('aria-describedby', describedBy);
					else element.removeAttribute('aria-describedby');
				}
				const changed = this.#view === -1 ? view : view ^ this.#view;
				for (let bit = 0; bit < STATE_ATTRIBUTES.length; bit++) {
					if (!(changed & (1 << bit))) continue;
					if (view & (1 << bit)) element.setAttribute(STATE_ATTRIBUTES[bit], 'true');
					else element.removeAttribute(STATE_ATTRIBUTES[bit]);
				}
				this.#view = view;
				syncRest(this, element, props, OWN_PROPS);
			}
			return disabled;
		}
	}

	/**
	 * The attributes that the server renders: the same that `sync` applies on the client. A
	 * function rather than a getter, so that a client build drops it with the server snippet.
	 */
	function serverAttributes(trigger: TriggerState): Record<string, unknown> {
		const props = trigger.props;
		const disabled = !!props.disabled;
		const open = trigger.ctx.isOpen;
		return {
			...serverRest(props, OWN_PROPS),
			id: props.id ?? trigger.generatedId,
			type: 'button',
			disabled,
			'aria-describedby': trigger.describedBy(open) ?? undefined,
			'data-button-root': 'true',
			'data-tooltip-trigger': 'true',
			'data-state': open ? 'open' : 'closed',
			'data-disabled': disabled || undefined
		};
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { useTooltipContext } from '../root/context.js';
	import type { TooltipTriggerProps } from '../types.js';

	/**
	 * Tooltip.Trigger — the button that the tooltip describes.
	 *
	 * The interaction lives in the root, on the element. This part renders the button, gives it
	 * to the root, and points at the content with `aria-describedby` while the content is in the
	 * DOM. Thus a screen reader reads the description after the name of the button.
	 */
	const generatedId = $props.id();

	// Only `element` is named: the trigger reads every other prop from `props`, as they are.
	let { element = $bindable(), ...props }: TooltipTriggerProps = $props();

	const ctx = useTooltipContext('Tooltip.Trigger');

	// `props` is the rest object of the props, the same object for the life of the trigger. The
	// element goes to the root through the state itself: a state and an effect per trigger did
	// only that.
	// svelte-ignore state_referenced_locally
	const trigger = new TriggerState(props as TriggerProps, ctx, generatedId, (node, from) => {
		element = node;
		ctx.setTriggerRef(node, from);
	});

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, so a bundler drops the
	// server copy.
	const render = browser ? clientTrigger : serverTrigger;
</script>

{#snippet clientTrigger(trigger: TriggerState)}
	<button
		type="button"
		data-button-root="true"
		data-tooltip-trigger="true"
		disabled={trigger.sync}
		onclick={handleTriggerEvent}
		onkeydown={handleTriggerEvent}
		onkeyup={handleTriggerEvent}
		onpointerdown={handleTriggerEvent}
		onpointerup={handleTriggerEvent}
		onpointerover={handleTriggerEvent}
		onpointerout={handleTriggerEvent}
		onmousedown={handleTriggerEvent}
		onmouseup={handleTriggerEvent}
		onfocusin={handleTriggerEvent}
		onfocusout={handleTriggerEvent}>{@render hostContent(trigger)}</button
	>
{/snippet}

{#snippet serverTrigger(trigger: TriggerState)}
	<button {...serverAttributes(trigger)}
		>{@render (trigger.content as Snippet<[TooltipTriggerRenderState]> | undefined)?.(
			trigger
		)}</button
	>
{/snippet}

{@render render(trigger)}
