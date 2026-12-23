// Checks of the positioning code against what the browser draws, not only against the library
// that it replaces. Each case puts a panel against an anchor in a part of the page that the
// browsers treat in their own ways (a containing block, a top layer, a scaled ancestor, a
// scrollbar on the left), runs the two actions, and measures where the panel is in the end.
// The measure gives the answer without the two libraries: with no offset and a panel that has
// room on each side, the edge of the panel touches the edge of the anchor.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { floating } from '../../../primitives/floating.js';
import { el, PLACEMENTS, type Options } from './harness.js';
import { legacyFloating } from './legacy-floating.js';

type Action = (
	element: HTMLElement,
	options: Options
) => { update(options: Options): void; destroy(): void };

type Setup = {
	anchor: HTMLElement;
	/** Where the panel goes. */
	parent: Node;
	panelStyle?: string;
	/** Runs when the panel is in the DOM. */
	ready?: (panel: HTMLElement) => void;
	cleanup?: () => void;
};

const PANEL = { width: 120, height: 80 };
// The browser draws at the pixels of the device. A coordinate off by more than this is wrong.
const TOLERANCE = 0.51;

let host: HTMLElement;
const cleanups: Array<() => void> = [];

/** Runs the action until its first position, and leaves the panel where it put it. */
async function settle(action: Action, panel: HTMLElement, options: Options) {
	let handle: ReturnType<Action> | undefined;
	const position = await new Promise<{ x: number; y: number; placement: string }>((resolve) => {
		handle = action(panel, {
			...options,
			onPositionUpdate: (x, y, placement) => resolve({ x, y, placement })
		});
	});
	handle?.destroy();
	return position;
}

/** How far the panel is from where the anchor and the placement say it must be. */
function deviation(anchor: Element, panel: Element, placement: string): number {
	const a = anchor.getBoundingClientRect();
	const p = panel.getBoundingClientRect();
	const [side, align] = placement.split('-');
	const rtl = getComputedStyle(panel).direction === 'rtl';
	const errors: number[] = [];
	if (side === 'bottom') errors.push(p.top - a.bottom);
	if (side === 'top') errors.push(p.bottom - a.top);
	if (side === 'right') errors.push(p.left - a.right);
	if (side === 'left') errors.push(p.right - a.left);
	if (side === 'top' || side === 'bottom') {
		if (!align) errors.push(p.left + p.width / 2 - (a.left + a.width / 2));
		else if ((align === 'start') !== rtl) errors.push(p.left - a.left);
		else errors.push(p.right - a.right);
	} else if (!align) errors.push(p.top + p.height / 2 - (a.top + a.height / 2));
	else if (align === 'start') errors.push(p.top - a.top);
	else errors.push(p.bottom - a.bottom);
	return Math.max(...errors.map(Math.abs));
}

const anchorBox = 'position:absolute;width:60px;height:30px;padding:0;border:0;margin:0;';

/** An anchor in the middle of a box of 520 by 420 pixels. */
function inBox(box: HTMLElement, scrollX = 0, scrollY = 0) {
	return el('button', `${anchorBox}left:${230 + scrollX}px;top:${195 + scrollY}px;`, box);
}

