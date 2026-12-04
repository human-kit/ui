import { ElementPart } from '../../primitives/element-part.js';
import type { ProgressContext } from './context.js';

/** The attributes that every part sets, and the keys that Svelte adds to the props. */
export const PART_PROPS = [
	'$$slots',
	'$$events',
	'$$legacy',
	'children',
	'class',
	'data-orientation',
	'data-progressing',
	'data-complete',
	'data-indeterminate'
];

/** A part of a progress bar, the root included, rendered as an `ElementPart`. */
export class ProgressPart extends ElementPart {
	readonly progress: ProgressContext;

	/** `progress` is `null` for the root, which is its own context. */
	constructor(
		props: Record<string | symbol, unknown>,
		progress: ProgressContext | null,
		own: ReadonlySet<string | symbol>
	) {
		super(props, own);
		this.progress = progress ?? (this as unknown as ProgressContext);
	}

	/** The state of the bar, on every part. */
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
