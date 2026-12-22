// The automatic updates: the action of the library must move its panel on each event that
// moved the panel of the action that used `@floating-ui/dom`, to the same place, and it
// must leave no listener and no observer behind.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { floating } from '../../../primitives/floating.js';
import { el, type Options } from './harness.js';
import { legacyFloating } from './legacy-floating.js';

type Handle = { update(options: Options): void; destroy(): void };
type Action = (element: HTMLElement, options: Options) => Handle;

const PANEL = 'position:fixed;box-sizing:border-box;width:140px;height:60px;';

let host: HTMLElement;
let handles: Handle[] = [];

/** One panel for each action, against the same anchor. */
function pair(options: Options, parent: Node = host) {
	const legacy = el('div', PANEL, parent);
	const current = el('div', PANEL, parent);
	handles.push((legacyFloating as Action)(legacy, options), (floating as Action)(current, options));
	return { legacy, current };
}

const where = (panel: HTMLElement) => `${panel.style.left} ${panel.style.top}`;

/** Waits until the two panels are at the same place, and not at `before`. */
async function moved(panels: { legacy: HTMLElement; current: HTMLElement }, before?: string) {
	await vi.waitFor(
		() => {
			expect(where(panels.legacy)).not.toBe(' ');
			if (before !== undefined) expect(where(panels.legacy)).not.toBe(before);
			expect(where(panels.current)).toBe(where(panels.legacy));
		},
		{ timeout: 4000, interval: 16 }
	);
	return where(panels.current);
}

function scene() {
	const scroller = el(
		'div',
		'position:absolute;left:120px;top:140px;width:420px;height:300px;overflow:auto;',
		host
	);
	const content = el('div', 'position:relative;width:1200px;height:1200px;', scroller);
	const anchor = el(
		'button',
		'position:absolute;left:150px;top:160px;width:90px;height:30px;padding:0;border:0;',
		content
	);
	return { scroller, content, anchor };
}

