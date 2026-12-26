import { followPress } from '../../primitives/press.js';

export type WheelScrollBehavior = 'smooth' | 'instant';

export type WheelScrollApi = {
	/** Scrolls to the item of a value that is already chosen: the scroll itself chooses none. */
	scrollToIndex: (index: number, behavior?: WheelScrollBehavior) => void;
	destroy: () => void;
};

export type WheelScrollSample = {
	time: number;
	scrollTop: number;
};

/** Window (ms) used to measure the scroll velocity right before pointer release. */
export const RELEASE_VELOCITY_WINDOW_MS = 100;

/** Minimum |velocity| (px/ms) considered a flick that will produce native momentum. */
export const RELEASE_VELOCITY_THRESHOLD = 0.05;

/**
 * Computes the scroll velocity (px/ms, signed) over the trailing
 * `windowMs` before `now` from a chronological list of scroll samples.
 *
 * Returns `0` when there is no recent movement (no samples, or the newest
 * sample is older than the window). When the samples inside the window share
 * the same timestamp but the position moved, the velocity is `±Infinity` —
 * treated as a flick by callers.
 */
export function getPointerReleaseVelocity(
	samples: readonly WheelScrollSample[],
	now: number,
	windowMs: number = RELEASE_VELOCITY_WINDOW_MS
): number {
	if (samples.length === 0) return 0;

	const newest = samples[samples.length - 1];
	if (now - newest.time > windowMs) return 0;

	// Find the oldest sample inside the window, then include the sample just
	// before it (when available) so short windows still get a usable baseline.
	let referenceIndex = samples.length - 1;
	while (referenceIndex > 0 && now - samples[referenceIndex - 1].time <= windowMs) {
		referenceIndex -= 1;
	}
	if (referenceIndex > 0) {
		referenceIndex -= 1;
	}

	const reference = samples[referenceIndex];
	const distance = newest.scrollTop - reference.scrollTop;
	const elapsed = newest.time - reference.time;

	if (elapsed <= 0) {
		if (distance === 0) return 0;
		return distance > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
	}

	return distance / elapsed;
}

/**
 * Manages scroll-based item selection for a wheel column.
 *
 * All snapping is handled in JavaScript (no CSS `scroll-snap-type`).
 * After scrolling settles (either short inactivity in `scroll` events
 * or browser `scrollend`), we find the nearest centered item and run
 * a fast 120 ms ease-out animation to align it.
 */
