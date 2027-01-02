import { arrow as arrowStep } from '../internal/floating/arrow.js';
import { autoUpdate } from '../internal/floating/auto-update.js';
import { computePosition } from '../internal/floating/compute.js';
import { flip } from '../internal/floating/flip.js';
import { offset as offsetStep, type Offset } from '../internal/floating/offset.js';
import { limitShift, shift } from '../internal/floating/shift.js';
import { size } from '../internal/floating/size.js';
import type { Step, VirtualElement } from '../internal/floating/types.js';

export type { VirtualElement };

/**
 * What a floating panel can be positioned against: a real element, or a virtual
 * one — an object that only knows how to report a rect. The position needs only
 * the rect. The automatic updates observe a real element for resizes and moves,
 * and use the `contextElement` of a virtual one for the ancestor scroll listeners.
 */
export type FloatingAnchor = HTMLElement | VirtualElement | null;

/**
 * A zero-size anchor at a viewport point, for panels that follow the pointer
 * instead of an element — a context menu at the cursor, a toolbar at a text
 * selection.
 *
 * `contextElement` should be the surface the point was measured on: without it
 * `autoUpdate` has no node whose scroll ancestors it can watch, so the panel
 * would not track a scrolling container.
 *
 * Coordinates are viewport-relative (`clientX`/`clientY`) and positioning uses
 * the `fixed` strategy, so the panel stays where the pointer was — which is what
 * a native context menu does.
 *
 * Because the rect has no size, `--trigger-width` / `--trigger-height` resolve to
 * `0px` on the panel. Everything else (`flip`, `shift`, `size`, the
 * `--available-*` custom properties and `--transform-origin`) works unchanged,
 * which is the whole reason to go through the positioning code rather than assigning
 * `left`/`top` by hand.
 */
export function createPointAnchor(
	x: number,
	y: number,
	contextElement?: Element | null
): VirtualElement {
	return {
		getBoundingClientRect: () => new DOMRect(x, y, 0, 0),
		...(contextElement ? { contextElement } : {})
	};
}

function isVirtualAnchor(anchor: FloatingAnchor): anchor is VirtualElement {
	return anchor !== null && !(anchor instanceof Element);
}

/**
 * Placement options for floating elements.
 * Follows the specification with logical 'start'/'end' values.
 */
export type Placement =
	| 'bottom'
	| 'bottom-start'
	| 'bottom-end'
	| 'top'
	| 'top-start'
	| 'top-end'
	| 'left'
	| 'left-start'
	| 'left-end'
	| 'right'
	| 'right-start'
	| 'right-end';

/**
 * Extended placement type that includes human-readable variants.
 */
export type ExtendedPlacement =
	| Placement
	| 'bottom left'
	| 'bottom right'
	| 'top left'
	| 'top right'
	| 'left top'
	| 'left bottom'
	| 'right top'
	| 'right bottom'
	| 'start'
	| 'start top'
	| 'start bottom'
	| 'end'
	| 'end top'
	| 'end bottom';

/**
 * Options for the floating element positioning.
 */
export type FloatingOptions = {
	/**
	 * Offset along the main axis from the anchor. A function gives it for each placement, together
	 * with an offset along the edge of the anchor.
	 */
	offset?: Offset;
	/** A step that runs before the others, for a component with its own rule for the placement. */
	firstStep?: Step;
	/** The position against the anchor element. */
	placement?: ExtendedPlacement;
	/** Moves the panel to the opposite side when the space is not sufficient. */
	shouldFlip?: boolean;
	/** The element that gives the limits of the position. */
	boundaryElement?: Element | null;
	/**
	 * Minimum gap kept between the floating element and the boundary edges, in
	 * pixels. Without it the panel sits flush against the viewport edge, which on
	 * a phone reads as clipped content; it also caps `--available-width/height`
	 * so a panel that shrinks to fit still leaves the gutter visible.
	 */
	collisionPadding?: number;
	/**
	 * An arrow element inside the floating element. The action moves it along the edge that faces
	 * the anchor, with `left` or `top`, and it writes the side in `data-placement`. The offset from
	 * that edge is for the CSS of the arrow.
	 */
	arrow?: HTMLElement | null;
	/**
	 * The inline style of the element, from `layerStyle`. A new value replaces all the inline
	 * styles, and the action then writes its own ones again before the paint.
	 */
	style?: string;
	/** Callback when position is updated. */
	onPositionUpdate?: (x: number, y: number, placement: Placement) => void;
};

