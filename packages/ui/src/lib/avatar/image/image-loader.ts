import type { AvatarStatus } from '../root/context.js';

type Listener = (status: AvatarStatus) => void;

type Load = {
	image: HTMLImageElement;
	status: AvatarStatus;
	listeners: Set<Listener>;
};

// The loads in flight, by source and request options, while an avatar waits on them.
const loads = new Map<string, Load>();

/**
 * Runs `callback` in the next animation frame: the frame that shows its changes, whether they
 * are made there or in a task before it. A load that settles while the page renders (a page of
 * avatars that all wait on one image) swapped every fallback for its image in a task of its own,
 * between the paint of the page and anything else the page had queued. In the frame, the swap is
 * done with the rendering it waits for. A page that is not on the screen gets no frames: there, or
 * when the frame does not come, it runs after a short wait instead.
 */
function beforeNextPaint(callback: () => void) {
	if (typeof requestAnimationFrame !== 'function' || document.visibilityState !== 'visible') {
		callback();
		return;
	}
	let frame = 0;
	const run = () => {
		cancelAnimationFrame(frame);
		clearTimeout(timer);
		callback();
	};
	frame = requestAnimationFrame(run);
	const timer = setTimeout(run, 100);
}

/**
 * Loads an image off the screen, and tells `listener` when it loads or fails. Avatars of the same
 * image share one load: a page of comments by the same few people, or of default pictures, makes
 * one request per image and one update for all of its avatars, not one per avatar.
 *
 * It answers the status now (`loaded` for an image already decoded, as from the cache), and a
 * function that stops listening. A load goes away once it settles, or with its last listener: a
 * later avatar asks again, and gets `loaded` at once for an image that the browser still holds,
 * or tries a failed image again. Nothing global then holds the avatars: a load that kept its
 * listeners after it settled kept every avatar of the page, and the effects that each one runs,
 * in memory for as long as the page lived.
 */
export function loadImage(
	src: string,
	crossOrigin: string | null | undefined,
	referrerPolicy: string | null | undefined,
	listener: Listener
): { status: AvatarStatus; stop: () => void } {
	const key = `${crossOrigin ?? ''}\u0000${referrerPolicy ?? ''}\u0000${src}`;
	let load = loads.get(key);
	if (!load) {
		// The same request the `<img>` makes, thus the browser serves the `<img>` from its cache.
		const image = new Image();
		if (crossOrigin != null) image.crossOrigin = crossOrigin;
		if (referrerPolicy) image.referrerPolicy = referrerPolicy as ReferrerPolicy;
		const created: Load = { image, status: 'loading', listeners: new Set() };
		const settle = (status: AvatarStatus) => {
			image.onload = image.onerror = null;
			// An avatar that comes before the frame gets the status at once, and no fallback.
			created.status = status;
			beforeNextPaint(() => {
				const listeners = [...created.listeners];
				created.listeners.clear();
				if (loads.get(key) === created) loads.delete(key);
				for (const notify of listeners) notify(status);
			});
		};
		image.onload = () => settle('loaded');
		image.onerror = () => settle('error');
		image.src = src;
		// An image from the cache is complete at once: no `loading` frame for the fallback.
		if (image.complete && image.naturalWidth > 0) created.status = 'loaded';
		loads.set(key, (load = created));
	}
	const current = load;
	current.listeners.add(listener);
	return {
		status: current.status,
		stop() {
			current.listeners.delete(listener);
			if (current.listeners.size > 0 || loads.get(key) !== current) return;
			current.image.onload = null;
			current.image.onerror = null;
			loads.delete(key);
		}
	};
}
