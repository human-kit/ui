import type { ContentHost } from './content-host.svelte.js';
import { serverRest, stopRest, syncRest, type RestOwner } from './rest-props.svelte.js';

type Attributes = Record<string, unknown>;

/**
 * The element of a part that a page mounts by the hundred, with no spread on the client: the
 * template reads `sync` from one attribute, and `sync` sets the `attributes` that changed and
 * the props that `own` does not name (`syncRest`), in the one template effect of the element.
 * `hostContent` renders the children and calls `connect`. The server spreads `serverAttributes`
 * (`serverDiv` and the like). `fixed` holds the attributes that the client template has as is.
 */
export abstract class ElementPart implements ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLElement | null = null;
	readonly props: Record<string | symbol, unknown>;
	readonly #own: ReadonlySet<string | symbol>;
	readonly #fixed: Attributes;
	#applied: Attributes | null = null;

	constructor(
		props: Record<string | symbol, unknown>,
		own: ReadonlySet<string | symbol>,
		fixed: Attributes
	) {
		this.props = props;
		this.#own = own;
		this.#fixed = fixed;
	}

	/** A new object on each read, with the same keys; `undefined` removes an attribute. */
	abstract get attributes(): Attributes;

	get content(): ContentHost['content'] {
		return this.props.children as ContentHost['content'];
	}

	connect(element: Element | null) {
		this.element = element as HTMLElement | null;
		this.#applied = null;
		// Gone for good, unless the same effect renders a new snippet right away.
		if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
	}

	/** Always `undefined`, thus Svelte never sets the attribute that reads it. */
	get sync(): undefined {
		const next = this.attributes;
		const element = this.element;
		if (element) {
			const applied = this.#applied;
			for (const name in next) {
				const value = next[name];
				if (applied ? applied[name] === value : value == null) continue;
				if (value == null) element.removeAttribute(name);
				else element.setAttribute(name, String(value));
			}
			this.#applied = next;
			syncRest(this, element, this.props, this.#own);
		} else {
			// Not bound yet (`bind:this`): read the props, to follow them.
			for (const key of Reflect.ownKeys(this.props)) void this.props[key];
		}
		return undefined;
	}

	get serverAttributes(): Attributes {
		return {
			...serverRest(this.props as Attributes, this.#own),
			...this.attributes,
			...this.#fixed
		};
	}
}