/**
 * Runs a step with the height that the content needs. The `size` step of an earlier pass limited
 * the panel to the space of its side, and a measure would take that limit for the height of
 * the panel: a panel that grew would stay on its side, squashed, and never flip. Only a panel
 * that is as tall as its limit can have more content, so the others read nothing more. It
 * reads the limit of an earlier pass: after the `size` step wrote its own, the height is right.
 */
function withContentHeight(step: Step, limit: () => number): Step {
	return (state) => {
		const { floating, rects } = state;
		// The part that scrolls is the panel, or a part with its own use of the limit.
		const part =
			rects.floating.height >= limit() &&
			(floating.querySelector<HTMLElement>('[style*="--available-height"]') ?? floating);
		// Not the height of the part: a list in a panel with padding or a border is shorter than it.
		const extra = part ? part.scrollHeight - part.clientHeight : 0;
		rects.floating.height += extra;
		const result = step(state);
		rects.floating.height -= extra;
		return result;
	};
}

/** Viewport gutter applied when no `collisionPadding` is given. */
const DEFAULT_COLLISION_PADDING = 8;

/**
 * Converts extended placement syntax to a placement.
 */
function normalizeExtendedPlacement(placement: ExtendedPlacement): Placement {
	const mappings: Record<string, Placement> = {
		bottom: 'bottom',
		'bottom-start': 'bottom-start',
		'bottom-end': 'bottom-end',
		'bottom left': 'bottom-start',
		'bottom right': 'bottom-end',
		top: 'top',
		'top-start': 'top-start',
		'top-end': 'top-end',
		'top left': 'top-start',
		'top right': 'top-end',
		left: 'left',
		'left-start': 'left-start',
		'left-end': 'left-end',
		'left top': 'left-start',
		'left bottom': 'left-end',
		right: 'right',
		'right-start': 'right-start',
		'right-end': 'right-end',
		'right top': 'right-start',
		'right bottom': 'right-end',
		start: 'left',
		'start top': 'left-start',
		'start bottom': 'left-end',
		end: 'right',
		'end top': 'right-start',
		'end bottom': 'right-end'
	};

	return mappings[placement] || 'bottom';
}

/**
 * Calculates the transform origin based on the final placement.
 * Used for animations that should originate from the anchor point.
 * In a right-to-left panel, `start` is the right edge of a `top` or `bottom` placement.
 */
function getTransformOrigin(placement: Placement, rtl: boolean): string {
	const [side, align] = placement.split('-') as [string, string | undefined];

	const sideMap: Record<string, string> = {
		top: 'bottom',
		bottom: 'top',
		left: 'right',
		right: 'left'
	};

	const alignMap: Record<string, string> = {
		start: rtl ? 'right' : 'left',
		end: rtl ? 'left' : 'right'
	};

	const vertical = side === 'top' || side === 'bottom';
	const oppositeSide = sideMap[side] || 'top';

	if (vertical) {
		const horizontalAlign = align ? alignMap[align] || 'center' : 'center';
		return `${horizontalAlign} ${oppositeSide}`;
	} else {
		const verticalAlign = align ? (align === 'start' ? 'top' : 'bottom') : 'center';
		return `${oppositeSide} ${verticalAlign}`;
	}
}

/**
 * Snaps a coordinate to the device pixel grid. A fractional position paints differently while
 * an enter animation keeps the panel on its own compositor layer than once it is painted with
 * the page, so the panel jumped a pixel when the animation ended.
 */
function roundToDevicePixel(value: number): number {
	const ratio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
	return Math.round(value * ratio) / ratio;
}

/**
 * Creates a Svelte action for positioning a floating element relative to an anchor.
 *
 * Exposes CSS custom properties on the floating element:
 * - `--trigger-width`: The trigger element's width
 * - `--trigger-height`: The trigger element's height
 * - `--available-width`: Available width between trigger and viewport edge
 * - `--available-height`: Available height between trigger and viewport edge
 * - `--transform-origin`: Coordinates for animations (e.g., "center top")
 */
export function createFloating(anchorElement: FloatingAnchor, options: FloatingOptions = {}) {
	// Thin wrapper over `floating` — the previous standalone implementation had
	// drifted (it was missing `strategy: 'fixed'`, mispositioning portalled content).
	return function action(floatingElement: HTMLElement) {
		return floating(floatingElement, { anchor: anchorElement, ...options });
	};
}

