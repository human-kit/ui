import { ElementPart } from '../../primitives/element-part.js';
import type { ProgressContext } from './context.js';

export const PART_PROPS = [
	'children',
	'class',
	'data-orientation',
	'data-progressing',
	'data-complete',
	'data-indeterminate'
];

/** A part of a progress bar. The root is its own context. */
export class ProgressPart extends ElementPart {
	readonly progress: ProgressContext;

	constructor(
		props: Record<string | symbol, unknown>,
		progress: ProgressContext | null,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, string>,
		bind?: (element: HTMLElement | null) => void
	) {
		super(props, own, fixed, bind);
		this.progress = progress ?? (this as unknown as ProgressContext);
	}

	get attributes(): Record<string, unknown> {
		const progress = this.progress;
		const status = progress.status;
		return {
			class: this.props.class,
			'data-orientation': progress.orientation,
			'data-progressing': status === 'progressing' || undefined,
			'data-complete': status === 'complete' || undefined,
			'data-indeterminate': status === 'indeterminate' || undefined
		};
	}
}
