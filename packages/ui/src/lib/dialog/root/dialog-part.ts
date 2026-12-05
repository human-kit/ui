import { ElementPart } from '../../primitives/element-part.js';

type Attributes = Record<string, unknown>;

/**
 * The element of a dialog part, rendered without a spread on the client (see `ElementPart`).
 *
 * A spread made the first open of a dialog compile and run the whole attribute runtime of
 * Svelte. The parts put the props of the consumer after their own attributes, thus a prop wins
 * over an attribute of the same name: `attributes` takes the value of the prop for it, and
 * `syncRest` applies the other props.
 */
export class DialogPart extends ElementPart {
	readonly #own: () => Attributes;

	/**
	 * @param props The props of the consumer, for the element.
	 * @param names The names of the attributes that `own` returns.
	 * @param own The attributes of the part: a new object on each call, with the keys of `names`,
	 *   where `undefined` removes an attribute.
	 * @param content The snippet to render in the element, for a part that has one.
	 */
	constructor(
		props: Record<string | symbol, unknown>,
		names: ReadonlySet<string>,
		own: () => Attributes,
		content?: () => unknown
	) {
		super(props, names, undefined, undefined, content);
		this.#own = own;
	}

	get attributes(): Attributes {
		const attributes = this.#own();
		const props = this.props;
		for (const name in attributes) {
			if (!(name in props)) continue;
			const value = props[name];
			// `inert={false}` takes the attribute away, as the spread did.
			attributes[name] = name === 'inert' && value === false ? undefined : value;
		}
		return attributes;
	}
}
