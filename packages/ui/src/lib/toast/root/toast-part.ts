import { ElementPart } from '../../primitives/element-part.js';

/**
 * The names of Svelte in the props object of a part: a part reads that object itself, not a rest
 * copy (see `Button.Root`), and these must not reach the element.
 */
export const SVELTE_PROPS = ['$$slots', '$$events', '$$legacy', 'children', 'class', 'element'];

/**
 * The element of a toast part, rendered without a spread (see `ElementPart`): the props that
 * `own` does not name go to the element by hand, and `attributes` gives the ones the part sets.
 * A spread, a `class` or a `style` in a template brings the attribute code of Svelte into the
 * bundle of every app with a toast; this does not.
 */
export class ToastPart extends ElementPart {
	readonly #attributes: () => Record<string, unknown>;

	constructor(
		props: Record<string | symbol, unknown>,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, unknown>,
		attributes: () => Record<string, unknown>,
		bind?: (element: HTMLElement | null) => void,
		content?: () => unknown
	) {
		super(props, own, fixed, bind, content);
		this.#attributes = attributes;
	}

	override get attributes() {
		return this.#attributes();
	}
}
