import type { ContentHost } from './content-host.svelte.js';
import { serverRest, stopRest, syncRest, type RestOwner } from './rest-props.svelte.js';

type Attributes = Record<string, unknown>;

/**
 * The element of a part that a page shows by the hundred (a progress bar per row, an avatar per
 * comment): its attributes, the props that it passes on, and its content.
 *
 * On the client, the element has no spread and one template attribute that reads `sync`: that
 * sets the attributes that changed and the props that the part does not name (see `syncRest`),
 * in the one template effect of the element, and returns `'true'`. The children render through
 * `hostContent`, which calls `connect`. The server spreads `serverAttributes` instead.
 *
 * A subclass gives `attributes`: a new object on each read, with every key on each read (an
 * absent attribute is `undefined`), and strings, numbers or booleans as values.
 */
export abstract class ElementPart implements ContentHost, RestOwner {
	rest: RestOwner['rest'] = null;
	element: HTMLElement | null = null;
	readonly props: Record<string | symbol, unknown>;
	readonly #own: ReadonlySet<string | symbol>;
	#applied: Attributes | null = null;

	/** `own` names the props that the part handles itself; the others go to the element. */
	constructor(props: Record<string | symbol, unknown>, own: ReadonlySet<string | symbol>) {
		this.props = props;
		this.#own = own;
	}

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

	get sync(): 'true' {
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
			// No element yet (one bound with `bind:this`): read the props, to follow them.
			for (const key of Reflect.ownKeys(this.props)) void this.props[key];
		}
		return 'true';
	}

	get serverAttributes(): Attributes {
		return { ...serverRest(this.props as Attributes, this.#own), ...this.attributes };
	}
}
