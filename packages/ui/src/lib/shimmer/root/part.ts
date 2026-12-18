import { ElementPart } from '../../primitives/element-part.js';
import type { ShimmerContext } from './context.js';

// The props that every part handles itself, with the attributes that it sets: a prop of the same
// name would fight the part for the attribute. The names of Svelte are among them: a part reads
// the props object itself, not a rest copy (see `Button.Root`).
export const PART_PROPS = [
	'$$slots',
	'$$events',
	'$$legacy',
	'children',
	'class',
	'element',
	'data-active',
	'data-settled',
	'data-reduced-motion'
];

/** A part of a shimmer. The root is its own context. */
export class ShimmerPart extends ElementPart {
	readonly shimmer: ShimmerContext;

	constructor(
		props: Record<string | symbol, unknown>,
		shimmer: ShimmerContext | null,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, string>,
		bind?: (element: HTMLElement | null) => void
	) {
		super(props, own, fixed, bind);
		this.shimmer = shimmer ?? (this as unknown as ShimmerContext);
	}

	/** The state of the shimmer on each part, thus a style can select any part by it. */
	override get attributes(): Record<string, unknown> {
		const shimmer = this.shimmer;
		return {
			class: this.props.class,
			'data-active': shimmer.active || undefined,
			'data-settled': shimmer.settled || undefined,
			'data-reduced-motion': shimmer.reducedMotion || undefined
		};
	}
}