const setups: Record<string, () => Setup> = {
	plain: () => ({ anchor: el('button', `${anchorBox}left:450px;top:340px;`, host), parent: host }),

	'page scrolled on the two axes': () => {
		el('div', 'position:absolute;left:0;top:0;width:3000px;height:3000px;', host);
		window.scrollTo(600, 800);
		cleanups.push(() => window.scrollTo(0, 0));
		return {
			anchor: el('button', `${anchorBox}left:1050px;top:1140px;`, host),
			parent: host
		};
	},

	'scroll container, panel in <body>': () => {
		const scroller = el(
			'div',
			'position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:auto;',
			host
		);
		const content = el('div', 'position:relative;width:1500px;height:1500px;', scroller);
		scroller.scrollLeft = 300;
		scroller.scrollTop = 250;
		return { anchor: inBox(content, 300, 250), parent: host };
	},

	'scroll container, panel inside': () => {
		const scroller = el(
			'div',
			'position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:auto;border:3px solid;',
			host
		);
		const content = el('div', 'position:relative;width:1500px;height:1500px;', scroller);
		scroller.scrollLeft = 300;
		scroller.scrollTop = 250;
		return { anchor: inBox(content, 300, 250), parent: content };
	},

	'scroll container with a scrollbar': () => {
		const style = el('style', '', document.head);
		style.textContent = '.classic::-webkit-scrollbar{width:15px;height:15px}';
		cleanups.push(() => style.remove());
		const scroller = el(
			'div',
			'position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:scroll;',
			host
		);
		scroller.className = 'classic';
		const content = el('div', 'position:relative;width:1500px;height:1500px;', scroller);
		scroller.scrollLeft = 300;
		scroller.scrollTop = 250;
		return { anchor: inBox(content, 300, 250), parent: content };
	},

	'scaled ancestor, enlarged': () => {
		const box = el(
			'div',
			'position:absolute;left:200px;top:100px;width:520px;height:420px;transform:scale(1.25);transform-origin:0 0;border:4px solid;',
			host
		);
		return { anchor: inBox(box), parent: box };
	},

	'scaled ancestor, reduced, on each axis': () => {
		const box = el(
			'div',
			'position:absolute;left:300px;top:200px;width:520px;height:420px;transform:scale(0.75, 0.6);transform-origin:100% 100%;overflow:hidden;',
			host
		);
		return { anchor: inBox(box), parent: box };
	},

	'scaled ancestor with a scroll container': () => {
		const box = el(
			'div',
			'position:absolute;left:150px;top:100px;width:520px;height:420px;transform:scale(1.5);transform-origin:0 0;overflow:auto;',
			host
		);
		const content = el('div', 'position:relative;width:1200px;height:1200px;', box);
		box.scrollLeft = 100;
		box.scrollTop = 120;
		return { anchor: inBox(content, 100, 120), parent: content };
	},

	'zoom on an ancestor': () => {
		const box = el(
			'div',
			'position:absolute;left:100px;top:80px;width:520px;height:420px;zoom:1.5;',
			host
		);
		return { anchor: inBox(box), parent: box };
	},

	'right to left page': () => {
		host.dir = 'rtl';
		return { anchor: el('button', `${anchorBox}left:450px;top:340px;`, host), parent: host };
	},

	'right to left panel in a left to right page': () => ({
		anchor: el('button', `${anchorBox}left:450px;top:340px;`, host),
		parent: host,
		panelStyle: 'direction:rtl;'
	}),

	'right to left scroll container with a scrollbar': () => {
		const style = el('style', '', document.head);
		style.textContent = '.classic::-webkit-scrollbar{width:15px;height:15px}';
		cleanups.push(() => style.remove());
		const scroller = el(
			'div',
			'position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:scroll;direction:rtl;',
			host
		);
		scroller.className = 'classic';
		const content = el('div', 'position:relative;width:1500px;height:1500px;', scroller);
		scroller.scrollTop = 250;
		// The scroll starts at the right edge of the content in a right to left container.
		scroller.scrollLeft = -300;
		const visibleLeft = 1500 - scroller.clientWidth + scroller.scrollLeft;
		const anchor = el(
			'button',
			`${anchorBox}left:${visibleLeft + (scroller.clientWidth - 60) / 2}px;top:${250 + 195}px;`,
			content
		);
		return { anchor, parent: content };
	},

	'right to left page with a scrollbar': () => {
		const style = el('style', '', document.head);
		style.textContent = 'html::-webkit-scrollbar{width:15px;height:15px}';
		cleanups.push(() => style.remove());
		const html = document.documentElement;
		html.dir = 'rtl';
		el('div', 'width:100px;height:3000px;', host);
		window.scrollTo(0, 400);
		cleanups.push(() => {
			window.scrollTo(0, 0);
			html.removeAttribute('dir');
		});
		return {
			anchor: el('button', `${anchorBox}position:fixed;left:450px;top:340px;`, host),
			parent: host
		};
	},

	'modal dialog': () => {
		const dialog = el('dialog', 'width:560px;height:440px;padding:0;border:2px solid;', host);
		dialog.showModal();
		cleanups.push(() => dialog.close());
		return { anchor: el('button', `${anchorBox}left:250px;top:200px;`, dialog), parent: dialog };
	},

	'modal dialog with a transform': () => {
		const dialog = el(
			'dialog',
			'width:560px;height:440px;padding:0;border:2px solid;transform:translateY(8px);',
			host
		);
		dialog.showModal();
		cleanups.push(() => dialog.close());
		return { anchor: el('button', `${anchorBox}left:250px;top:200px;`, dialog), parent: dialog };
	},

	'panel as a popover, in a clipped and transformed parent': () => {
		const clip = el(
			'div',
			'position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:hidden;transform:translateX(0);',
			host
		);
		return {
			anchor: inBox(clip),
			parent: clip,
			panelStyle: 'margin:0;inset:auto;border:0;padding:0;',
			ready: (panel) => {
				panel.popover = 'manual';
				panel.showPopover();
			}
		};
	},

	'panel as a popover, anchor in a modal dialog': () => {
		const dialog = el('dialog', 'width:560px;height:440px;padding:0;border:2px solid;', host);
		dialog.showModal();
		cleanups.push(() => dialog.close());
		return {
			anchor: el('button', `${anchorBox}left:250px;top:200px;`, dialog),
			parent: dialog,
			panelStyle: 'margin:0;inset:auto;border:0;padding:0;',
			ready: (panel) => {
				panel.popover = 'manual';
				panel.showPopover();
			}
		};
	},

	'panel that is not fixed, in a scrolled box': () => {
		const box = el(
			'div',
			'position:relative;margin:80px 0 0 200px;width:520px;height:420px;overflow:auto;border:5px solid;',
			host
		);
		const content = el('div', 'position:relative;width:1300px;height:1300px;', box);
		box.scrollLeft = 200;
		box.scrollTop = 160;
		return {
			anchor: inBox(content, 200, 160),
			parent: content,
			panelStyle: 'position:absolute;'
		};
	}
};

