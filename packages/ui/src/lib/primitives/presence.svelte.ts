/**
 * Presence machine for enter/exit animations.
 *
 * Overlay-style components (popover/menu/dialog panels and backdrops) keep their node mounted
 * across the exit animation: `isMounted` outlives the `open` signal by one exit, and the
 * enter/exit phases end when the tracked element's CSS motion actually finishes (via
 * `watchMotionEnd`). An exit with no motion, such as under prefers-reduced-motion, ends before the
 * browser paints.
 *
 * Two pairs of states come from it. `isStarting` and `isExiting` are for a CSS transition: the
 * start values for the first painted frame, and the end values through the exit. `isEntering` and
 * `isExiting` are for a keyframe animation, which runs while its state is on.
 *
 * Must be called during component initialization — it wires its own `$effect`s, so the machine
 * starts on mount and tears down (canceling any in-flight motion tracker) on destroy.
 */

import { tick, untrack } from 'svelte';
import { getMotionTime, hasEnterMotion, watchMotionEnd } from './motion.js';
import { releaseBeforeRemoval } from './page-release.js';

export type PresenceOptions = {
	/**
	 * Initial `isMounted` value. Defaults to `false` (the node mounts — and animates in — on the
	 * first effect run). Pass the current open state to render immediately on first paint without
	 * an enter phase (e.g. a dialog portal created while already open).
	 */
	initiallyMounted?: boolean;
	/**
	 * Runs at the start of every evaluation of the open branch, before `isMounted`/`isEntering`
	 * flip — so `presence.isMounted` still reads the previous value inside the hook. Fires on each
	 * re-evaluation while open; callers needing once-per-open-cycle semantics keep their own guard
	 * (e.g. a pushed layer id, or `!presence.isMounted`).
	 */
	onOpen?: () => void;
	/**
	 * Runs at the start of every evaluation of the closed branch, before the exit state updates.
	 * Used for teardown that must happen as soon as the close begins (e.g. popping a layer off the
	 * stack while the exit animation still plays). Must be idempotent.
	 */
	onClose?: () => void;
	/**
	 * While true, the node stays after the end of its exit, as that exit left it: a layer around
	 * it still leaves, and takes it. `isExiting` stays true. Must read reactive state.
	 */
	isHeld?: () => boolean;
};

export type Presence = {
	/** Whether the node should be in the DOM (true through the whole exit animation). */
	readonly isMounted: boolean;
	/**
	 * Whether the element shows the values that its enter starts from. True for the first painted
	 * frame only, and never for a node that opens again in the middle of its exit: that one turns
	 * back from where it is.
	 */
	readonly isStarting: boolean;
	/** Whether the enter animation is currently playing. */
	readonly isEntering: boolean;
	/** Whether the exit animation is currently playing. */
	readonly isExiting: boolean;
};

type Phase = 'enter' | 'turn-back' | 'exit';

/**
 * Keeps the last frame of the keyframe animations of the element. Without it a node that stays
 * after its exit shows again as it was before that exit.
 */
function keepLastFrame(element: HTMLElement) {
	for (const animation of element.getAnimations?.() ?? []) {
		if ('animationName' in animation) animation.effect?.updateTiming({ fill: 'both' });
	}
}

/**
 * Follows a phase of the element: calls `release` when its start values can go, and `done` when
 * the motion of the phase ends. Returns a function that cancels it.
 *
 * Only an `enter` has start values. A `turn-back` is an open in the middle of an exit: the element
 * goes back from where it is, in the same frame.
 */
