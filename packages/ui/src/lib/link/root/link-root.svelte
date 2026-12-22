<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import {
		BUTTON_EVENT_PROPS,
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		forwardButtonEvent,
		HOVERED,
		PRESSED
	} from '../../primitives/button-interaction.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { LinkRenderState, LinkRootProps } from '../types.js';

	// The props that the link handles itself; the others go to the element as they are.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'children',
		'class',
		'href',
		'disabled',
		'external',
		'current',
		'target',
		'rel',
		'role',
		'tabindex',
		...BUTTON_EVENT_PROPS
	]);

	// The state of a link, on its element: the one handler of every link finds it there.
	const LINK = Symbol('link');
	type LinkElement = Element & { [LINK]?: LinkPart };

	class LinkPart extends ElementPart implements LinkRenderState {
		declare readonly props: LinkRootProps & Record<string | symbol, unknown>;
		readonly interaction = new ButtonInteraction();

		constructor(props: Record<string | symbol, unknown>) {
			super(props, OWN_PROPS, { 'data-link-root': 'true' }, (element) =>
				writeBindable(props, 'element', element)
			);
		}

		override connect(element: Element | null, from?: Element) {
			if (element) (element as LinkElement)[LINK] = this;
			super.connect(element, from);
		}

		#has(flag: number) {
			return (this.interaction.flags & flag) !== 0;
		}
		get hovered() {
			return !this.disabled && this.#has(HOVERED);
		}
		get pressed() {
			return !this.disabled && this.#has(PRESSED);
		}
		get focused() {
			return this.#has(FOCUSED);
		}
		get focusVisible() {
			return this.#has(FOCUS_VISIBLE);
		}
		get disabled() {
			return !!this.props.disabled;
		}
		get external() {
			return !!this.props.external;
		}
		get current() {
			return !!this.props.current;
		}

		override get attributes() {
			const { href, target, rel, role, tabindex, current, class: className } = this.props;
			const { disabled, external } = this;
			const address = disabled ? null : href;
			return {
				class: className,
				// A link that turns off while it has the focus keeps it: without a tabindex, the focus
				// goes to the body, and a keyboard user starts again from the top of the page. Set
				// before the address goes.
				tabindex:
					tabindex ?? (address != null ? undefined : !disabled ? 0 : this.focused ? -1 : undefined),
				// An anchor with no address is a generic element.
				role: role ?? (address != null ? undefined : 'link'),
				href: address,
				target: target ?? (external ? '_blank' : undefined),
				// `external` makes SvelteKit leave the address to the browser, also in the same tab.
				rel: rel ?? (external ? 'external noopener' : undefined),
				'aria-current': current === true ? 'page' : current || undefined,
				'aria-disabled': disabled || undefined,
				'data-current': this.current || undefined,
				'data-disabled': disabled || undefined,
				'data-external': external || undefined,
				'data-hovered': this.hovered || undefined,
				'data-pressed': this.pressed || undefined,
				'data-focused': this.focused || undefined,
				'data-focus-visible': this.focusVisible || undefined
			};
		}
	}

	/** The handler of every event of every link: the state first, then the handler of the consumer. */
	function handleEvent(this: Element, event: Event) {
		const link = (this as LinkElement)[LINK];
		if (!link) return;
		const { key, repeat } = event as KeyboardEvent;
		// `Space` scrolls the page: it does not press a link, as it does a button.
		if (key !== ' ') link.interaction.update(event, link.disabled, handleEvent);
		forwardButtonEvent(link.props, event);
		// The browser clicks an anchor on `Enter` only when it has an address.
		if (
			event.type === 'keydown' &&
			key === 'Enter' &&
			!repeat &&
			!event.defaultPrevented &&
			event.target === this &&
			!this.hasAttribute('href')
		) {
			(this as HTMLElement).click();
		}
	}

	/** The attributes of the server render. A client build drops it with the server snippet. */
	function serverAttributes(link: LinkPart): Record<string, unknown> {
		return { ...serverRest(link.props, link.own), ...link.attributes, ...link.fixed };
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';

	/**
	 * Link.Root — an `<a>` with the hover, press and focus states of the library.
	 *
	 * It is an anchor in every state, thus the browser and SvelteKit give it all that they give an
	 * anchor: a new tab, a copy of the address, client navigation and preload.
	 */
	// `element` is named only to declare it bindable; the part writes the binding.
	let { element = $bindable(), ...props }: LinkRootProps = $props();

	// svelte-ignore state_referenced_locally
	const link = new LinkPart(props.valueOf() as Record<string | symbol, unknown>);
	const render = browser ? clientLink : serverLink;
</script>

{#snippet clientLink(link: LinkPart)}
	<!-- svelte-ignore a11y_missing_attribute, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<a
		data-link-root="true"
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
		onfocusout={handleEvent}>{@render syncedContent(link)}</a
	>
{/snippet}

{#snippet serverLink(link: LinkPart)}
	<!-- svelte-ignore a11y_missing_attribute -->
	<a {...serverAttributes(link)}
		>{@render (link.content as Snippet<[LinkRenderState]> | undefined)?.(link)}</a
	>
{/snippet}

{@render render(link)}
