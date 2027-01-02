import { tick, untrack } from 'svelte';
import { ElementPart } from './element-part.js';

export type CollapseTransitionStatus = 'starting' | 'ending' | undefined;

export type CollapseTransition = {
	/** Whether the panel content should be in the DOM (true through the whole exit animation). */
	readonly mounted: boolean;
	/** Enter/exit phase for the `data-starting-style` / `data-ending-style` hooks. */
	readonly status: CollapseTransitionStatus;
	/** Measured content size (px) for the `--*-panel-height` / `--*-panel-width` CSS vars. */
	readonly height: number | undefined;
	readonly width: number | undefined;
	/**
	 * Wire up measurement once the panel element exists (call from a `$effect`). Pass the
	 * inner content element as `content` when the panel itself carries a pinned
	 * `height`/`overflow: hidden` — a `ResizeObserver` on the pinned panel never fires when
	 * the content alone grows, so the natural-height content is what must be observed.
	 * Falls back to the panel when no content element is given.
	 */
	setPanel: (panel: HTMLElement | null, content?: HTMLElement | null) => void;
	/**
	 * The `style` of the panel: `style` of the consumer, then `--<name>-panel-height` and
	 * `--<name>-panel-width` with the measured size.
	 */
	style: (style: string | null | undefined, name: string) => string | undefined;
	/**
	 * Follows `open`: call it in an effect that renders the panel, such as its template effect
	 * (see `CollapsePanelPart`). It reads `open`, and starts the transition when it changed.
	 */
	follow: () => void;
};

/**
 * The content's size without the rounding `scrollHeight`/`scrollWidth` apply.
 *
 * Those are whole pixels: content 57.5px tall measures 58, so an open panel came out half a pixel
 * taller than the same content laid out without the variable (on the server, before hydration),
 * and everything under it moved when the page hydrated. Within a pixel of the laid-out box the
 * scroll size is only that rounding, so the box's own fractional size is the answer; beyond it the
 * content really overflows its box, and the scroll size is what the panel has to open to.
 */
export function exactSize(scrollSize: number, boxSize: number): number {
	return Math.abs(scrollSize - boxSize) < 1 ? boxSize : scrollSize;
}

/**
 * Calls `done` once the transitions and animations of the element end, and returns a function
 * that cancels it. It asks the element for them once the ending style is in the DOM
 * (`getAnimations` applies the styles that are pending, so the transitions exist then), and waits
 * for each one to finish or to be cancelled. Without any (no motion, or reduced motion), the exit
 * ends before the browser paints: a frame more would show the panel that closes, whole, next to
 * the one that opens.
 * An animation that repeats without end does not hold the panel open.
 */
function afterMotion(element: HTMLElement, done: () => void): () => void {
	let live = true;
	const finish = () => {
		if (live) {
			live = false;
			done();
		}
	};
	void tick().then(() => {
		if (!live) return;
		// Without `getAnimations` (a DOM without animations, as in some test runners), the exit
		// ends at once.
		void Promise.allSettled(
			(element.getAnimations?.() ?? [])
				.filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
				.map((animation) => animation.finished)
		).then(finish);
	});
	return () => {
		live = false;
	};
}

/**
 * Drives a collapsible panel's enter/exit transitions:
 * - keeps the content mounted for the full exit animation, then unmounts it (or, with
 *   `forceMount`, leaves it mounted to be `hidden` at rest);
 * - exposes `status` so the panel can paint `data-starting-style` / `data-ending-style`;
 * - measures the content so the panel can transition to a real `height`/`width` instead of relying
 *   on a CSS trick that fights `[hidden] { display: none }`.
 *
 * Pass reactive getters for `open` and `forceMount`. It makes no effect of its own: the panel calls
 * `follow` from the effect that renders it, and `setPanel(null)` when it goes.
 */
export function createCollapseTransition(
	open: () => boolean,
	forceMount: () => boolean
): CollapseTransition {
	return new Transition(open, forceMount);
}

// A class, not a closure per step: a page mounts one per panel, and its methods live on the
// prototype instead of being made again for every panel.
class Transition implements CollapseTransition {
	mounted: boolean;
	status: CollapseTransitionStatus;
	height: number | undefined;
	width: number | undefined;

	readonly #open: () => boolean;
	readonly #forceMount: () => boolean;
	#panel: HTMLElement | null = null;
	// The element measured and observed: the content when one is given (its natural size tracks
	// the real content), otherwise the panel itself.
	#measured: HTMLElement | null = null;
	#resizeObserver: ResizeObserver | undefined;
	#stopTracker: (() => void) | undefined;
	#previousOpen: boolean;

	// The panels that opened in the current update, until `#release` lets them go.
	static #opening: Transition[] | undefined;

	/**
	 * Lets the panels that opened in this update go to their open size, in the task that opened
	 * them.
	 *
	 * A CSS transition starts at the style change after the one that set its start value. The
	 * helper waited a frame for each (measure, then release), so a panel started to open two
	 * frames after the click. The exit of another panel starts with the click: in an accordion
	 * with one open item, the two heights added up to less than a panel for those frames, and
	 * the page below moved up and back.
	 *
	 * The measure does both jobs. It reads the layout, which makes the browser apply the
	 * starting style, and the release that follows is then a change from that style. The
	 * transition starts in the frame of the click, the same frame as an exit.
	 *
	 * All the panels are measured before one is released: an update that opens many panels
	 * reads the layout one time. That is one layout more than before in the frame of the
	 * click, and none in the frames after it.
	 */
	static #release() {
		const opening = Transition.#opening;
		Transition.#opening = undefined;
		if (!opening) return;
		// A panel that closed again in the same task stays closed: its exit goes on.
		for (const transition of opening) {
			if (transition.#previousOpen) {
				transition.#measure();
				transition.#observe();
			}
		}
		for (const transition of opening) {
			if (transition.#previousOpen) transition.status = undefined;
		}
	}