export function useWheelScroll(
	container: HTMLElement,
	onSnap: (centeredIndex: number) => number | null | void
): WheelScrollApi {
	let scrollEndTimer: ReturnType<typeof setTimeout> | null = null;
	let silentScrollTimer: ReturnType<typeof setTimeout> | null = null;
	let snapRafId: number | null = null;
	let releaseSnapRafId: number | null = null;
	let instantReleaseRafId: number | null = null;
	let isSnapping = false;
	let isSilentScroll = false;
	let silentScrollTarget: number | null = null;
	let isPointerInteracting = false;
	let hasPendingPointerReleaseSnap = false;
	const velocitySamples: WheelScrollSample[] = [];
	const supportsScrollEnd = 'onscrollend' in window;
	const supportsPointerEvents = 'onpointerdown' in window;
	const wheelDebugWindow = window as Window & { __HK_CLOCK_WHEEL_DEBUG__?: boolean };

	let lastScrollAt = 0;
	let gestureStartAt = 0;
	let scrollEventsInGesture = 0;
	let currentGestureId = 0;

	function isDebugEnabled(): boolean {
		return (
			wheelDebugWindow.__HK_CLOCK_WHEEL_DEBUG__ === true || container.dataset.wheelDebug === 'true'
		);
	}

	function debugLog(event: string, details?: Record<string, unknown>) {
		if (!isDebugEnabled()) return;
		const timestamp = Number(performance.now().toFixed(1));
		console.info('[Clock.WheelDebug]', {
			event,
			t: timestamp,
			gestureId: currentGestureId,
			supportsScrollEnd,
			...details
		});
	}

	function clearSilentScroll() {
		isSilentScroll = false;
		silentScrollTarget = null;
		if (silentScrollTimer) {
			clearTimeout(silentScrollTimer);
			silentScrollTimer = null;
		}
	}

	function startSilentScroll(target: number) {
		clearSilentScroll();
		isSilentScroll = true;
		silentScrollTarget = target;
		const settle = () => {
			// A slow scroll still moves: the item that it passes is not the value.
			if (performance.now() - lastScrollAt < 120) {
				silentScrollTimer = setTimeout(settle, 120);
				return;
			}
			clearSilentScroll();
			if (Math.abs(container.scrollTop - target) >= 2) animateSnapTo(target);
		};
		silentScrollTimer = setTimeout(settle, 600);
	}

	function recordVelocitySample(now: number) {
		velocitySamples.push({ time: now, scrollTop: container.scrollTop });
		// Keep the buffer small: drop samples that can no longer act as a
		// baseline for the release-velocity window.
		while (
			velocitySamples.length > 2 &&
			now - velocitySamples[1].time > RELEASE_VELOCITY_WINDOW_MS
		) {
			velocitySamples.shift();
		}
	}

	function getItemElements(): HTMLElement[] {
		const taggedItems = Array.from(container.querySelectorAll<HTMLElement>('[data-wheel-item]'));
		if (taggedItems.length > 0) return taggedItems;

		return Array.from(container.children).filter((child): child is HTMLElement => {
			if (!(child instanceof HTMLElement)) return false;
			if (child.matches('[data-wheel-spacer], [data-wheel-highlight], [role="status"], .sr-only')) {
				return false;
			}
			return true;
		});
	}

	function getCenteredIndex(): number {
		const items = getItemElements();
		if (items.length === 0) return -1;

		const centerLine = container.scrollTop + container.clientHeight / 2;
		let closestIndex = -1;
		let closestDistance = Number.POSITIVE_INFINITY;

		for (let index = 0; index < items.length; index += 1) {
			const item = items[index];
			const itemCenter = item.offsetTop + item.offsetHeight / 2;
			const distance = Math.abs(itemCenter - centerLine);
			if (distance < closestDistance) {
				closestDistance = distance;
				closestIndex = index;
			}
		}

		return closestIndex;
	}

	/* ── snap animation ─────────────────────────────────────────────── */

	function cancelSnap() {
		if (snapRafId !== null) {
			cancelAnimationFrame(snapRafId);
			snapRafId = null;
		}
		if (releaseSnapRafId !== null) {
			cancelAnimationFrame(releaseSnapRafId);
			releaseSnapRafId = null;
		}
		if (instantReleaseRafId !== null) {
			cancelAnimationFrame(instantReleaseRafId);
			instantReleaseRafId = null;
		}
		isSnapping = false;
	}

	/**
	 * Run a 120 ms ease-out-cubic animation from the current scrollTop to
	 * `target`.  During the animation `isSnapping` is true so incoming
	 * scroll / scrollend events are ignored.
	 */
	function animateSnapTo(target: number) {
		cancelSnap();

		const start = container.scrollTop;
		const distance = target - start;
		if (Math.abs(distance) < 1) return;

		isSnapping = true;
		const duration = 120;
		const t0 = performance.now();
		debugLog('snap-animation-start', {
			start: Number(start.toFixed(2)),
			target: Number(target.toFixed(2)),
			distance: Number(distance.toFixed(2)),
			durationMs: duration
		});

		function frame(now: number) {
			const elapsed = now - t0;
			const t = Math.min(elapsed / duration, 1);
			const eased = 1 - (1 - t) ** 3; // ease-out cubic
			container.scrollTop = start + distance * eased;

			if (t < 1) {
				snapRafId = requestAnimationFrame(frame);
			} else {
				snapRafId = null;
				debugLog('snap-animation-end', {
					elapsedMs: Number((performance.now() - t0).toFixed(1)),
					finalScrollTop: Number(container.scrollTop.toFixed(2))
				});
				// Keep the flag only until next frame so trailing animation
				// events are ignored without creating a visible dead-zone.
				releaseSnapRafId = requestAnimationFrame(() => {
					releaseSnapRafId = null;
					isSnapping = false;
				});
			}
		}

		snapRafId = requestAnimationFrame(frame);
	}

	/* ── scroll settle ──────────────────────────────────────────────── */

	/**
	 * Called when the user's scroll gesture has finished.
	 * 1. Identify the closest item to the viewport centre.
	 * 2. Emit `onSnap` so the consumer can update the selected value.
	 * 3. Animate to perfectly centre the item (120 ms).
	 */
	function snapToCenter(
		source: 'scrollend' | 'fallback-timeout' | 'inactivity-timeout' | 'pointer-release'
	) {
		if (isSnapping || isSilentScroll) return;

		const now = performance.now();
		const idleBeforeSnapMs = lastScrollAt > 0 ? now - lastScrollAt : null;
		debugLog('snap-evaluate', {
			source,
			idleBeforeSnapMs: idleBeforeSnapMs === null ? null : Number(idleBeforeSnapMs.toFixed(1)),
			scrollEventsInGesture
		});

		const centeredIndex = getCenteredIndex();
		if (centeredIndex < 0) return;

		const resolvedIndex = onSnap(centeredIndex);
		const snapIndex = typeof resolvedIndex === 'number' ? resolvedIndex : centeredIndex;
		if (!Number.isInteger(snapIndex) || snapIndex < 0) return;

		const items = getItemElements();
		const target = items[snapIndex];
		if (!target) return;

		const idealScrollTop = target.offsetTop - (container.clientHeight - target.offsetHeight) / 2;
		const clamped = Math.max(0, idealScrollTop);
		const diff = Math.abs(container.scrollTop - clamped);

		debugLog('snap-target', {
			centeredIndex,
			snapIndex,
			diffPx: Number(diff.toFixed(2)),
			currentScrollTop: Number(container.scrollTop.toFixed(2)),
			targetScrollTop: Number(clamped.toFixed(2))
		});

		scrollEventsInGesture = 0;

		if (diff >= 2) {
			animateSnapTo(clamped);
		}
	}

	/* ── event wiring ───────────────────────────────────────────────── */

	function clearScrollEndTimer() {
		if (scrollEndTimer) {
			clearTimeout(scrollEndTimer);
			scrollEndTimer = null;
		}
	}

	function handleScroll() {
		const now = performance.now();
		if (scrollEventsInGesture === 0) {
			currentGestureId += 1;
			gestureStartAt = now;
			debugLog('gesture-start', {
				scrollTop: Number(container.scrollTop.toFixed(2))
			});
		}
		scrollEventsInGesture += 1;
		lastScrollAt = now;

		if (isPointerInteracting) {
			recordVelocitySample(now);
		}

		if (isSnapping) {
			debugLog('scroll-ignored-while-snapping');
			return;
		}

		if (isSilentScroll) {
			debugLog('scroll-ignored-while-silent-scroll');
			return;
		}

		if (isPointerInteracting) {
			hasPendingPointerReleaseSnap = true;
			clearScrollEndTimer();
			debugLog('scroll-deferred-until-pointer-release');
			return;
		}

		// Always debounce by scroll inactivity so we don't rely solely on
		// potentially late `scrollend` dispatch.
		clearScrollEndTimer();
		scrollEndTimer = setTimeout(
			() => snapToCenter(supportsScrollEnd ? 'inactivity-timeout' : 'fallback-timeout'),
			120
		);
	}

	function handleScrollEnd() {
		const now = performance.now();
		if (isSnapping) {
			debugLog('scrollend-ignored-while-snapping');
			return;
		}

		if (isSilentScroll) {
			// A `scrollend` can arrive mid smooth-scroll (e.g. an interrupted or
			// re-targeted animation). Only lift the silent window once the scroll
			// actually reached the silent target; otherwise keep suppressing until
			// the real settle (or the silent-window timeout) happens.
			const reachedSilentTarget =
				silentScrollTarget === null || Math.abs(container.scrollTop - silentScrollTarget) < 2;
			if (reachedSilentTarget) {
				debugLog('scrollend-clears-silent-scroll');
				clearSilentScroll();
			} else {
				debugLog('scrollend-ignored-while-silent-scroll', {
					scrollTop: Number(container.scrollTop.toFixed(2)),
					silentScrollTarget: Number((silentScrollTarget ?? 0).toFixed(2))
				});
			}
			return;
		}

		debugLog('scrollend-received', {
			sinceLastScrollMs: lastScrollAt > 0 ? Number((now - lastScrollAt).toFixed(1)) : null,
			gestureDurationMs: gestureStartAt > 0 ? Number((now - gestureStartAt).toFixed(1)) : null,
			scrollEventsInGesture
		});

		clearScrollEndTimer();
		snapToCenter('scrollend');
	}

	function handlePointerDown(event: PointerEvent | MouseEvent) {
		if ('pointerType' in event && event.pointerType === 'mouse' && event.button !== 0) {
			return;
		}
		if (!('pointerType' in event) && event.button !== 0) {
			return;
		}
		// A finger that rests on the wheel holds it: a long press must not select its numbers.
		if ('pointerType' in event) followPress(event, () => {});
		clearSilentScroll();
		isPointerInteracting = true;
		hasPendingPointerReleaseSnap = false;
		velocitySamples.length = 0;
		// Baseline sample so a single scroll event before release still yields
		// a measurable displacement.
		recordVelocitySample(performance.now());
	}

	function handlePointerRelease() {
		if (!isPointerInteracting) return;
		isPointerInteracting = false;

		if (!hasPendingPointerReleaseSnap) return;
		hasPendingPointerReleaseSnap = false;
		clearScrollEndTimer();

		const releaseVelocity = getPointerReleaseVelocity(velocitySamples, performance.now());
		if (Math.abs(releaseVelocity) >= RELEASE_VELOCITY_THRESHOLD) {
			// The finger was still moving on release: snapping now would kill the
			// native momentum. Let the normal settle path (scroll inactivity /
			// scrollend) handle it; arm the inactivity fallback in case the
			// expected momentum never materializes.
			debugLog('pointer-release-deferred-to-momentum', {
				velocityPxPerMs: Number.isFinite(releaseVelocity)
					? Number(releaseVelocity.toFixed(3))
					: releaseVelocity
			});
			scrollEndTimer = setTimeout(
				() => snapToCenter(supportsScrollEnd ? 'inactivity-timeout' : 'fallback-timeout'),
				120
			);
			return;
		}

		snapToCenter('pointer-release');
	}

	container.addEventListener('scroll', handleScroll, { passive: true });
	// The user takes the wheel: from here its scroll chooses the value.
	container.addEventListener('wheel', clearSilentScroll, { passive: true });
	if (supportsPointerEvents) {
		container.addEventListener('pointerdown', handlePointerDown as EventListener, {
			passive: true
		});
		window.addEventListener('pointerup', handlePointerRelease, { passive: true });
		window.addEventListener('pointercancel', handlePointerRelease, { passive: true });
	} else {
		container.addEventListener('mousedown', handlePointerDown as EventListener);
		window.addEventListener('mouseup', handlePointerRelease);
	}
	if (supportsScrollEnd) {
		container.addEventListener('scrollend', handleScrollEnd as EventListener);
	}

	/* ── public API ─────────────────────────────────────────────────── */

	function scrollToIndex(index: number, behavior: WheelScrollBehavior = 'smooth') {
		cancelSnap();
		clearScrollEndTimer();

		clearSilentScroll();

		const items = getItemElements();
		if (index < 0 || index >= items.length) return;

		const target = items[index];
		const idealScrollTop = target.offsetTop - (container.clientHeight - target.offsetHeight) / 2;

		if (behavior === 'instant') {
			// Direct assignment – no animation.  Suppress the ensuing scrollend
			// so it doesn't trigger an unnecessary snapToCenter cycle.
			isSnapping = true;
			container.scrollTop = Math.max(0, idealScrollTop);
			instantReleaseRafId = requestAnimationFrame(() => {
				instantReleaseRafId = null;
				isSnapping = false;
			});
		} else {
			// Safari sends `scrollend` for a scroll that the next key interrupts, with the wheel between
			// two items. Without this, the wheel then took the item that it was passing.
			startSilentScroll(Math.max(0, idealScrollTop));
			container.scrollTo({
				top: Math.max(0, idealScrollTop),
				behavior: 'smooth'
			});
		}
	}

	return {
		scrollToIndex,
		destroy: () => {
			cancelSnap();
			clearScrollEndTimer();
			clearSilentScroll();
			container.removeEventListener('scroll', handleScroll);
			container.removeEventListener('wheel', clearSilentScroll);
			if (supportsPointerEvents) {
				container.removeEventListener('pointerdown', handlePointerDown as EventListener);
				window.removeEventListener('pointerup', handlePointerRelease);
				window.removeEventListener('pointercancel', handlePointerRelease);
			} else {
				container.removeEventListener('mousedown', handlePointerDown as EventListener);
				window.removeEventListener('mouseup', handlePointerRelease);
			}
			if (supportsScrollEnd) {
				container.removeEventListener('scrollend', handleScrollEnd as EventListener);
			}
		}
	};
}