/**
 * Simple Svelte action for floating positioning.
 * Use when you just need positioning without complex state management.
 *
 * Exposes CSS custom properties on the floating element:
 * - `--trigger-width`: The trigger element's width
 * - `--trigger-height`: The trigger element's height
 * - `--available-width`: Available width between trigger and viewport edge
 * - `--available-height`: Available height between trigger and viewport edge
 * - `--transform-origin`: Coordinates for animations (e.g., "center top")
 */
export function floating(
	floatingElement: HTMLElement,
	options: { anchor: FloatingAnchor } & FloatingOptions
) {
	// Kept mutable so `updatePosition` always reads the CURRENT anchor/options.
	// The previous version closed over the initial values: reactive changes to
	// placement/offset/boundary were silently ignored, and after an anchor swap
	// autoUpdate observed the new element while positioning kept measuring the
	// old one. It also returned `undefined` when the anchor was null at mount,
	// so Svelte never called `update` and a late-arriving anchor (trigger ref
	// bound a tick later) left the panel unpositioned forever.
	let currentOptions = options;
	let cleanup: (() => void) | null = null;
	// Whether the `size` step wrote `overflow-y` (see below), so that only that value is removed.
	let ownsOverflow = false;
	// The `style` option of the last pass, and the limits of the size that it has.
	let seenStyle: string | undefined;
	let ownLimits = ['', ''];

	/** Reads the limits in a new inline style, and takes away what would move or stretch the panel. */
	function readStyle() {
		if (currentOptions.style === seenStyle) return;
		seenStyle = currentOptions.style;
		const { style } = floatingElement;
		ownsOverflow = false;
		ownLimits = [style.maxWidth, style.maxHeight];
		// Not only in `layerStyle`: this one also wins against `!important`.
		style.position = 'fixed';
		style.right = style.bottom = 'auto';
	}

	/**
	 * Writes the limit of the application and the one of the space together. `min()` takes no
	 * keyword, such as `max-content`: the browser then keeps the first write, the space.
	 */
	function limitSize(name: 'maxWidth' | 'maxHeight', own: string, available: number) {
		const { style } = floatingElement;
		style[name] = `${available}px`;
		if (own) style[name] = `min(${own}, ${available}px)`;
	}

	function buildSteps() {
		const offset = currentOptions.offset ?? 8;
		const shouldFlip = currentOptions.shouldFlip ?? true;
		const boundary = currentOptions.boundaryElement || null;
		const padding = currentOptions.collisionPadding ?? DEFAULT_COLLISION_PADDING;

		// The limit that an earlier pass wrote. The `size` step of this pass ends its use (NaN).
		let limit = parseFloat(floatingElement.style.getPropertyValue('--available-height')) - 1;

		return [
			...(currentOptions.firstStep ? [currentOptions.firstStep] : []),
			offsetStep(offset),
			...(shouldFlip ? [withContentHeight(flip({ boundary, padding }), () => limit)] : []),
			// The main axis of `shift` is the one running ALONG the placement edge, and its
			// cross axis is off by default. For `top`/`bottom` that main axis is x, so a
			// dropdown too wide for the viewport is pulled back into view. For
			// `left`/`right` it is y — nothing pulls it back horizontally, so a panel
			// that fits on neither side stays wherever the placement put it, which for
			// `left-*` means off the left edge entirely.
			//
			// Submenus are exactly that case: they open `right-start` and flip to
			// `left-start`, and on a narrow viewport neither side has room. Enabled only
			// for the horizontal placements, because on `top`/`bottom` the cross axis is
			// vertical and shifting there would slide a dropdown over its own trigger —
			// which `flip` already handles better. `limitShift` keeps the panel from
			// sliding so far that it detaches from its anchor.
			shift({
				boundary,
				padding,
				crossAxis: (placement) => placement.startsWith('left') || placement.startsWith('right'),
				limiter: limitShift
			}),
			// No boundary here: the available space is always the space that the ancestors
			// which clip the panel leave.
			size({
				padding,
				apply({ rects, availableWidth, availableHeight, placement, rtl }) {
					limit = NaN;
					const clampedAvailableWidth = Math.max(0, availableWidth);
					const clampedAvailableHeight = Math.max(0, availableHeight);
					const style = floatingElement.style;
					style.setProperty('--trigger-width', `${rects.reference.width}px`);
					style.setProperty('--trigger-height', `${rects.reference.height}px`);
					style.setProperty('--available-width', `${clampedAvailableWidth}px`);
					style.setProperty('--available-height', `${clampedAvailableHeight}px`);
					style.setProperty('--transform-origin', getTransformOrigin(placement, rtl));
					limitSize('maxWidth', ownLimits[0], clampedAvailableWidth);
					limitSize('maxHeight', ownLimits[1], clampedAvailableHeight);
					// A panel that does not fit in the room it has must scroll. Without it, the content
					// goes out of the box, over the trigger, for example the calendar of a date picker
					// on a phone that is turned on its side. The measure is only made for a panel that
					// is near its limit, and the value is the one of this step: a panel that has its
					// own `overflow` keeps it.
					if (rects.floating.height + 1 >= clampedAvailableHeight || ownsOverflow) {
						// An arrow that sticks out under the box adds to `scrollHeight`, but it is not
						// content: it must not start a scroll for a panel that fits.
						const arrowElement = currentOptions.arrow;
						const arrowOverhang = arrowElement
							? Math.max(
									0,
									arrowElement.getBoundingClientRect().bottom -
										floatingElement.getBoundingClientRect().bottom
								)
							: 0;
						const spills =
							floatingElement.scrollHeight - arrowOverhang > clampedAvailableHeight + 1;
						if (spills && style.overflowY === '' && !ownsOverflow) {
							const own = getComputedStyle(floatingElement).overflowY;
							if (own === 'visible') {
								style.overflowY = 'auto';
								ownsOverflow = true;
							}
						} else if (!spills && ownsOverflow) {
							style.overflowY = '';
							ownsOverflow = false;
						}
					}
				}
			}),
			...(currentOptions.arrow ? [arrowStep(currentOptions.arrow)] : [])
		];
	}

	function applyArrowPosition(
		arrowElement: HTMLElement,
		data: { x?: number; y?: number } | undefined,
		finalPlacement: Placement
	) {
		const side = finalPlacement.split('-')[0];
		arrowElement.dataset.placement = side;
		arrowElement.style.left = data?.x !== undefined ? `${roundToDevicePixel(data.x)}px` : '';
		arrowElement.style.top = data?.y !== undefined ? `${roundToDevicePixel(data.y)}px` : '';
	}

	function updatePosition() {
		const anchor = currentOptions.anchor;
		if (!anchor || !floatingElement) return;
		// An anchor that left the page, or that is hidden, has no place to measure. A panel that
		// outlives it, such as a toast, keeps the one that it has.
		if (floatingElement.style.left && anchor.getClientRects?.().length === 0) return;
		readStyle();

		const {
			x,
			y,
			placement: finalPlacement,
			arrow
		} = computePosition(
			anchor,
			floatingElement,
			normalizeExtendedPlacement(currentOptions.placement || 'bottom'),
			buildSteps()
		);

		floatingElement.style.left = `${roundToDevicePixel(x)}px`;
		floatingElement.style.top = `${roundToDevicePixel(y)}px`;

		if (currentOptions.arrow) {
			applyArrowPosition(currentOptions.arrow, arrow, finalPlacement);
		}

		currentOptions.onPositionUpdate?.(x, y, finalPlacement);
	}

	// The position is computed in a microtask: all the changes that Svelte makes in one
	// flush are in the DOM before the measurement, and the requests of one flush give one
	// computation.
	let queued = false;
	let destroyed = false;
	function requestUpdate() {
		if (queued) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			if (!destroyed) updatePosition();
		});
	}

	function stop() {
		cleanup?.();
		cleanup = null;
	}

	function start() {
		stop();
		const anchor = currentOptions.anchor;
		if (!anchor) return;
		cleanup = autoUpdate(anchor, floatingElement, requestUpdate);
	}

	start();

	return {
		update(newOptions: { anchor: FloatingAnchor } & FloatingOptions) {
			const anchorChanged = newOptions.anchor !== currentOptions.anchor;
			// Two virtual anchors on the same context element are two points on one surface: a
			// panel that follows the pointer makes one per move. The listeners of `autoUpdate`
			// are on the context element, thus they stay, and only the position runs again.
			const sameSurface =
				anchorChanged &&
				isVirtualAnchor(newOptions.anchor) &&
				isVirtualAnchor(currentOptions.anchor) &&
				newOptions.anchor.contextElement !== undefined &&
				newOptions.anchor.contextElement === currentOptions.anchor.contextElement;
			currentOptions = newOptions;

			if (anchorChanged && !(sameSurface && cleanup)) {
				// Re-subscribe autoUpdate to the new anchor (or stop when it's gone).
				start();
			} else if (cleanup) {
				// Same anchor, new placement/offset/boundary/arrow: reposition immediately.
				requestUpdate();
			}
		},
		destroy() {
			destroyed = true;
			stop();
		}
	};
}
