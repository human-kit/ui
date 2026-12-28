/**
 * The drag of a column header: with a mouse or a pen after a short distance, and with a finger after a long
 * press. Areas of the page, such as the header itself or the group panel, take the drop. Each grid has one of
 * these for all its modules, so one drag has one label and one target.
 */
export type DragItem = {
	/** The id of the column or of the header group. */
	id: string;
	/** `true` for a header group. */
	group: boolean;
};
export type DropZone = {
	/** The text that follows the pointer, when this area can take the item. */
	takes(item: DragItem): string | undefined;
	/** `true` when the pointer is on this area. It shows where the item goes. */
	move(item: DragItem, x: number, y: number): boolean;
	/** Removes what `move` shows. */
	leave(): void;
	drop(item: DragItem, x: number, y: number): void;
	start?(item: DragItem): void;
	end?(): void;
};

const MOUSE = 6,
	TOUCH = 350;
/** The header cells that start a drag: the columns and the header groups. */
const CELLS = '.hkg-head>.hkg-r>.hkg-c[data-column],[data-grid-colgroup]';
/** The parts of a header cell that have their own press. */
// The title of a column that sorts is a button: it can start a drag, and a press still sorts.
const OWN = '.hkg-rs,.hkg-cb,input,select,textarea,button:not(.hkg-st)';

export type DragHub = ReturnType<typeof make>;

const hubs = new WeakMap<object, DragHub>();

export function dragHubOf(owner: object): DragHub {
	let hub = hubs.get(owner);
	if (!hub) hubs.set(owner, (hub = make()));
	return hub;
}

function make() {
	const zones: DropZone[] = [];
	let users = 0;
	let ac: AbortController | undefined;
	let stop: (() => void) | undefined;
	/** A finger that drags a header must not scroll the page. */
	let holding = false;

	function press(root: HTMLElement, event: PointerEvent) {
		stop?.();
		if (!zones.length || event.button !== 0) return;
		const target = event.target as HTMLElement;
		const cell = target.closest<HTMLElement>(CELLS);
		if (!cell || cell.closest('.hkg') !== root) return;
		const own = target.closest(OWN);
		// A header group is itself no button, but a resize handle and a toggle are in it.
		if (own && cell.contains(own)) return;
		const group = cell.hasAttribute('data-grid-colgroup');
		const item: DragItem = {
			id: cell.getAttribute(group ? 'data-grid-colgroup' : 'data-column')!,
			group
		};
		const takers: DropZone[] = [];
		let label: string | undefined;
		for (const zone of zones) {
			const text = zone.takes(item);
			if (text === undefined) continue;
			takers.push(zone);
			label ??= text;
		}
		if (label === undefined) return;

		const doc = root.ownerDocument;
		const touch = event.pointerType === 'touch';
		let ghost: HTMLElement | undefined;
		let over: DropZone | undefined;
		let moved = false;
		let timer = 0;
		const on = new AbortController();
		const move = (x: number, y: number) => {
			ghost!.style.transform = `translate(${x + 12}px,${y + (touch ? -44 : 12)}px)`;
			const next = takers.find((zone) => zone.move(item, x, y));
			if (over !== next) over?.leave();
			over = next;
		};
		const lift = (x: number, y: number) => {
			clearTimeout(timer);
			ghost = doc.createElement('div');
			ghost.setAttribute('aria-hidden', 'true');
			ghost.setAttribute('data-grid-drag', '');
			ghost.textContent = label!;
			const font = getComputedStyle(cell);
			ghost.style.cssText =
				'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;padding:6px 12px;' +
				'border-radius:var(--hkg-radius,6px);border:1px solid color-mix(in srgb,CanvasText 25%,transparent);' +
				'background:Canvas;color:CanvasText;box-shadow:0 6px 16px rgb(0 0 0/.2);white-space:nowrap';
			ghost.style.font = font.font;
			ghost.style.colorScheme = font.colorScheme;
			doc.body.append(ghost);
			for (const zone of takers) zone.start?.(item);
			holding = true;
			move(x, y);
		};
		const end = () => {
			clearTimeout(timer);
			on.abort();
			ghost?.remove();
			over?.leave();
			if (ghost) for (const zone of takers) zone.end?.();
			ghost = over = stop = undefined;
			holding = false;
		};
		stop = end;
		/** The release after a drag is not a press of the header. */
		const hush = () => {
			const eat = (e: Event) => {
				e.stopPropagation();
				e.preventDefault();
			};
			doc.addEventListener('click', eat, true);
			setTimeout(() => doc.removeEventListener('click', eat, true));
		};
		const options = { signal: on.signal, capture: true };
		// A drag must not mark the text that the pointer goes over.
		doc.addEventListener('selectstart', (e) => e.preventDefault(), options);
		doc.addEventListener(
			'pointermove',
			(e) => {
				if (e.pointerId !== event.pointerId) return;
				const far = Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > MOUSE;
				if (far) moved = true;
				if (ghost) return move(e.clientX, e.clientY);
				// A finger that moves before the delay scrolls the grid.
				if (far) return touch ? end() : lift(e.clientX, e.clientY);
			},
			options
		);
		doc.addEventListener(
			'pointerup',
			(e) => {
				if (e.pointerId !== event.pointerId) return;
				if (ghost) {
					hush();
					// A long press without a move is not a drag: a menu can use it.
					if (touch && !moved && cell.hasAttribute('data-grid-draggable')) {
						const detail = { x: e.clientX, y: e.clientY };
						end();
						cell.dispatchEvent(new CustomEvent('hkg-hold', { bubbles: true, detail }));
						return;
					}
					over?.drop(item, e.clientX, e.clientY);
				}
				end();
			},
			options
		);
		doc.addEventListener('pointercancel', end, options);
		doc.addEventListener(
			'keydown',
			(e) => {
				if (e.key !== 'Escape' || !ghost) return;
				e.preventDefault();
				e.stopPropagation();
				hush();
				end();
			},
			options
		);
		if (touch) {
			timer = window.setTimeout(() => lift(event.clientX, event.clientY), TOUCH);
			doc.addEventListener('contextmenu', (e) => e.preventDefault(), options);
		}
	}

	return {
		/** `first`: this area takes a point before the others do. */
		zone(zone: DropZone, first = false) {
			if (first) zones.unshift(zone);
			else zones.push(zone);
			return () => {
				const at = zones.indexOf(zone);
				if (at >= 0) zones.splice(at, 1);
			};
		},
		/** Listens to the grid. The result stops it. */
		listen(root: HTMLElement) {
			if (!users++) {
				ac = new AbortController();
				const signal = ac.signal;
				// Only on the header: a listener that can stop a scroll makes each scroll below it slower.
				root
					.querySelector('[data-grid-header]')
					?.addEventListener('touchmove', (e) => holding && e.preventDefault(), {
						passive: false,
						signal
					});
				root.addEventListener('pointerdown', (event) => press(root, event), { signal });
			}
			let done = false;
			return () => {
				if (done) return;
				done = true;
				if (--users) return;
				stop?.();
				ac?.abort();
			};
		}
	};
}
