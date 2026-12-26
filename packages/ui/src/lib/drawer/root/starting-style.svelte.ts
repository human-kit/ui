import { getMotionTime } from '../../primitives/motion.js';

/**
 * "Starting style" flag for enter transitions.
 *
 * A CSS transition needs two values to interpolate between, and a node inserted
 * straight into its final state never gets the first one — it simply appears.
 *
 * The flag is `true` for the first painted frame, letting CSS say where the panel
 * comes FROM. It has to start `true` rather than being set in an effect: the
 * attribute must already be in the markup Svelte inserts, or the browser's first
 * paint has the final value and there is nothing to animate away from.
 *
 * Its own flag, and not `isStarting` of the presence: a drawer that is open from the
 * start slides in too, and the presence of such a drawer has no enter.
 */
export function createStartingStyle(getElement: () => HTMLElement | null | undefined): {
	readonly active: boolean;
} {
	let active = $state(true);

	$effect(() => {
		const element = getElement();
		if (!element) return;
		const frame = requestAnimationFrame(() => {
			// The read makes the browser compute the starting position. The transition runs from
			// it, so the flag can go before the paint of this frame.
			getMotionTime(element);
			active = false;
		});
		return () => cancelAnimationFrame(frame);
	});

	return {
		get active() {
			return active;
		}
	};
}