	constructor(open: () => boolean, forceMount: () => boolean) {
		this.#open = open;
		this.#forceMount = forceMount;
		const isOpen = open();
		this.#previousOpen = isOpen;
		this.mounted = $state.raw(isOpen || forceMount());
		this.status = $state.raw(undefined);
		// A closed panel is hidden, so its measure is 0: it starts there instead of measuring it.
		this.height = $state.raw(isOpen ? undefined : 0);
		this.width = $state.raw(isOpen ? undefined : 0);
	}

	follow() {
		const isOpen = this.#open();
		untrack(() => this.#transition(isOpen));
	}

	setPanel(panel: HTMLElement | null, content?: HTMLElement | null) {
		const nextPanel = panel ?? null;
		const nextMeasured = content ?? panel ?? null;
		if (nextPanel === this.#panel && nextMeasured === this.#measured) return;
		// Without a panel, the exit tracker and the observer end. The release of an open does
		// not: the panel is taken away and handed back in the middle of every open (mounting the
		// content re-runs the `hostContent` effect, whose teardown hands over `null`), and
		// cancelling it there left the panel in `starting`, collapsed, for good. A release that
		// runs after the panel really went measures nothing and only clears `status`.
		if (nextPanel) this.#disconnect();
		else this.#stopExit();
		this.#panel = nextPanel;
		this.#measured = nextMeasured;
		if (!nextMeasured) return;
		// A closed panel at rest is `hidden`: a measure would force a layout to read 0, and an
		// observer would watch a box that cannot change. A page of closed panels paid both per
		// panel at mount. The open transition measures the content when it shows it.
		if (!this.#open() && this.status !== 'ending') {
			this.height = 0;
			this.width = 0;
			return;
		}
		this.#measure();
		this.#observe();
	}

	style(style: string | null | undefined, name: string) {
		const { height, width } = this;
		return (
			[
				style,
				height !== undefined && `--${name}-panel-height: ${height}px`,
				width !== undefined && `--${name}-panel-width: ${width}px`
			]
				.filter(Boolean)
				.join('; ') || undefined
		);
	}

	#measure() {
		const measured = this.#measured;
		// Freeze the size while collapsing so the exit animates from the open height, not from 0.
		if (!measured || this.status === 'ending') return;
		// The client hands the panel over while its branch is still a fragment, out of the
		// document, where everything measures 0. A panel open from the start took that 0, and
		// the observer's first measure then grew it to the content under the consumer's
		// transition: every open of a drawer holding open panels did it. Left unset, the panel
		// keeps its own height, and the observer fills the size in once it is laid out.
		if (!measured.isConnected) return;
		const box = measured.getBoundingClientRect();
		this.height = exactSize(measured.scrollHeight, box.height);
		this.width = exactSize(measured.scrollWidth, box.width);
	}

	// The observer starts with the first open: a `forceMount` panel keeps its content element,
	// so no new `setPanel` call comes to start it.
	#observe() {
		if (!this.#measured || this.#resizeObserver) return;
		this.#resizeObserver = new ResizeObserver(() => this.#measure());
		this.#resizeObserver.observe(this.#measured);
	}

	#disconnect() {
		this.#resizeObserver?.disconnect();
		this.#resizeObserver = undefined;
	}

	#stopExit() {
		this.#stopTracker?.();
		this.#stopTracker = undefined;
		this.#disconnect();
	}

	#finishExit() {
		this.status = undefined;
		if (!this.#forceMount()) this.mounted = false;
	}

	#transition(isOpen: boolean) {
		if (isOpen === this.#previousOpen) {
			if (isOpen) this.mounted = true;
			return;
		}
		this.#previousOpen = isOpen;
		// The exit tracker and the observer of the step before end here (a closed panel needs
		// no observer; the next open makes one). A release that is pending reads `open` itself.
		this.#stopExit();

		if (isOpen) {
			this.mounted = true;
			// A panel that opens again in the middle of its exit is not collapsed: it goes back
			// from the size it has, and the starting style would hold it at 0 until the release.
			this.status = this.status === 'ending' ? undefined : 'starting';
			// The release runs after this update is in the DOM: the content is rendered, and the
			// panel has its starting style.
			if (!Transition.#opening) {
				Transition.#opening = [];
				void tick().then(Transition.#release);
			}
			Transition.#opening.push(this);
			return;
		}

		if (!this.mounted) {
			this.status = undefined;
			return;
		}
		this.status = 'ending';
		if (this.#panel) {
			this.#stopTracker = afterMotion(this.#panel, () => this.#finishExit());
		} else {
			this.#finishExit();
		}
	}
}

/**
 * The element of a collapsible panel (see `ElementPart`), which sets its `style` itself: `style`
 * of the consumer and the measured size. The style attribute and the `style:` directives of a
 * template bring the style handling of Svelte into the bundle. It also follows `open` for the
 * transition, in the template effect of the panel: a page of panels makes no effect for it.
 */
export class CollapsePanelPart extends ElementPart {
	readonly #collapse: CollapseTransition;
	readonly #style: () => string | null | undefined;
	readonly #name: string;

	constructor(
		props: Record<string | symbol, unknown>,
		own: ReadonlySet<string | symbol>,
		collapse: CollapseTransition,
		style: () => string | null | undefined,
		name: string,
		bind: (element: HTMLElement | null) => void,
		content: () => unknown
	) {
		super(props, own, undefined, bind, content);
		this.#collapse = collapse;
		this.#style = style;
		this.#name = name;
	}

	override get attributes() {
		this.#collapse.follow();
		return { style: this.#collapse.style(this.#style(), this.#name) };
	}
}
