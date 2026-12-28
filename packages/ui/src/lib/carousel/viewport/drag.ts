import {
	getReleaseVelocity,
	SWIPE_IGNORE_ATTRIBUTE,
	type SwipeSample
} from '../../primitives/swipe-gesture.js';
import type { CarouselState } from '../root/carousel-state.svelte.js';

const THRESHOLD = 4;
/** The controls that use a mouse drag themselves, and the parts of the page that opt out. */
const IGNORED =
	'input,textarea,select,[contenteditable=""],[contenteditable="true"],[draggable="true"],' +
	`[${SWIPE_IGNORE_ATTRIBUTE}]:not([data-carousel-viewport])`;

/**
 * Lets a mouse drag the slides. A finger and a pen do not come here: the browser scrolls for them.
 *
 * `swipeGesture` has the same steps for a panel, but it gives the gesture to a scroll container
 * that can still move, and the viewport is one. The velocity comes from there.
 */
export function mouseDrag(viewport: HTMLElement, carousel: CarouselState): () => void {
	let pointerId: number | null = null;
	let startX = 0;
	let startY = 0;
	/** The pixels of the pointer for one pixel of the scroll offset. */
	let scale = 1;
	let claimed = false;
	// The press stopped the slides: its click is not for the slide under it.
	let stopped = false;
	// The drag goes past an end of the slides. The rest of the app can use its moves, such as an outer
	// carousel, but it is still a drag: no click, and no drag of the browser, comes of it.
	let past = false;
	/** The side of that end, when the slides give way to the drag. */
	let side = 0;
	let samples: SwipeSample[] = [];
	let clickTimer: ReturnType<typeof setTimeout> | undefined;

	function stopClick(event: MouseEvent) {
		event.preventDefault();
		event.stopPropagation();
		clearClick();
	}
	function clearClick() {
		clearTimeout(clickTimer);
		window.removeEventListener('click', stopClick, true);
	}

	// Not `user-select: none` on the viewport: that gives new styles to each slide of the set, at the
	// start and at the end of the drag.
	function stopSelection(event: Event) {
		event.preventDefault();
	}

	function end(velocity = 0, event?: PointerEvent) {
		if (pointerId === null) return;
		if (claimed && viewport.hasPointerCapture(pointerId)) viewport.releasePointerCapture(pointerId);
		pointerId = null;
		claimed = false;
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', up);
		window.removeEventListener('pointercancel', cancel);
		window.removeEventListener('selectstart', stopSelection);
		carousel.release(velocity, event);
	}

	function down(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.button !== 0 || pointerId !== null) return;
		if (carousel.disabled || (event.target as Element).closest(IGNORED)) return;
		past = false;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		stopped = carousel.grab();
		// A `zoom` or a `scale` in the CSS of the page. The rest is the rounding of `offsetWidth`.
		const ratio = viewport.getBoundingClientRect().width / viewport.offsetWidth;
		scale = Math.abs(ratio - 1) > 0.01 ? ratio : 1;
		samples = [{ time: performance.now(), position: 0 }];
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', cancel);
		window.addEventListener('selectstart', stopSelection);
	}

	function claim(event: PointerEvent) {
		claimed = true;
		try {
			viewport.setPointerCapture(event.pointerId);
		} catch {
			// The pointer is not there any more. The listeners of the window work without it.
		}
		viewport.ownerDocument.getSelection()?.removeAllRanges();
		carousel.startDrag();
	}

	function move(event: PointerEvent) {
		if (event.pointerId !== pointerId) return;
		// The button is up already: the browser does not tell about a release out of its window.
		if (!(event.buttons & 1)) return up(event);
		const x = event.clientX - startX;
		const y = event.clientY - startY;
		const { vertical } = carousel;
		const main = vertical ? y : x;
		const cross = vertical ? x : y;
		// The slides go with the pointer: the scroll offset goes the other way.
		const distance = (carousel.rtl ? main : -main) / scale;
		if (past) {
			carousel.pull(Math.max(0, distance * side) * side);
			if (distance * side >= 0 || event.defaultPrevented) return;
			// Back through the start point: from here it is a drag of the slides. The press holds nothing
			// since the end, thus take them again.
			past = false;
			carousel.grab();
			claim(event);
		} else if (!claimed) {
			// A carousel in a slide took it: its listener runs first, because it got the press first.
			if (event.defaultPrevented) return end();
			if (Math.abs(main) < THRESHOLD && Math.abs(cross) < THRESHOLD) return;
			if (Math.abs(cross) > Math.abs(main)) return end();
			if (!carousel.canMove(distance)) {
				// Without slides on either side, there is nothing to drag.
				if (!carousel.canMove(-distance)) return end();
				past = true;
				// The press holds nothing: a movement that it stopped goes on.
				carousel.release();
				// An outer carousel on the same axis takes this drag, thus these slides stay.
				const outer = viewport.parentElement?.closest<HTMLElement>(
					'[data-carousel-viewport][data-hk-swipe-ignore]'
				);
				const taken = outer?.dataset.orientation === viewport.dataset.orientation;
				side = taken ? 0 : Math.sign(distance);
				startX = event.clientX;
				startY = event.clientY;
				return;
			}
			// The slides start from where they are, without the length of the threshold.
			startX = event.clientX;
			startY = event.clientY;
			event.preventDefault();
			return claim(event);
		}
		event.preventDefault();
		samples.push({ time: performance.now(), position: distance });
		if (samples.length > 20) samples.shift();
		carousel.drag(distance, event);
	}

	function up(event: PointerEvent) {
		if (event.pointerId !== pointerId) return;
		if (claimed || stopped || past) {
			clearClick();
			window.addEventListener('click', stopClick, true);
			// No click comes when the press started on a different element.
			clickTimer = setTimeout(clearClick);
		}
		end(claimed ? getReleaseVelocity(samples, performance.now()) : 0, event);
	}

	// The browser took the pointer, such as for a system gesture.
	function cancel(event: PointerEvent) {
		if (event.pointerId === pointerId) end();
	}

	// A link and an image have a drag of their own, which takes the pointer away.
	function dragstart(event: DragEvent) {
		if (pointerId !== null && !(event.target as Element).closest?.('[draggable="true"]')) {
			event.preventDefault();
		}
	}

	viewport.addEventListener('pointerdown', down);
	viewport.addEventListener('dragstart', dragstart);
	return () => {
		viewport.removeEventListener('pointerdown', down);
		viewport.removeEventListener('dragstart', dragstart);
		clearClick();
		end();
	};
}
