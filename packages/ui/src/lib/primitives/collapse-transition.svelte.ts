import { untrack } from 'svelte';
import { trackMotionEnd, type MotionTracker } from './motion.js';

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
 * Drives a collapsible panel's enter/exit transitions the way Base UI's Collapsible does:
 * - keeps the content mounted for the full exit animation, then unmounts it (or, with
 *   `forceMount`, leaves it mounted to be `hidden` at rest);
 * - exposes `status` so the panel can paint `data-starting-style` / `data-ending-style`;
 * - measures the content so the panel can transition to a real `height`/`width` instead of relying
 *   on a CSS trick that fights `[hidden] { display: none }`.
 *
 * Pass reactive getters for `open` and `forceMount`.
 */
export function createCollapseTransition(
	open: () => boolean,
	forceMount: () => boolean
): CollapseTransition {
	let mounted = $state(open() || forceMount());
	let status = $state<CollapseTransitionStatus>(undefined);
	// A closed panel is hidden, so its measure is 0: start there instead of measuring it.
	let height = $state<number | undefined>(open() ? undefined : 0);
	let width = $state<number | undefined>(open() ? undefined : 0);

	let panel: HTMLElement | null = null;
	// Element actually measured/observed: the content when one is given (its natural size
	// tracks the real content), otherwise the panel itself.
	let measured: HTMLElement | null = null;
	let resizeObserver: ResizeObserver | undefined;
	let tracker: MotionTracker | undefined;
	let releaseFrame: number | undefined;
	let previousOpen = open();

	function measure() {
		// Freeze the size while collapsing so the exit animates from the open height, not from 0.
		if (!measured || status === 'ending') return;
		height = exactSize(measured.scrollHeight, measured.getBoundingClientRect().height);
		width = exactSize(measured.scrollWidth, measured.getBoundingClientRect().width);
	}

	// The observer starts with the first open: a `forceMount` panel keeps its content element,
	// so no new `setPanel` call comes to start it.
	function observe() {
		if (!measured || resizeObserver) return;
		resizeObserver = new ResizeObserver(() => measure());
		resizeObserver.observe(measured);
	}

	function cancelRelease() {
		if (releaseFrame !== undefined) {
			cancelAnimationFrame(releaseFrame);
			releaseFrame = undefined;
		}
	}

	function cancelTracker() {
		tracker?.cancel();
		tracker = undefined;
	}

	function finishExit() {
		status = undefined;
		if (!forceMount()) mounted = false;
	}

	function transition(isOpen: boolean) {
		if (isOpen === previousOpen) {
			if (isOpen) mounted = true;
			return;
		}
		previousOpen = isOpen;

		if (isOpen) {
			mounted = true;
			status = 'starting';
			// Measure the now-rendered content, let the collapsed "starting" state paint, then release
			// so the panel transitions to the open size.
			releaseFrame = requestAnimationFrame(() => {
				measure();
				observe();
				releaseFrame = requestAnimationFrame(() => {
					if (open()) status = undefined;
				});
			});
			return;
		}

		if (!mounted) {
			status = undefined;
			return;
		}
		status = 'ending';
		if (panel) {
			tracker = trackMotionEnd(panel, finishExit);
		} else {
			finishExit();
		}
	}

	// One effect per panel, and it depends on `open` alone: its teardown runs only when the panel
	// opens or closes, or unmounts. Each of those ends the frame, the exit tracker and the
	// observer of the step before (a closed panel needs no observer; the next open makes one).
	$effect(() => {
		const isOpen = open();
		untrack(() => transition(isOpen));
		return () => {
			cancelRelease();
			cancelTracker();
			resizeObserver?.disconnect();
			resizeObserver = undefined;
		};
	});

	return {
		get mounted() {
			return mounted;
		},
		get status() {
			return status;
		},
		get height() {
			return height;
		},
		get width() {
			return width;
		},
		setPanel(panelElement, content) {
			const nextPanel = panelElement ?? null;
			const nextMeasured = content ?? panelElement ?? null;
			if (nextPanel === panel && nextMeasured === measured) return;
			resizeObserver?.disconnect();
			resizeObserver = undefined;
			panel = nextPanel;
			measured = nextMeasured;
			if (!measured) return;
			// A closed panel at rest is `hidden`: a measure would force a layout to read 0, and an
			// observer would watch a box that cannot change. A page of closed panels paid both per
			// panel at mount. The open transition measures the content when it shows it.
			if (!open() && status !== 'ending') {
				height = 0;
				width = 0;
				return;
			}
			measure();
			observe();
		}
	};
}