// The properties that make a box the containing block of the fixed elements inside it. Each
// browser has its own list: `filter` and `backdrop-filter` are the ones that differ.
const CONTAINING: Array<[string, string]> = [
	['transform', 'transform:translate(0px, 0px);'],
	['translate', 'translate:12px 5px;'],
	['scale', 'scale:1.1;'],
	['rotate', 'rotate:0deg;'],
	['perspective', 'perspective:900px;'],
	['will-change: transform', 'will-change:transform;'],
	['will-change: filter', 'will-change:filter;'],
	['will-change: opacity', 'will-change:opacity;'],
	['contain: paint', 'contain:paint;'],
	['contain: layout', 'contain:layout;'],
	['contain: strict', 'contain:strict;'],
	['filter', 'filter:blur(0px);'],
	['backdrop-filter', 'backdrop-filter:blur(1px);'],
	['-webkit-backdrop-filter', '-webkit-backdrop-filter:blur(1px);'],
	['container-type: size', 'container-type:size;']
];

for (const [name, style] of CONTAINING) {
	setups[`containing block from ${name}`] = () => {
		const box = el(
			'div',
			`position:absolute;left:200px;top:150px;width:520px;height:420px;${style}`,
			host
		);
		return { anchor: inBox(box), parent: box };
	};
	setups[`containing block from ${name}, with overflow hidden`] = () => {
		const box = el(
			'div',
			`position:absolute;left:200px;top:150px;width:520px;height:420px;overflow:hidden;border:3px solid;${style}`,
			host
		);
		return { anchor: inBox(box), parent: box };
	};
}

const WEBKIT = CSS.supports('-webkit-backdrop-filter', 'none');

/**
 * The cases in which the old library is wrong too. The new code must give the same result as
 * the old one there, so the case checks the parity and not the place of the panel. The reason
 * is the text that the test prints when the browser is one of them.
 */
function knownLimit(name: string): string | null {
	if (name === 'zoom on an ancestor')
		return 'floating-ui does not read the CSS zoom of an ancestor';
	// Both libraries read `filter` and `backdrop-filter` as no containing block in WebKit, and
	// the WebKit of the test run (26.5) makes one of them.
	if (WEBKIT && /from (-webkit-backdrop-filter|backdrop-filter|filter)\b/.test(name))
		return 'WebKit makes a containing block of a box with a filter, and the libraries do not';
	return null;
}

/** Runs the two actions on a panel in the setup, and measures the panel after each. */
async function measureScene(name: string, placement: string, legacyFirst: boolean) {
	const setup = setups[name]();
	const panel = el(
		'div',
		`position:fixed;box-sizing:border-box;width:${PANEL.width}px;height:${PANEL.height}px;${setup.panelStyle ?? ''}`,
		setup.parent
	);
	setup.ready?.(panel);
	const options: Options = { anchor: setup.anchor, placement: placement as never, offset: 0 };
	const run = async (action: Action) => {
		const cssText = panel.style.cssText;
		const position = await settle(action, panel, options);
		const result = {
			...position,
			left: panel.style.left,
			top: panel.style.top,
			error: deviation(setup.anchor, panel, position.placement)
		};
		panel.style.cssText = cssText;
		return result;
	};
	const first = await run((legacyFirst ? legacyFloating : floating) as Action);
	const second = await run((legacyFirst ? floating : legacyFloating) as Action);
	setup.cleanup?.();
	return legacyFirst ? { legacy: first, current: second } : { legacy: second, current: first };
}

