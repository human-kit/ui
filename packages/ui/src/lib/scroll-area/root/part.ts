import { ElementPart } from '../../primitives/element-part.js';
import {
	BAR_HOVERED,
	DRAGGING,
	END,
	OVERFLOW,
	SCROLLING,
	START,
	type Axis,
	type ScrollAreaState
} from './state.svelte.js';

// The props that every part handles itself, besides its own state attributes. The names of Svelte
// are among them: a part reads the props object itself, not a rest copy (see `Button.Root`).
const PART_PROPS = ['$$slots', '$$events', '$$legacy', 'children', 'class', 'style', 'element'];

export function ownProps(...names: string[]): ReadonlySet<string | symbol> {
	return new Set<string | symbol>([...PART_PROPS, ...names]);
}

export type PartProps = Record<string | symbol, unknown>;

/** A part of a scroll area: its class, and its style after the one that the part needs. */
export abstract class ScrollAreaPart extends ElementPart {
	readonly area: ScrollAreaState;

	constructor(
		props: PartProps,
		area: ScrollAreaState,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, string>,
		bind: (element: HTMLElement | null) => void
	) {
		super(props, own, fixed, bind);
		this.area = area;
	}

	abstract get style(): string;

	override get attributes(): Record<string, unknown> {
		const style = this.props.style;
		return { class: this.props.class, style: this.style + (style ? ` ${style}` : '') };
	}
}

/** The edges with hidden content, on the root and on the viewport. */
export function overflowAttributes(flags: number): Record<string, unknown> {
	const has = (flag: number) => (flags & flag) !== 0 || undefined;
	return {
		'data-has-overflow-x': has(OVERFLOW),
		'data-has-overflow-y': has(OVERFLOW << 1),
		'data-overflow-x-start': has(START),
		'data-overflow-x-end': has(END),
		'data-overflow-y-start': has(START << 1),
		'data-overflow-y-end': has(END << 1)
	};
}

/** The state of a scrollbar, on the scrollbar and on its thumb. */
export function barAttributes(area: ScrollAreaState, axis: Axis): Record<string, unknown> {
	const has = (flag: number) => (area.flags & (flag << axis)) !== 0 || undefined;
	return {
		'data-orientation': axis ? 'vertical' : 'horizontal',
		'data-visible': area.visible(axis) || undefined,
		'data-hovered': has(BAR_HOVERED),
		'data-scrolling': has(SCROLLING),
		'data-dragging': has(DRAGGING)
	};
}
