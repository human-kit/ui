/**
 * Motion helpers for presence (enter/exit) animations.
 *
 * Components that keep a node mounted across an exit animation need to know when that animation has
 * actually finished. Rather than hard-coding a duration, these helpers read the element's computed
 * CSS so timing follows whatever the consumer styled — including 0ms under prefers-reduced-motion.
 */

function parseTimeList(value: string): number[] {
	return value
		.split(',')
		.map((entry) => entry.trim())
		.filter(Boolean)
		.map((entry) => {
			if (entry.endsWith('ms')) return Number.parseFloat(entry);
			if (entry.endsWith('s')) return Number.parseFloat(entry) * 1000;
			return Number.parseFloat(entry) || 0;
		});
}

function getMaxTime(duration: string, delay: string): number {
	const durations = parseTimeList(duration);
	const delays = parseTimeList(delay);
	const length = Math.max(durations.length, delays.length);

	let maxTime = 0;
	for (let index = 0; index < length; index += 1) {
		const total =
			(durations[index] ?? durations[durations.length - 1] ?? 0) +
			(delays[index] ?? delays[delays.length - 1] ?? 0);
		maxTime = Math.max(maxTime, total);
	}

	return maxTime;
}

/** Total time (ms) the element's longest transition or animation will take, including delay. */
export function getMotionTime(element: HTMLElement): number {
	const styles = getComputedStyle(element);
	const transitionTime = getMaxTime(styles.transitionDuration, styles.transitionDelay);
	const animationTime = getMaxTime(styles.animationDuration, styles.animationDelay);
	return Math.max(transitionTime, animationTime);
}

/**
 * Whether the element still has a transition or an animation in progress, at one of its end events.
 *
 * It asks the element, not the clock. The clock starts in a frame callback, and the animation
 * started at the time of that frame, before the callback: when the frame ran late, the time measured
 * at the end event came out short of the duration, and the last end event was ignored. The motion
 * then finished on the fallback timer, 50ms late — long enough to show an exit animation without a
 * fill mode at full opacity again: an overlay that closes, opens and closes. Where the browser
 * cannot list the animations (none that Svelte supports), the timer ends the motion.
 */
function isStillMoving(element: HTMLElement): boolean {
	return element.getAnimations?.().some((animation) => animation.playState === 'running') ?? true;
}

/**
 * Calls `onComplete` when the motion that the element has now ends: in this call when it has none
 * (e.g. prefers-reduced-motion), else at the end event of the transition or of the animation. A
 * timer covers an end event that never comes. Returns a function that cancels it.
 */
export function watchMotionEnd(element: HTMLElement, onComplete: () => void): () => void {
	const total = element.isConnected ? getMotionTime(element) : 0;

	function finish() {
		cancel();
		onComplete();
	}

	function handleMotionEnd(event: Event) {
		// A multi-property transition (e.g. `opacity 150ms, transform 300ms`)
		// fires one end event per property; finishing on the first one cut the
		// motion short (overlays unmounted mid-exit). So an end event only
		// finishes once nothing else on the element still moves — the timeout
		// below still covers the case where the final event never fires.
		if (event.target === element && !isStillMoving(element)) finish();
	}

	const timer = window.setTimeout(finish, total + 50);
	function cancel() {
		window.clearTimeout(timer);
		element.removeEventListener('animationend', handleMotionEnd);
		element.removeEventListener('transitionend', handleMotionEnd);
	}

	element.addEventListener('animationend', handleMotionEnd);
	element.addEventListener('transitionend', handleMotionEnd);
	if (total <= 0) finish();
	return cancel;
}

/**
 * Whether the enter state of the element has a motion of its own to wait for: an animation of the
 * element, or a keyframe animation of its content (`[data-entering] .title { animation: … }`). A
 * transition of the element counts too, except with `turnsBack`. A motion that repeats without
 * end, such as a spinner, does not count.
 *
 * `undefined` in a browser that cannot list the animations.
 */
export function hasEnterMotion(element: HTMLElement, turnsBack: boolean): boolean | undefined {
	return element.getAnimations?.({ subtree: true }).some((animation) => {
		const effect = animation.effect as KeyframeEffect | null;
		return (
			('animationName' in animation ||
				(effect?.target === element && !(turnsBack && 'transitionProperty' in animation))) &&
			effect?.getComputedTiming().endTime !== Infinity
		);
	});
}