describe('floating automatic updates parity', () => {
	beforeAll(async () => {
		await page.viewport(1024, 768);
	});

	afterAll(async () => {
		await page.viewport(414, 896);
	});

	afterEach(async () => {
		for (const handle of handles) handle.destroy();
		handles = [];
		host?.remove();
		window.scrollTo(0, 0);
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	function mount() {
		host = el('div', '', document.body);
		return scene();
	}

	it('follows the scroll of an ancestor of the anchor', async () => {
		const { scroller, anchor } = mount();
		const panels = pair({ anchor, placement: 'bottom-start' });
		const start = await moved(panels);
		scroller.scrollTop = 70;
		const afterY = await moved(panels, start);
		scroller.scrollLeft = 45;
		await moved(panels, afterY);
	});

	it('follows the scroll of the page', async () => {
		const { anchor } = mount();
		el('div', 'height:3000px;', host);
		const panels = pair({ anchor, placement: 'right' });
		const start = await moved(panels);
		window.scrollTo(0, 90);
		await moved(panels, start);
	});

	it('follows the scroll of an ancestor of the panel', async () => {
		const { scroller, content, anchor } = mount();
		// A transform makes the scroll container the containing block of the fixed panels.
		scroller.style.transform = 'translateZ(0)';
		const panels = pair({ anchor, placement: 'top' }, content);
		const start = await moved(panels);
		scroller.scrollTop = 60;
		// The panel is in the scrolled content: a new position keeps it against the anchor.
		await vi.waitFor(() => expect(where(panels.current)).toBe(where(panels.legacy)));
		expect(start).not.toBe(' ');
	});

	it('gives a new position when the window changes its size', async () => {
		const { anchor } = mount();
		// Against the right edge of the viewport: a narrower viewport has no room on that side.
		const edge = el(
			'button',
			'position:fixed;right:150px;top:300px;width:60px;height:30px;padding:0;border:0;',
			host
		);
		anchor.remove();
		const panels = pair({ anchor: edge, placement: 'right' });
		const start = await moved(panels);
		await page.viewport(700, 600);
		try {
			await moved(panels, start);
		} finally {
			await page.viewport(1024, 768);
		}
	});

	it('gives a new position when the anchor changes its size', async () => {
		const { anchor } = mount();
		const panels = pair({ anchor, placement: 'bottom' });
		const start = await moved(panels);
		anchor.style.width = '260px';
		anchor.style.height = '75px';
		await moved(panels, start);
	});

	it('gives a new position when the panel changes its size', async () => {
		const { anchor } = mount();
		const panels = pair({ anchor, placement: 'top' });
		const start = await moved(panels);
		panels.legacy.style.height = '111px';
		panels.current.style.height = '111px';
		const taller = await moved(panels, start);
		panels.legacy.style.width = '233px';
		panels.current.style.width = '233px';
		await moved(panels, taller);
	});

	it('gives a new position when the layout moves the anchor', async () => {
		const { scroller, anchor } = mount();
		scroller.style.position = 'relative';
		scroller.style.left = '0';
		scroller.style.top = '0';
		const spacer = el('div', 'height:0px;', host);
		host.insertBefore(spacer, scroller);
		const panels = pair({ anchor, placement: 'bottom' });
		const start = await moved(panels);
		// No scroll and no resize: only the place of the anchor changes.
		spacer.style.height = '48px';
		const lower = await moved(panels, start);
		spacer.style.height = '13px';
		const higher = await moved(panels, lower);
		spacer.style.width = '10px';
		spacer.style.height = '130px';
		await moved(panels, higher);
	});

	it('follows a virtual anchor through its context element', async () => {
		const { scroller, anchor } = mount();
		const virtual = {
			contextElement: anchor,
			getBoundingClientRect: () => {
				const rect = anchor.getBoundingClientRect();
				return new DOMRect(rect.left + 10, rect.top + 5, 0, rect.height);
			}
		};
		const panels = pair({ anchor: virtual, placement: 'bottom-start' });
		const start = await moved(panels);
		scroller.scrollTop = 55;
		await moved(panels, start);
	});

	it('moves to a new anchor, and stops when the anchor goes away', async () => {
		const { content, anchor } = mount();
		const other = el(
			'button',
			'position:absolute;left:20px;top:40px;width:50px;height:20px;padding:0;border:0;',
			content
		);
		const panels = pair({ anchor, placement: 'bottom' });
		const start = await moved(panels);
		for (const handle of handles) handle.update({ anchor: other, placement: 'bottom' });
		const second = await moved(panels, start);
		for (const handle of handles) handle.update({ anchor: other, placement: 'right', offset: 20 });
		const third = await moved(panels, second);
		for (const handle of handles) handle.update({ anchor: null });
		other.style.left = '200px';
		await new Promise((resolve) => setTimeout(resolve, 150));
		expect(where(panels.current)).toBe(third);
		expect(where(panels.legacy)).toBe(third);
	});

	/** A same-origin iframe in a scroll container, with an anchor in a scroll container in it. */
	function framedScene() {
		host = el('div', '', document.body);
		const outer = el(
			'div',
			'position:absolute;left:40px;top:50px;width:560px;height:380px;overflow:auto;',
			host
		);
		const tall = el('div', 'position:relative;width:1200px;height:1200px;', outer);
		const iframe = el(
			'iframe',
			'position:absolute;left:30px;top:20px;width:460px;height:330px;border:3px solid;',
			tall
		);
		const inner = iframe.contentDocument!;
		el('div', 'width:10px;height:1500px;', inner.body);
		const scroller = el(
			'div',
			'position:absolute;left:20px;top:30px;width:380px;height:240px;overflow:auto;',
			inner.body
		);
		const content = el('div', 'position:relative;width:900px;height:900px;', scroller);
		const anchor = el(
			'button',
			'position:absolute;left:90px;top:120px;width:80px;height:24px;padding:0;border:0;',
			content
		);
		return { outer, iframe, inner, scroller, content, anchor };
	}

	it('follows an anchor in an iframe, from a panel in the page', async () => {
		const { outer, inner, scroller, anchor } = framedScene();
		const panels = pair({ anchor, placement: 'bottom' });
		let place = await moved(panels);
		scroller.scrollTop = 40;
		place = await moved(panels, place);
		inner.defaultView!.scrollTo(0, 35);
		place = await moved(panels, place);
		outer.scrollTop = 25;
		place = await moved(panels, place);
		anchor.style.width = '150px';
		await moved(panels, place);
	});

	it('follows an anchor in an iframe, from a panel in the same iframe', async () => {
		const { inner, scroller, anchor } = framedScene();
		const panels = pair({ anchor, placement: 'right' }, inner.body);
		let place = await moved(panels);
		scroller.scrollTop = 40;
		place = await moved(panels, place);
		anchor.style.height = '90px';
		place = await moved(panels, place);
		scroller.style.top = '64px';
		await moved(panels, place);
	});

	it('listens to the frames that contain the anchor, and removes the listeners', async () => {
		const { outer, inner, anchor } = framedScene();
		const added = new Map<EventTarget, number>();
		const targets: EventTarget[] = [outer, inner.defaultView!, inner.defaultView!.visualViewport!];
		for (const target of targets) {
			const add = target.addEventListener.bind(target);
			const remove = target.removeEventListener.bind(target);
			added.set(target, 0);
			target.addEventListener = ((type: string, ...rest: [never]) => {
				if (type === 'scroll' || type === 'resize') added.set(target, added.get(target)! + 1);
				add(type, ...rest);
			}) as typeof target.addEventListener;
			target.removeEventListener = ((type: string, ...rest: [never]) => {
				if (type === 'scroll' || type === 'resize') added.set(target, added.get(target)! - 1);
				remove(type, ...rest);
			}) as typeof target.removeEventListener;
		}
		const panel = el('div', PANEL, inner.body);
		const handle = (floating as Action)(panel, { anchor, placement: 'top' });
		expect([...added.values()]).toEqual([2, 2, 2]);
		handle.destroy();
		expect([...added.values()]).toEqual([0, 0, 0]);
	});

	it('calls `onPositionUpdate` one time for all the requests of one flush', async () => {
		const { anchor } = mount();
		const panel = el('div', PANEL, host);
		const calls: string[] = [];
		const options = (placement: Options['placement']): Options => ({
			anchor,
			placement,
			onPositionUpdate: (_x, _y, final) => calls.push(final)
		});
		const handle = (floating as Action)(panel, options('top'));
		handle.update(options('right'));
		handle.update(options('bottom'));
		handle.update(options('bottom-start'));
		expect(calls).toEqual([]);
		await Promise.resolve();
		expect(calls).toEqual(['bottom-start']);
		// The observers report the first sizes one time after the layout. Nothing changed since.
		await new Promise((resolve) => setTimeout(resolve, 120));
		const settled = calls.length;
		window.dispatchEvent(new Event('resize'));
		window.dispatchEvent(new Event('scroll'));
		handle.update(options('top'));
		await Promise.resolve();
		expect(calls.length).toBe(settled + 1);
		expect(calls.at(-1)).toBe('top');
		handle.destroy();
	});

	it('accepts an update and a destroy from inside `onPositionUpdate`', async () => {
		const { anchor } = mount();
		const panel = el('div', PANEL, host);
		const calls: string[] = [];
		const handle: Handle = (floating as Action)(panel, {
			anchor,
			placement: 'top',
			onPositionUpdate: (_x, _y, final) => {
				calls.push(final);
				handle.update({
					anchor,
					placement: 'left',
					onPositionUpdate: (_a, _b, next) => {
						calls.push(next);
						handle.destroy();
					}
				});
			}
		});
		await new Promise((resolve) => setTimeout(resolve, 120));
		expect(calls).toEqual(['top', 'left']);
	});

	it('does not throw for a panel in a fragment that is not in the document yet', async () => {
		const { anchor } = mount();
		const fragment = document.createDocumentFragment();
		const legacy = el('div', PANEL, fragment);
		const current = el('div', PANEL, fragment);
		handles.push(
			(legacyFloating as Action)(legacy, { anchor, placement: 'bottom' }),
			(floating as Action)(current, { anchor, placement: 'bottom' })
		);
		host.append(fragment);
		await moved({ legacy, current });
	});

	/** Counts the scroll and resize listeners and the observers that are active. */
	function instrument() {
		const listeners = new Map<string, EventTarget>();
		const names = new Map<EventTarget, string>();
		const key = (target: EventTarget, type: string, listener: unknown) => {
			if (!names.has(target)) {
				names.set(
					target,
					target === window
						? 'window'
						: target === window.visualViewport
							? 'visualViewport'
							: `element ${(target as Element).id}`
				);
			}
			return `${names.get(target)}:${type}:${ids.get(listener as object) ?? ids.set(listener as object, ids.size).get(listener as object)}`;
		};
		const ids = new Map<object, number>();
		// The test runner gives the window its own `addEventListener`, thus the window needs
		// its own spy.
		for (const owner of [EventTarget.prototype, window] as EventTarget[]) {
			const add = owner.addEventListener;
			const remove = owner.removeEventListener;
			vi.spyOn(owner, 'addEventListener').mockImplementation(function (
				this: EventTarget,
				type: string,
				listener: EventListenerOrEventListenerObject | null,
				options?: boolean | AddEventListenerOptions
			) {
				const target = this ?? window;
				if ((type === 'scroll' || type === 'resize') && listener)
					listeners.set(key(target, type, listener), target);
				return add.call(target, type, listener, options);
			});
			vi.spyOn(owner, 'removeEventListener').mockImplementation(function (
				this: EventTarget,
				type: string,
				listener: EventListenerOrEventListenerObject | null,
				options?: boolean | EventListenerOptions
			) {
				const target = this ?? window;
				if ((type === 'scroll' || type === 'resize') && listener)
					listeners.delete(key(target, type, listener));
				return remove.call(target, type, listener, options);
			});
		}

		const observers = { resize: new Set<object>(), intersection: new Set<object>() };
		const created = { resize: 0, intersection: 0 };
		const NativeResize = ResizeObserver;
		const NativeIntersection = IntersectionObserver;
		vi.stubGlobal(
			'ResizeObserver',
			class extends NativeResize {
				observe(target: Element, options?: ResizeObserverOptions) {
					if (!observers.resize.has(this)) created.resize++;
					observers.resize.add(this);
					super.observe(target, options);
				}
				disconnect() {
					observers.resize.delete(this);
					super.disconnect();
				}
			}
		);
		vi.stubGlobal(
			'IntersectionObserver',
			class extends NativeIntersection {
				observe(target: Element) {
					created.intersection++;
					observers.intersection.add(this);
					super.observe(target);
				}
				disconnect() {
					observers.intersection.delete(this);
					super.disconnect();
				}
			}
		);
		const frames = new Set<number>();
		const request = window.requestAnimationFrame.bind(window);
		const cancel = window.cancelAnimationFrame.bind(window);
		vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
			const id = request((time) => {
				frames.delete(id);
				callback(time);
			});
			frames.add(id);
			return id;
		});
		vi.stubGlobal('cancelAnimationFrame', (id: number) => {
			frames.delete(id);
			cancel(id);
		});

		return {
			observers,
			created,
			frames,
			/** The targets and the types that have a listener, without the listener itself. */
			targets: () => [...listeners.keys()].map((entry) => entry.replace(/:\d+$/, '')).sort(),
			count: () => listeners.size
		};
	}

	/** Runs one action through each kind of update, then destroys it. */
	async function lifecycle(action: Action) {
		const { scroller, content, anchor } = mount();
		scroller.id = 'scroller';
		const outer = el('div', 'overflow:hidden;', host);
		outer.id = 'outer';
		outer.appendChild(scroller);
		scroller.style.position = 'relative';
		const spacer = el('div', 'height:0;', host);
		host.insertBefore(spacer, outer);
		const probe = instrument();

		const panel = el('div', PANEL, host);
		const update = vi.fn();
		const handle = action(panel, { anchor, placement: 'bottom', onPositionUpdate: update });
		await vi.waitFor(() => expect(update).toHaveBeenCalled());
		const active = {
			targets: probe.targets(),
			resize: probe.observers.resize.size,
			intersection: probe.observers.intersection.size
		};

		// Each kind of update, so that the observers are made again some times.
		scroller.scrollTop = 30;
		spacer.style.height = '40px';
		await vi.waitFor(() => expect(probe.created.intersection).toBeGreaterThan(1), {
			timeout: 4000
		});
		anchor.style.width = '180px';
		const calls = update.mock.calls.length;
		await vi.waitFor(() => expect(update.mock.calls.length).toBeGreaterThan(calls));

		// A second anchor, then the first again: the listeners move with the anchor.
		const other = el(
			'button',
			'position:absolute;left:5px;top:5px;width:40px;height:20px;',
			content
		);
		handle.update({ anchor: other, placement: 'bottom', onPositionUpdate: update });
		handle.update({ anchor, placement: 'bottom', onPositionUpdate: update });
		await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
		const again = probe.targets();

		// The anchor changes its size immediately before the end: a frame can be pending.
		anchor.style.width = '120px';
		await new Promise((resolve) => setTimeout(resolve, 0));
		handle.destroy();
		const left = {
			listeners: probe.count(),
			resize: probe.observers.resize.size,
			intersection: probe.observers.intersection.size
		};

		// Nothing calls the action after its end.
		const end = update.mock.calls.length;
		scroller.scrollTop = 90;
		spacer.style.height = '5px';
		anchor.style.width = '70px';
		window.dispatchEvent(new Event('resize'));
		await new Promise((resolve) => setTimeout(resolve, 200));
		const late = update.mock.calls.length - end;

		const frames = probe.frames.size;
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		host.remove();
		return { active, again, left, late, frames };
	}

	it('listens to the same targets, and removes each listener and observer at the end', async () => {
		const legacy = await lifecycle(legacyFloating as Action);
		const current = await lifecycle(floating as Action);

		// The scroll containers of the anchor and of the panel, the window and its visual viewport.
		expect(current.active.targets).toEqual(legacy.active.targets);
		expect(current.active.targets).toContain('element scroller:scroll');
		expect(current.active.targets).toContain('element outer:scroll');
		expect(current.active.targets).toContain('window:resize');
		expect(current.active.targets).toContain('visualViewport:scroll');
		expect(current.again).toEqual(legacy.again);
		expect(current.active.resize).toBe(1);
		expect(current.active.intersection).toBe(1);
		expect(current.active.resize).toBe(legacy.active.resize);
		expect(current.active.intersection).toBe(legacy.active.intersection);

		expect(current.left).toEqual({ listeners: 0, resize: 0, intersection: 0 });
		expect(legacy.left).toEqual({ listeners: 0, resize: 0, intersection: 0 });
		expect(current.late).toBe(0);
		// The library cancels the frame that it asked for. The old action left it to run.
		expect(current.frames).toBe(0);
	});

	it('leaves nothing after many panels open and close', async () => {
		const { anchor } = mount();
		const probe = instrument();
		for (let round = 0; round < 25; round++) {
			const panel = el('div', PANEL, host);
			const handle = (floating as Action)(panel, { anchor, placement: 'top' });
			if (round % 3 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
			if (round % 5 === 0) anchor.style.height = `${30 + round}px`;
			if (round % 4 === 0) await new Promise((resolve) => requestAnimationFrame(resolve));
			handle.destroy();
			panel.remove();
		}
		expect(probe.count()).toBe(0);
		expect(probe.observers.resize.size).toBe(0);
		expect(probe.observers.intersection.size).toBe(0);
		expect(probe.frames.size).toBe(0);
	});
});
