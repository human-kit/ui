import { untrack } from 'svelte';
import { ElementPart } from '../../primitives/element-part.js';
import type { ProgressContext } from './context.js';

// The props that every part handles itself, besides the attributes it sets (see `connect`). The
// names of Svelte are among them: a part reads the props object itself, not a rest copy (see
// `Button.Root`), which costs a proxy per part.
export const PART_PROPS = ['$$slots', '$$events', '$$legacy', 'children'];

/**
 * The root keeps the elements of its parts in step with the progress, from its own template
 * effect: a bar is five elements, and an effect for each one was half of the effects that a bar
 * mounts. A part registers once its element is in the page (`connect`), and goes when it leaves.
 */
export type PartRegistry = {
	registerPart: (part: ElementPart) => void;
	unregisterPart: (part: ElementPart) => void;
};

/**
 * The state attributes that the client template of every part has (`data-orientation="horizontal"
 * data-progressing="true"`): the bar of a page that mounts many is horizontal and on its way.
 */
export const TEMPLATE_STATE: Readonly<Record<string, unknown>> = {
	'data-orientation': 'horizontal',
	'data-progressing': true
};

/** A part of a progress bar. The root is its own context. */
export class ProgressPart<
	Props extends Record<string | symbol, unknown> = Record<string | symbol, unknown>
> extends ElementPart<Props> {
	readonly progress: ProgressContext;
	/** The root that syncs the element; without one, the part syncs it from its own template. */
	readonly registry: PartRegistry | undefined;

	constructor(
		props: Record<string | symbol, unknown>,
		progress: ProgressContext | null,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, string>,
		bind?: (element: HTMLElement | null) => void
	) {
		super(props, own, fixed, bind);
		this.progress = progress ?? (this as unknown as ProgressContext);
		// The registry of a context made by `Progress.Root`; none for a context made elsewhere.
		const registry = progress as (ProgressContext & Partial<PartRegistry>) | null;
		this.registry = registry?.registerPart ? (registry as PartRegistry) : undefined;
	}

	override connect(element: Element | null, from?: Element) {
		// The attributes that the part sets are props it handles too: their names come from the
		// first element of each kind of part, instead of a list in each one.
		const own = this.own as Set<string | symbol>;
		if (element && !own.has('class')) {
			untrack(() => {
				for (const name in this.attributes) own.add(name);
			});
			for (const name in this.fixed) own.add(name);
		}
		super.connect(element, from);
		const registry = this.registry;
		if (!registry) return;
		// `untrack`: the effect that hands the element over must not depend on the registry.
		if (this.element) untrack(() => registry.registerPart(this));
		else if (!element) untrack(() => registry.unregisterPart(this));
	}

	override get templateAttributes(): Readonly<Record<string, unknown>> | null {
		return TEMPLATE_STATE;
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
