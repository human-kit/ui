/**
 * The scroll snap of a box that scrolls under a drag. The scroll near an edge goes in small steps,
 * and a mandatory snap takes each step back. Thus the snap is off from the start of the drag to its
 * end, and the box then glides to a place of its snap: the browser alone would jump there.
 */

const PROPERTY = 'scroll-snap-type';
/**
 * The frames that a glide has to arrive. Frames, and not a time: a page that is busy with the drop
 * must not end it before it starts. Not all browsers have `scrollend`.
 */
const GLIDE_FRAMES = 60;

/** The inline value of your own, and the glide that runs. */
type Saved = { value: string; priority: string; stopGlide?: () => void };

const suspended = new WeakMap<HTMLElement, Saved>();

/** The content that stays in sight after the drag, and the headers that cover the start and the end. */
export type SnapRest = { keep?: Element | null; left?: number; right?: number };

/** Turns the snap of a box off. Returns the function that gives it back, or nothing without a snap. */
export function suspendSnap(box: HTMLElement): ((rest?: SnapRest) => void) | undefined {
	const view = box.ownerDocument.defaultView ?? window;
	const jump = (place: ScrollToOptions) => box.scrollTo({ ...place, behavior: 'instant' });
	const at = () => ({ left: box.scrollLeft, top: box.scrollTop });
	let saved = suspended.get(box);
	const gliding = !!saved?.stopGlide;
	if (saved?.stopGlide) {
		// A new drag during the glide of the one before: the box stays where it is now.
		saved.stopGlide();
		saved.stopGlide = undefined;
		jump(at());
	} else if (!saved) {
		if (view.getComputedStyle(box).scrollSnapType === 'none') return;
		saved = {
			value: box.style.getPropertyValue(PROPERTY),
			priority: box.style.getPropertyPriority(PROPERTY)
		};
		suspended.set(box, saved);
	}
	const own = saved;
	// A class of yours can have `!important`.
	const off = () => box.style.setProperty(PROPERTY, 'none', 'important');
	// A new value of the `style` attribute, such as a new height of the headers, takes the snap back
	// before its time. This runs before the next layout, thus the box does not move.
	const watch = new view.MutationObserver(() => {
		const value = box.style.getPropertyValue(PROPERTY);
		if (value === 'none') return;
		own.value = value;
		own.priority = box.style.getPropertyPriority(PROPERTY);
		off();
	});
	function hold() {
		off();
		watch.observe(box, { attributeFilter: ['style'] });
	}
	hold();
	const before = at();

	function giveBack() {
		watch.disconnect();
		suspended.delete(box);
		// A value that your code wrote just now stays.
		if (box.style.getPropertyValue(PROPERTY) !== 'none') return;
		if (own.value) box.style.setProperty(PROPERTY, own.value, own.priority);
		else box.style.removeProperty(PROPERTY);
	}

	return ({ keep, left = 0, right = 0 } = {}) => {
		const from = at();
		// Nothing scrolled: the box is still at a place of its snap. A drag that stopped a glide did
		// not start at one.
		if (!gliding && from.left === before.left && from.top === before.top) return giveBack();

		const port = box.getBoundingClientRect().left + box.clientLeft;
		const [min, max] = [port + left, port + box.clientWidth - right];
		const place = keep?.getBoundingClientRect();

		// With the snap on, the browser puts each scroll on a place of the snap, before any paint.
		giveBack();
		const rest = at();
		if (place) {
			const shows = (scroll: number) => {
				const moved = scroll - from.left;
				const seen = Math.min(max, place.right - moved) - Math.max(min, place.left - moved);
				return seen > Math.min(place.width, max - min) - 1;
			};
			// The nearest place can hide the content. Then try the places that show each of its sides,
			// the shorter way first.
			if (!shows(rest.left)) {
				const sides = [place.left - min, place.right - max];
				for (const side of sides.sort((a, b) => Math.abs(a) - Math.abs(b))) {
					jump({ left: from.left + side, top: rest.top });
					if (shows(box.scrollLeft)) {
						rest.left = box.scrollLeft;
						break;
					}
				}
			}
		}
		if (rest.left === from.left && rest.top === from.top) return jump(rest);

		suspended.set(box, own);
		hold();
		jump(from);
		let frames = 0;
		let frame = view.requestAnimationFrame(function step() {
			const there =
				Math.abs(box.scrollLeft - rest.left) < 1 && Math.abs(box.scrollTop - rest.top) < 1;
			if (!there && ++frames < GLIDE_FRAMES) {
				frame = view.requestAnimationFrame(step);
				return;
			}
			own.stopGlide = undefined;
			giveBack();
		});
		own.stopGlide = () => {
			view.cancelAnimationFrame(frame);
			watch.disconnect();
		};
		const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
		box.scrollTo({ ...rest, behavior: still ? 'instant' : 'smooth' });
	};
}
