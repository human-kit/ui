import { untrack } from 'svelte';
import type { ContentHost } from './content-host.svelte.js';
import { stopRest, syncRest, type RestOwner } from './rest-props.svelte.js';

type Attributes = Record<string, unknown>;

const NO_ATTRIBUTES: Attributes = {};

/**
 * The element of a part that a page mounts by the hundred, with no spread, no binding and no
 * block for its children on the client.
 *
 * The client template reads `sync` from one attribute (`data-sync={part.sync}`, or
 * `id={part.sync ?? id}`): it sets the `attributes` that changed and applies the props that
 * `own` does not name (see `syncRest`), in the one template effect of the element.
 * `hostContent` renders the children and calls `connect`. A part can keep its attributes in its
 * template instead: `attributes` is then empty, and only the props are applied.
 *
 * The server spreads the same attributes (`serverDiv` and the like), or renders a copy of the
 * template with a spread. `fixed` holds the attributes that the client template has as is.
 */
export class ElementPart<
	Props extends Record<string | symbol, unknown> = Record<string | symbol, unknown>
>
	implements ContentHost, RestOwner
{
	rest: RestOwner['rest'] = null;
	/** The element, once it is in the document. Not reactive: nothing renders from it. */
	element: HTMLElement | null = null;
	readonly props: Props;
	/** The props that the part handles itself. */
	readonly own: ReadonlySet<string | symbol>;
	/** The attributes that the client template has as is. */
	readonly fixed: Attributes;
	readonly #bind: ((element: HTMLElement | null) => void) | undefined;
	readonly #content: (() => unknown) | undefined;
	#applied: Attributes | null = null;
	// The element that `rest` was applied to.
	#restOn: Element | null = null;
	// `sync` was read before the element came: `connect` applies what it missed.
	#early = false;

	/**
	 * @param props The props of the part: the ones that `own` does not name go to the element.
	 * @param own The props that the part handles itself, left out.
	 * @param fixed The attributes that the client template has as is, for the server.
	 * @param bind Called with the element, and with `null` when it goes away.
	 * @param content The snippet to render in the element. The default is `props.children`.
	 */
	constructor(
		props: Record<string | symbol, unknown>,
		own: ReadonlySet<string | symbol>,
		fixed: Attributes = NO_ATTRIBUTES,
		bind?: (element: HTMLElement | null) => void,
		content?: () => unknown
	) {
		this.props = props as Props;
		this.own = own;
		this.fixed = fixed;
		this.#bind = bind;
		this.#content = content;
	}

	/**
	 * The attributes that `sync` sets: a new object on each read, with the same keys, where
	 * `undefined` removes an attribute. None for a part that keeps them in its template.
	 */
	get attributes(): Attributes {
		return NO_ATTRIBUTES;
	}

	/**
	 * The `attributes` that the client template has from the start, with the values that
	 * `attributes` gives them: the first `sync` of an element sets only the ones that differ. A
	 * page of parts then clones them with the template instead of setting each one.
	 */
	get templateAttributes(): Attributes | null {
		return null;
	}

	get content(): ContentHost['content'] {
		return (this.#content ? this.#content() : this.props.children) as ContentHost['content'];
	}

	connect(element: Element | null, from?: Element) {
		// The old element of a part that switched its element, going after the new one came.
		if (!element && from && from !== this.element) return;
		this.element = element as HTMLElement | null;
		this.#applied = null;
		if (element) {
			// A different element (a part that switches its tag): what was applied belongs to the
			// old one, and goes with it.
			if (this.rest && element !== this.#restOn) stopRest(this);
			if (this.#early) {
				this.#early = false;
				untrack(() => this.sync);
			}
		} else if (this.rest) {
			// Gone for good, unless the same effect renders a new snippet right away.
			queueMicrotask(() => this.element || stopRest(this));
		}
		this.#bind?.(this.element);
	}

	/** Always `undefined`, thus Svelte never sets the attribute that reads it. */
	get sync(): undefined {
		const next = this.attributes;
		const element = this.element;
		const props = this.props;
		if (element) {
			if (next !== NO_ATTRIBUTES) {
				const applied = this.#applied ?? this.templateAttributes;
				for (const name in next) {
					const value = next[name];
					if (applied ? applied[name] === value : value == null) continue;
					if (value == null) element.removeAttribute(name);
					else element.setAttribute(name, String(value));
				}
				this.#applied = next;
			}
			syncRest(this, element, props, this.own);
			this.#restOn = element;
		} else {
			// Not handed over yet: read the props (a copy reads each one), to follow them.
			void { ...props };
			this.#early = true;
		}
		return undefined;
	}
}
