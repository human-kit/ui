import type { Snippet } from 'svelte';
import type { ContentHost } from './content-host.svelte.js';
import { stopRest, syncRest, type RestOwner } from './rest-props.svelte.js';

const NO_OWN_PROPS: ReadonlySet<string | symbol> = new Set();

/**
 * The element of a part, its extra props and its content, for a part that renders
 * `<div id={host.sync(id)} ...>{@render hostContent(host)}</div>` on the client.
 *
 * It takes the place of `{...restProps}`, `bind:this` and `{@render children?.()}`: an attribute
 * effect, an effect and a block per element. The content renders in the effect that hands over
 * the element (see `hostContent`), and the extra props are applied by hand from the template
 * effect that sets the attribute that reads `sync` (see `syncRest`). The server still renders a
 * spread.
 */
export class ElementHost implements ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	/** The element, once it is in the document. Not reactive: nothing renders from it. */
	node: Element | null = null;
	readonly #content: () => Snippet<[never]> | undefined;
	readonly #props: () => Record<string | symbol, unknown>;
	readonly #bind: ((node: Element | null) => void) | undefined;
	readonly #own: ReadonlySet<string | symbol>;
	// The element that `rest` was applied to.
	#applied: Element | null = null;

	/**
	 * @param content The snippet to render inside the element.
	 * @param props The props to apply to the element (the rest of the props of the part).
	 * @param bind Called with the element, and with `null` when it goes away.
	 * @param own The props that the part handles itself, left out.
	 */
	constructor(
		content: () => unknown,
		props: () => Record<string | symbol, unknown>,
		bind?: (node: Element | null) => void,
		own: ReadonlySet<string | symbol> = NO_OWN_PROPS
	) {
		this.#content = content as () => Snippet<[never]> | undefined;
		this.#props = props;
		this.#bind = bind;
		this.#own = own;
	}

	get content() {
		return this.#content();
	}

	connect(node: Element | null, from?: Element) {
		// The old element of a part that switched its element, going after the new one came.
		if (!node && from && from !== this.node) return;
		this.node = node;
		if (node && node !== this.#applied) {
			// A different element (a part that switches its tag): what was applied belongs to the
			// old one. The props are applied here too, for an element whose template effect ran
			// before it was handed over.
			stopRest(this);
			syncRest(this, node, this.#props(), this.#own);
			this.#applied = node;
		}
		this.#bind?.(node);
		// Gone for good, unless the same effect renders a new snippet right away.
		if (!node && this.rest) queueMicrotask(() => this.node || stopRest(this));
	}

	/**
	 * Applies the props to the element, and returns `value`. Read it from an attribute of the
	 * element, as that attribute's value: the template effect then tracks the props.
	 */
	sync<T>(value: T): T {
		const node = this.node;
		const props = this.#props();
		if (node) {
			syncRest(this, node, props, this.#own);
		} else {
			// Before the element: read the props anyway, so that the effect tracks them.
			for (const key of Reflect.ownKeys(props)) void props[key];
		}
		return value;
	}
}