export function trackPhase(
	element: HTMLElement,
	phase: Phase,
	release: () => void,
	done: () => void,
	isHeld?: () => boolean
): () => void {
	let live = true;
	let frame: number | undefined;
	let stop: (() => void) | undefined;

	function watch() {
		stop = watchMotionEnd(element, done);
	}

	async function follow() {
		// The effect that starts a phase runs before its state is in the DOM. After the tick the
		// styles tell whether something moves, still before the browser paints.
		await tick();
		if (!live) return;
		const isMotionDeclared = getMotionTime(element) > 0;
		if (phase === 'exit') {
			// With no motion, the exit ends here. A frame more would show the node that goes next to
			// the one that takes its place, and the page around them would jump.
			if (isMotionDeclared) {
				if (isHeld?.()) keepLastFrame(element);
				frame = requestAnimationFrame(watch);
			} else done();
		} else if (isMotionDeclared && hasEnterMotion(element, phase === 'turn-back') === false) {
			// The enter started no motion: a transition is written on `isEntering`, and it waits for
			// that state to go. It goes now, so the transition runs.
			done();
		} else watch();
	}

	if (phase === 'enter') {
		frame = requestAnimationFrame(() => {
			// A transition runs from the last values that the browser computed. This read computes
			// the start values, so they can go in the frame that paints them.
			const isMotionDeclared = getMotionTime(element) > 0;
			release();
			// With no motion, the enter state goes in the same update, for one style pass and not two.
			if (isMotionDeclared) void follow();
			else done();
		});
	} else void follow();

	return () => {
		live = false;
		if (frame !== undefined) cancelAnimationFrame(frame);
		stop?.();
	};
}

/**
 * Creates a presence machine driven by `getOpen`, timing enter/exit phases from `getElement`'s
 * computed CSS motion. Both getters are read inside effects, so they must read reactive state.
 *
 * If the exit phase starts while `getElement()` is null (nothing to measure — e.g. a portal whose
 * motion target never registered), the exit resolves immediately instead of staying mounted
 * forever.
 */
export function createPresence(
	getOpen: () => boolean,
	getElement: () => HTMLElement | null | undefined,
	options: PresenceOptions = {}
): Presence {
	let isMounted = $state.raw(options.initiallyMounted ?? false);
	// A node that is in the DOM from the first render, such as a toast, must paint its first frame
	// in the enter state. The effect below runs after the mount, and a layout read in between
	// (a measure, a floating position) would fix the final styles first: the enter would then
	// play backwards before it plays forwards. So the enter state starts here, at creation.
	let isStarting = $state.raw(!options.initiallyMounted && untrack(getOpen));
	let phase = $state.raw<Phase | undefined>(untrack(() => isStarting) ? 'enter' : undefined);
	/** The exit ended, and the node waits for the layer around it. */
	let isWaiting = $state.raw(false);

	// Mount on open; flip to the exit phase on close while staying mounted for the animation.
	$effect(() => {
		if (getOpen()) {
			isWaiting = false;
			options.onOpen?.();
			if (!isMounted || phase === 'exit') {
				isStarting = !isMounted;
				phase = isMounted ? 'turn-back' : 'enter';
			}
			isMounted = true;
			return;
		}

		options.onClose?.();
		isStarting = false;
		phase = isMounted ? 'exit' : undefined;
	});

	// End the active phase once the element's motion finishes — unmounting after exit. The
	// teardown cancels the tracker, also when the owning component is destroyed.
	$effect(() => {
		const element = getElement();
		if (!isMounted || !phase) return;

		function done() {
			if (phase === 'exit') {
				if (options.isHeld?.()) {
					isWaiting = true;
					return;
				}
				// An exit can end before the page is back, such as one with no motion.
				if (element) releaseBeforeRemoval(element);
				isMounted = false;
			}
			phase = undefined;
		}

		if (element) {
			return trackPhase(
				element,
				phase,
				() => {
					isStarting = false;
				},
				done,
				options.isHeld
			);
		}
		// Without an element there is no motion to measure — resolve the exit
		// immediately so the node doesn't stay mounted forever.
		if (phase === 'exit') done();
	});

	// The layer around the node opened again and the node did not: its exit ends now.
	$effect(() => {
		if (!isWaiting || options.isHeld?.()) return;
		isWaiting = false;
		isMounted = false;
		phase = undefined;
	});

	return {
		get isMounted() {
			return isMounted;
		},
		get isStarting() {
			return isStarting;
		},
		get isEntering() {
			return phase === 'enter' || phase === 'turn-back';
		},
		get isExiting() {
			return phase === 'exit';
		}
	};
}
