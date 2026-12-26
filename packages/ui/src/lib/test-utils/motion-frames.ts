/** Waits for the next animation frame. A read after it sees the animations at that frame. */
export const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** Calls `read` on each animation frame for `ms` milliseconds, and returns what it read. */
export async function sampleFrames<T>(ms: number, read: () => T): Promise<T[]> {
	const samples: T[] = [];
	const start = performance.now();
	while (performance.now() - start < ms) {
		await nextFrame();
		samples.push(read());
	}
	return samples;
}

export type HeightSample = { at: number; height: number };

/**
 * Reads a height on each animation frame for `ms` milliseconds. The first sample is the start:
 * the height at the call, before the frame that follows.
 */
export async function sampleHeight(ms: number, read: () => number): Promise<HeightSample[]> {
	const samples: HeightSample[] = [{ at: performance.now(), height: read() }];
	const start = performance.now();
	while (performance.now() - start < ms) {
		// The time of the frame, and not the time of the read: an animation has the height of the
		// frame, and a read that comes late on a slow machine would show a speed that is too low.
		const at = await nextFrame();
		samples.push({ at, height: read() });
	}
	return samples;
}

/**
 * Expects a height that turned around: it goes in `direction` from its start, with no jump and
 * no wait. `speed` is the speed of the transition in pixels per millisecond, and `frame` the
 * distance of one frame. The limits follow the time between two samples, so a late frame does
 * not fail them.
 *
 * `lag` is the count of frames that can still go the old way before the turn: 0 for a CSS
 * transition, which turns in the frame of the change.
 */
export function expectTurn(
	samples: HeightSample[],
	direction: 'up' | 'down',
	speed: number,
	frame: number,
	lag = 0
): void {
	const sign = direction === 'up' ? 1 : -1;
	const detail = JSON.stringify(samples.map((sample) => sample.height));
	if (samples.length < lag + 4) throw new Error(`expectTurn: too few frames: ${detail}`);
	for (let index = 1; index < samples.length; index++) {
		const moved = samples[index].height - samples[index - 1].height;
		const most = speed * (samples[index].at - samples[index - 1].at) + frame;
		// No jump: to the full size, to 0, or to any place the time does not explain.
		if (Math.abs(moved) > most) {
			throw new Error(
				`expectTurn: jump of ${moved}px at frame ${index} (limit ${most}): ${detail}`
			);
		}
		// No wait: after `lag` frames, each frame goes the new way.
		if (index > lag && moved * sign <= 0) {
			throw new Error(`expectTurn: frame ${index} does not go ${direction}: ${detail}`);
		}
	}
}

/** Waits on animation frames until `done` returns true, for `timeout` milliseconds at most. */
export async function framesUntil(done: () => boolean, timeout = 2000): Promise<void> {
	const start = performance.now();
	while (!done()) {
		if (performance.now() - start > timeout) throw new Error('framesUntil: timed out');
		await nextFrame();
	}
}

/**
 * Adds a height transition for a collapsible panel, with a content of a fixed height.
 * `heights` gives the height of the content for each selector of a panel. Returns the function
 * that removes the styles.
 */
export function installHeightTransition(
	name: 'collapsible' | 'accordion',
	duration: number,
	easing: string,
	heights: Record<string, number>
): () => void {
	const style = document.createElement('style');
	style.textContent = `
		/* The margins of a heading collapse through a hidden panel, and not through a panel in
		   motion: the height of the list would change with the count of panels shown. */
		[data-${name}-header] {
			margin: 0;
		}
		[data-${name}-panel] {
			height: var(--${name}-panel-height);
			overflow: hidden;
			transition: height ${duration}ms ${easing};
		}
		[data-${name}-panel][data-starting-style],
		[data-${name}-panel][data-ending-style] {
			height: 0;
		}
		${Object.entries(heights)
			.map(
				([selector, height]) =>
					`${selector} > [data-${name}-panel-content] { height: ${height}px; }`
			)
			.join('\n')}
	`;
	document.head.append(style);
	return () => style.remove();
}

export type HeightAnimation = { animation: Animation; duration: number; from: number; to: number };

/**
 * The height animation of a transition on the element that goes `up` or `down`, or
 * `undefined`. A transition makes one keyframe for each frame, so a dummy animation with no
 * keyframes (the delay) does not count.
 */
export function heightAnimation(
	element: Element | null | undefined,
	direction: 'up' | 'down'
): HeightAnimation | undefined {
	for (const animation of element?.getAnimations() ?? []) {
		const effect = animation.effect as KeyframeEffect | null;
		const heights = effect?.getKeyframes().map((keyframe) => parseFloat(String(keyframe.height)));
		const duration = Number(effect?.getTiming().duration);
		if (!heights || heights.length < 2 || !(duration > 0)) continue;
		const [from, to] = [heights[0], heights.at(-1)!];
		if (direction === 'up' ? to > from : to < from) return { animation, duration, from, to };
	}
	return undefined;
}

/** Waits on animation frames until `find` gives a value. */
export async function framesFor<T>(find: () => T | undefined, timeout = 2000): Promise<T> {
	let found: T | undefined;
	await framesUntil(() => (found = find()) !== undefined, timeout);
	return found as T;
}

/**
 * Pauses the animation at a part of its time (from 0 to 1). The height is then the height of
 * that time, on any machine: a test that waits for a frame to reach it depends on the speed of
 * the machine.
 */
export function seekAnimation(animation: Animation, part: number): void {
	animation.pause();
	animation.currentTime = Number(animation.effect!.getTiming().duration) * part;
}