describe('floating position in the browser', () => {
	beforeAll(async () => {
		await page.viewport(1024, 768);
	});

	afterEach(() => {
		while (cleanups.length) cleanups.pop()!();
		host?.remove();
		document.documentElement.style.cssText = '';
		document.documentElement.removeAttribute('dir');
		document.body.style.cssText = '';
		window.scrollTo(0, 0);
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	afterAll(async () => {
		await page.viewport(414, 896);
	});

	for (const name of Object.keys(setups)) {
		it(`puts the panel where the browser draws it, and as the old library did: ${name}`, async () => {
			const failures: string[] = [];
			for (const placement of PLACEMENTS) {
				host = el('div', '', document.body);
				try {
					const { legacy, current } = await measureScene(
						name,
						placement,
						placement.length % 2 === 0
					);
					// The two libraries give one result, and it is where the anchor and the placement
					// say. A placement can flip when the room is short, so the placement is the one
					// that the action gave.
					const same =
						legacy.x === current.x &&
						legacy.y === current.y &&
						legacy.placement === current.placement &&
						legacy.left === current.left &&
						legacy.top === current.top;
					if (!same)
						failures.push(
							`${placement}: legacy ${JSON.stringify(legacy)} current ${JSON.stringify(current)}`
						);
					else if (knownLimit(name)) continue;
					else if (current.placement !== placement)
						failures.push(
							`${placement}: the panel flipped to ${current.placement}, the scene has no room`
						);
					else if (current.error > TOLERANCE)
						failures.push(
							`${placement}: the panel is ${current.error.toFixed(2)}px from the anchor (legacy ${legacy.error.toFixed(2)}px)`
						);
				} finally {
					cleanups.splice(0).forEach((cleanup) => cleanup());
					host.remove();
					window.scrollTo(0, 0);
				}
			}
			expect(failures.join('\n')).toBe('');
		});
	}
});

// A browser that does not take a document as the root of an IntersectionObserver throws on the
// first try. The two libraries then make the observer without the root. The browsers of the test
// run take it, so the test makes the throw, and checks that the panel still follows a layout move.
describe('floating automatic updates without a document as the root of the observer', () => {
	let handles: Array<{ destroy(): void }> = [];

	afterEach(() => {
		for (const handle of handles) handle.destroy();
		handles = [];
		host?.remove();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('follows a move of the anchor that no scroll and no resize announce, in the two libraries', async () => {
		const Native = IntersectionObserver;
		const roots: Array<'document' | 'none'> = [];
		vi.stubGlobal(
			'IntersectionObserver',
			class extends Native {
				constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
					if (options?.root instanceof Document) {
						roots.push('document');
						throw new TypeError('The root is not an element.');
					}
					roots.push('none');
					super(callback, options);
				}
			}
		);
		host = el('div', '', document.body);
		const anchor = el(
			'button',
			'position:absolute;left:300px;top:200px;width:90px;height:30px;padding:0;border:0;',
			host
		);
		const where = (panel: HTMLElement) => `${panel.style.left} ${panel.style.top}`;
		const panels = [legacyFloating, floating].map((action) => {
			const panel = el(
				'div',
				'position:fixed;box-sizing:border-box;width:140px;height:60px;',
				host
			);
			handles.push((action as Action)(panel, { anchor, placement: 'bottom' }));
			return panel;
		});
		await vi.waitFor(() => expect(where(panels[0])).not.toBe(' '));
		expect(where(panels[1])).toBe(where(panels[0]));
		const before = where(panels[0]);
		// Both libraries tried the document first, and went on without it.
		expect(roots.filter((root) => root === 'document').length).toBeGreaterThanOrEqual(2);
		expect(roots.filter((root) => root === 'none').length).toBeGreaterThanOrEqual(2);

		// The anchor moves by 40px with no scroll and no resize: only the observer can tell.
		anchor.style.top = '240px';
		await vi.waitFor(
			() => {
				expect(where(panels[0])).not.toBe(before);
				expect(where(panels[1])).toBe(where(panels[0]));
			},
			{ timeout: 4000, interval: 16 }
		);
	});
});
