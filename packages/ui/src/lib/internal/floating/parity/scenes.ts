// The scenes and the cases of the parity tests. A scene builds a part of a page with an anchor.
// A case is a scene with a placement and the options of the action.
import { expect } from 'vitest';
import { createPointAnchor, type FloatingAnchor } from '../../../primitives/floating.js';
import { el, PLACEMENTS, random, runBoth, type Options, type Random } from './harness.js';

export const VIEWPORT = { width: 1024, height: 768 };

type Scene = {
	anchor: FloatingAnchor;
	/** Where the panel goes. */
	parent: Node;
	/** Styles of the panel, without its size. */
	panelStyle?: string;
	boundary?: Element;
	/** Runs after the panel is in the DOM, for a scene that must open it. */
	ready?: (panel: HTMLElement) => void;
	cleanup?: () => void;
};

type SceneBuilder = (host: HTMLElement, rng: Random) => Scene;

const REFERENCE_SIZES = [
	[26, 26],
	[120, 36],
	[200.4, 40.6],
	[8, 300],
	[0, 0]
] as const;
const PANEL_SIZES = [
	[120, 80],
	[105.08, 33.3],
	[320, 48],
	[90, 420],
	[240, 240]
] as const;

/** A point for the anchor: near one edge or corner of an area, or in its middle. */
function spot(rng: Random, width: number, height: number, w: number, h: number) {
	const along = (length: number, size: number) =>
		rng.pick([
			rng.between(-size, 12),
			rng.between(0, 40),
			(length - size) / 2 + rng.between(-30, 30),
			length - size - rng.between(0, 40),
			length - rng.between(0, size + 12)
		]);
	return { left: along(width, w), top: along(height, h) };
}

function reference(rng: Random, parent: Node, area = VIEWPORT, position = 'absolute') {
	const [w, h] = rng.pick(REFERENCE_SIZES);
	const { left, top } = spot(rng, area.width, area.height, w, h);
	return el(
		'button',
		`position:${position};left:${left}px;top:${top}px;width:${w}px;height:${h}px;padding:0;border:0;margin:0;`,
		parent
	);
}

export const scenes: Record<string, SceneBuilder> = {
	// The anchor in the page, at each edge and corner of the viewport, and the panel in <body>.
	plain: (host, rng) => ({ anchor: reference(rng, host), parent: host }),

	// The same in a page that is scrolled on the two axes.
	'scrolled page': (host, rng) => {
		el('div', 'position:absolute;left:0;top:0;width:3000px;height:3000px;', host);
		const sx = Math.round(rng.between(0, 900));
		const sy = Math.round(rng.between(0, 900));
		window.scrollTo(sx, sy);
		const anchor = reference(rng, host);
		anchor.style.left = `${parseFloat(anchor.style.left) + sx}px`;
		anchor.style.top = `${parseFloat(anchor.style.top) + sy}px`;
		return { anchor, parent: host, cleanup: () => window.scrollTo(0, 0) };
	},

	// The anchor in a scrolled container. The panel is in <body>, as from a portal, or in the
	// container, which does not clip a fixed panel.
	'scroll container': (host, rng) => {
		const area = { width: 420, height: 300 };
		const scroller = el(
			'div',
			`position:absolute;left:${rng.between(0, 500)}px;top:${rng.between(0, 400)}px;width:${area.width}px;height:${area.height}px;overflow:auto;border:2px solid;`,
			host
		);
		const content = el('div', 'position:relative;width:1300px;height:1300px;', scroller);
		scroller.scrollLeft = rng.between(0, 500);
		scroller.scrollTop = rng.between(0, 500);
		const anchor = reference(rng, content, area);
		anchor.style.left = `${parseFloat(anchor.style.left) + scroller.scrollLeft}px`;
		anchor.style.top = `${parseFloat(anchor.style.top) + scroller.scrollTop}px`;
		return { anchor, parent: rng.chance(0.5) ? host : content };
	},

	// A transformed ancestor is the containing block of a fixed panel, and its overflow clips
	// the panel. A second scroll container is inside it.
	'nested clipping ancestors': (host, rng) => {
		const outer = el(
			'div',
			`position:absolute;left:${rng.between(20, 300)}px;top:${rng.between(20, 200)}px;width:520px;height:380px;overflow:hidden;transform:translate(${rng.between(-10, 30)}px, ${rng.between(-10, 30)}px);border:3px solid;padding:7px;`,
			host
		);
		const inner = el(
			'div',
			'position:relative;width:440px;height:300px;overflow:scroll;border:1px solid;',
			outer
		);
		const content = el('div', 'position:relative;width:900px;height:900px;', inner);
		inner.scrollLeft = rng.between(0, 200);
		inner.scrollTop = rng.between(0, 200);
		const anchor = reference(rng, content, { width: 440, height: 300 });
		anchor.style.left = `${parseFloat(anchor.style.left) + inner.scrollLeft}px`;
		anchor.style.top = `${parseFloat(anchor.style.top) + inner.scrollTop}px`;
		return { anchor, parent: rng.pick([content, outer, host]) };
	},

	// A scaled ancestor. The panel inside it is positioned in the scaled coordinates.
	'scaled ancestor': (host, rng) => {
		const scale = rng.pick([
			'scale(1.25)',
			'scale(0.8)',
			'scale(1.5, 0.75)',
			'rotate(0deg) scale(2)'
		]);
		const box = el(
			'div',
			`position:absolute;left:${rng.between(100, 400)}px;top:${rng.between(100, 300)}px;width:400px;height:300px;transform:${scale};transform-origin:${rng.pick(['0 0', 'center', '100% 100%'])};border:4px solid;${rng.chance(0.5) ? 'overflow:auto;' : ''}`,
			host
		);
		const anchor = reference(rng, box, { width: 400, height: 300 });
		return { anchor, parent: rng.chance(0.6) ? box : host };
	},

	// The other properties that make a containing block.
	'containing block': (host, rng) => {
		const how = rng.pick([
			'will-change:transform;',
			'contain:paint;',
			'contain:layout;',
			'filter:blur(0px);',
			'perspective:500px;',
			'translate:12px 5px;',
			'rotate:0deg;',
			'scale:1.1;',
			'backdrop-filter:blur(1px);'
		]);
		const box = el(
			'div',
			`position:absolute;left:${rng.between(50, 400)}px;top:${rng.between(50, 300)}px;width:460px;height:340px;${how}${rng.pick(['overflow:hidden;', 'overflow:clip;', 'overflow:auto;', ''])}border:2px solid;`,
			host
		);
		const middle = el('div', 'position:static;overflow:hidden;height:300px;', box);
		const anchor = reference(rng, middle, { width: 460, height: 300 });
		return { anchor, parent: rng.pick([middle, box]) };
	},

	// A boundary element with borders, and the anchor inside or outside it.
	boundary: (host, rng) => {
		const area = { width: 520, height: 420 };
		const boundary = el(
			'div',
			`position:absolute;left:${rng.between(0, 480)}px;top:${rng.between(0, 320)}px;width:${area.width}px;height:${area.height}px;border:${rng.pick([0, 3, 10])}px solid;padding:9px;${rng.chance(0.5) ? 'overflow:auto;' : ''}`,
			host
		);
		const inside = rng.chance(0.8);
		const anchor = reference(rng, inside ? boundary : host, inside ? area : VIEWPORT);
		return { anchor, parent: host, boundary };
	},

	// A right-to-left page: `start` and `end` change sides.
	rtl: (host, rng) => {
		host.dir = 'rtl';
		return { anchor: reference(rng, host), parent: host };
	},

	// Only the panel is right-to-left, and the anchor is in a left-to-right page.
	'rtl panel': (host, rng) => ({
		anchor: reference(rng, host),
		parent: host,
		panelStyle: 'direction:rtl;'
	}),

	// A right-to-left document that scrolls: the scrollbar of the page can be on the left.
	'rtl document': (host, rng) => {
		document.documentElement.dir = 'rtl';
		el('div', 'width:100px;height:3000px;', host);
		window.scrollTo(0, Math.round(rng.between(0, 600)));
		const anchor = reference(rng, host, VIEWPORT, 'fixed');
		return {
			anchor,
			parent: host,
			cleanup: () => {
				window.scrollTo(0, 0);
				document.documentElement.removeAttribute('dir');
			}
		};
	},

	// A point with no size, as for a context menu.
	'virtual point': (host, rng) => {
		const { left, top } = spot(rng, VIEWPORT.width, VIEWPORT.height, 0, 0);
		const context = rng.chance(0.5) ? el('div', 'width:300px;height:200px;', host) : undefined;
		return { anchor: createPointAnchor(left, top, context), parent: host };
	},

	// A rect that is not an element, as for the caret of a mention, with a context element in
	// a scroll container.
	'virtual rect': (host, rng) => {
		const scroller = el(
			'div',
			'position:absolute;left:80px;top:60px;width:500px;height:300px;overflow:auto;',
			host
		);
		const context = el('div', 'width:900px;height:900px;', scroller);
		scroller.scrollTop = rng.between(0, 300);
		const [w, h] = rng.pick(REFERENCE_SIZES);
		const { left, top } = spot(rng, VIEWPORT.width, VIEWPORT.height, w, h);
		return {
			anchor: {
				contextElement: context,
				getBoundingClientRect: () => new DOMRect(left, top, w, h)
			},
			parent: host
		};
	},

	// An anchor that is larger than the viewport.
	'large anchor': (host, rng) => {
		const anchor = el(
			'div',
			`position:absolute;left:${rng.between(-400, 100)}px;top:${rng.between(-300, 100)}px;width:${rng.between(1000, 1600)}px;height:${rng.between(700, 1200)}px;`,
			host
		);
		return { anchor, parent: host };
	},

	// A panel that is not fixed: its offset parent is a positioned, scrolled element.
	'absolute panel': (host, rng) => {
		const box = el(
			'div',
			`position:relative;margin:${rng.between(0, 80)}px;width:600px;height:400px;overflow:${rng.pick(['auto', 'visible', 'hidden'])};border:5px solid;`,
			host
		);
		const content = el('div', 'width:1200px;height:1200px;', box);
		box.scrollLeft = rng.between(0, 200);
		box.scrollTop = rng.between(0, 200);
		const anchor = reference(rng, content, { width: 600, height: 400 });
		return { anchor, parent: rng.chance(0.7) ? content : host, panelStyle: 'position:absolute;' };
	},

	// A panel that is not fixed, in a table: a static cell is not an offset parent.
	'table ancestors': (host, rng) => {
		const wrapper = el('div', `position:${rng.pick(['relative', 'static'])};padding:30px;`, host);
		const table = el('table', 'border-collapse:separate;border-spacing:6px;', wrapper);
		const cell = el(
			'td',
			`position:${rng.pick(['static', 'relative'])};padding:20px;`,
			table.insertRow()
		);
		const anchor = el('button', 'width:80px;height:30px;padding:0;border:0;', cell);
		return {
			anchor,
			parent: cell,
			panelStyle: `position:${rng.pick(['absolute', 'static', 'relative'])};`
		};
	},

	// A modal dialog is in the top layer. The panel is inside it.
	'modal dialog': (host, rng) => {
		const dialog = el(
			'dialog',
			`width:500px;height:360px;padding:12px;border:2px solid;${rng.chance(0.5) ? 'overflow:auto;' : 'overflow:visible;'}${rng.chance(0.3) ? 'transform:translateY(8px);' : ''}`,
			host
		);
		dialog.showModal();
		const anchor = reference(rng, dialog, { width: 500, height: 360 }, 'relative');
		return { anchor, parent: dialog, cleanup: () => dialog.close() };
	},

	// The panel is a popover: it is in the top layer itself, and no ancestor clips it.
	'popover panel': (host, rng) => {
		const clip = el(
			'div',
			'position:absolute;left:100px;top:80px;width:400px;height:260px;overflow:hidden;transform:translateX(0);',
			host
		);
		const anchor = reference(rng, clip, { width: 400, height: 260 });
		return {
			anchor,
			parent: clip,
			panelStyle: 'margin:0;inset:auto;border:0;padding:0;',
			ready: (panel) => {
				panel.popover = 'manual';
				panel.showPopover();
			}
		};
	},

	// The page while a modal locks its scroll: <body> hides its overflow and has a padding in
	// the place of the scrollbar.
	'locked body': (host, rng) => {
		const { body, documentElement: html } = document;
		const bodyCss = body.style.cssText;
		const htmlCss = html.style.cssText;
		el('div', 'height:2600px;', host);
		window.scrollTo(0, Math.round(rng.between(0, 300)));
		body.style.overflow = 'hidden';
		body.style.paddingRight = `${rng.pick([0, 15, 17])}px`;
		if (rng.chance(0.4)) html.style.scrollbarGutter = 'stable';
		if (rng.chance(0.3)) body.style.margin = `${rng.pick([0, 20])}px`;
		const anchor = reference(rng, host, VIEWPORT, 'fixed');
		return {
			anchor,
			parent: host,
			cleanup: () => {
				body.style.cssText = bodyCss;
				html.style.cssText = htmlCss;
				window.scrollTo(0, 0);
			}
		};
	},

	// The anchor and the panel in a shadow tree, in a slot of a scroll container.
	'shadow tree': (host, rng) => {
		const outer = el('div', 'position:absolute;left:60px;top:40px;', host);
		const root = outer.attachShadow({ mode: 'open' });
		const scroller = el(
			'div',
			`width:480px;height:320px;overflow:auto;${rng.chance(0.5) ? 'transform:translateZ(0);' : ''}`,
			root
		);
		const content = el('div', 'position:relative;width:1000px;height:1000px;', scroller);
		content.appendChild(document.createElement('slot'));
		scroller.scrollTop = rng.between(0, 200);
		const slotted = el('div', 'position:relative;height:1000px;', outer);
		const inLight = rng.chance(0.5);
		const anchor = reference(rng, inLight ? slotted : content, { width: 480, height: 320 });
		return { anchor, parent: inLight ? slotted : content };
	},

	// An ancestor with a CSS zoom.
	zoom: (host, rng) => {
		const box = el(
			'div',
			`position:absolute;left:60px;top:50px;width:400px;height:300px;zoom:${rng.pick([1.5, 0.75, 2])};`,
			host
		);
		const anchor = reference(rng, box, { width: 300, height: 200 });
		return { anchor, parent: rng.chance(0.5) ? box : host };
	},

	// The panel, the anchor or a virtual anchor in an iframe, with a frame that has a border, a
	// padding and a transform, and with a frame in a frame.
	iframe: (host, rng) => {
		const frame = (parent: Node, width: number, height: number) => {
			const iframe = el(
				'iframe',
				`position:absolute;left:${rng.between(0, 200)}px;top:${rng.between(0, 150)}px;width:${width}px;height:${height}px;border:${rng.pick([0, 2, 7])}px solid;padding:${rng.pick([0, 5])}px;${rng.pick(['', '', 'transform:scale(0.8);', 'transform:scale(1.2, 0.9);'])}`,
				parent
			);
			const inner = iframe.contentDocument!;
			inner.body.style.margin = `${rng.pick([0, 8])}px`;
			return inner;
		};
		let inner = frame(host, 640, 460);
		if (rng.chance(0.3)) inner = frame(inner.body, 480, 360);
		const area = { width: 420, height: 300 };
		const box = el(
			'div',
			`position:relative;width:1500px;height:1500px;${rng.pick(['', '', 'transform:translate(4px, 3px);', 'transform:scale(1.25);overflow:hidden;'])}`,
			inner.body
		);
		const scroller = el(
			'div',
			`position:absolute;left:20px;top:30px;width:${area.width}px;height:${area.height}px;overflow:auto;`,
			box
		);
		const content = el('div', 'position:relative;width:900px;height:900px;', scroller);
		scroller.scrollTop = rng.between(0, 150);
		inner.defaultView!.scrollTo(rng.between(0, 60), rng.between(0, 60));
		const element = reference(rng, content, area);
		const [w, h] = rng.pick(REFERENCE_SIZES);
		const { left, top } = spot(rng, area.width, area.height, w, h);
		const anchor = rng.chance(0.7)
			? element
			: { contextElement: content, getBoundingClientRect: () => new DOMRect(left, top, w, h) };
		return {
			anchor,
			parent: rng.pick([inner.body, content, box, host]),
			panelStyle: rng.pick(['', '', '', 'position:absolute;'])
		};
	},

	// Ancestors with a random mix of the properties that the measurements read.
	'random ancestors': (host, rng) => {
		const maybe = (probability: number, values: readonly string[]) =>
			rng.chance(probability) ? rng.pick(values) : '';
		const nodes: HTMLElement[] = [];
		let parent: Node = host;
		const depth = 2 + Math.floor(rng.next() * 5);
		for (let level = 0; level < depth; level++) {
			const box = el(
				'div',
				`width:${rng.between(200, 640)}px;height:${rng.between(150, 520)}px;` +
					maybe(0.6, [
						`position:absolute;left:${rng.between(-60, 200)}px;top:${rng.between(-60, 160)}px;`,
						'position:relative;left:7.3px;',
						'position:sticky;top:0;',
						`position:fixed;left:${rng.between(0, 200)}px;top:${rng.between(0, 200)}px;`
					]) +
					maybe(0.5, [
						'overflow:auto;',
						'overflow:hidden;',
						'overflow:clip;',
						'overflow-x:scroll;'
					]) +
					maybe(0.3, [
						'transform:scale(0.7);',
						'transform:translate(11.4px, -6.7px);',
						'transform:rotate(12deg);',
						'transform:skewX(8deg) scale(1.1);',
						'scale:1.3 0.9;',
						'perspective:400px;'
					]) +
					maybe(0.2, [
						'contain:strict;',
						'contain:content;',
						'contain:size;',
						'container-type:inline-size;',
						'content-visibility:auto;',
						'will-change:opacity, transform;',
						'will-change:scroll-position;',
						'filter:contrast(1);'
					]) +
					maybe(0.3, [
						`border:${rng.between(0, 6)}px solid;`,
						'border-width:1px 9px 3px 0;border-style:solid;'
					]) +
					maybe(0.3, [`padding:${rng.between(0, 20)}px;`]) +
					maybe(0.2, ['direction:rtl;', 'writing-mode:vertical-rl;']) +
					maybe(0.12, [
						'display:contents;',
						'display:inline;',
						'display:flex;',
						'display:inline-block;'
					]) +
					maybe(0.2, ['box-sizing:border-box;', `margin:${rng.between(-20, 30)}px;`]),
				parent
			);
			if (rng.chance(0.5)) el('div', 'width:1100px;height:1100px;flex:none;', box);
			nodes.push(box);
			parent = box;
		}
		const anchor = reference(
			rng,
			rng.pick(nodes),
			{ width: 500, height: 400 },
			rng.pick(['absolute', 'relative', 'static', 'fixed'])
		);
		for (const node of nodes) {
			node.scrollLeft = rng.between(-150, 200);
			node.scrollTop = rng.between(0, 200);
		}
		return {
			anchor,
			parent: rng.pick([...nodes, host]),
			boundary: rng.chance(0.25) ? rng.pick(nodes) : undefined,
			panelStyle: rng.pick(['', '', '', 'position:absolute;', 'position:relative;'])
		};
	},

	// Styles on <html> and <body> that change the containing block or the scroll container.
	'root styles': (host, rng) => {
		const { body, documentElement: html } = document;
		const bodyCss = body.style.cssText;
		const htmlCss = html.style.cssText;
		el('div', 'width:1700px;height:2600px;', host);
		html.style.cssText += rng.pick([
			'',
			'position:relative;',
			'overflow:auto;height:100%;',
			'transform:translateX(9px);',
			'margin:12px;',
			'overflow:hidden;',
			'width:900px;'
		]);
		body.style.cssText += rng.pick([
			'position:relative;margin:13px;',
			'transform:translate(6px, 5px);',
			'overflow:auto;height:100%;',
			'filter:blur(0);',
			'border:4px solid;position:absolute;',
			'transform:scale(0.9);overflow:hidden;'
		]);
		window.scrollTo(rng.between(0, 200), rng.between(0, 400));
		body.scrollTop = rng.between(0, 100);
		const anchor = reference(rng, host, VIEWPORT, rng.pick(['fixed', 'absolute']));
		return {
			anchor,
			parent: host,
			panelStyle: rng.pick(['', '', 'position:absolute;']),
			cleanup: () => {
				body.style.cssText = bodyCss;
				html.style.cssText = htmlCss;
				body.scrollTop = 0;
				window.scrollTo(0, 0);
			}
		};
	},

	// An anchor that is an SVG shape, in a scroll container.
	'svg anchor': (host, rng) => {
		const scroller = el(
			'div',
			`position:absolute;left:90px;top:70px;width:420px;height:320px;overflow:auto;${rng.chance(0.4) ? 'transform:scale(1.2);' : ''}`,
			host
		);
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.setAttribute('width', '800');
		svg.setAttribute('height', '800');
		const shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		const { left, top } = spot(rng, 420, 320, 60, 24);
		for (const [name, value] of Object.entries({ x: left, y: top, width: 60, height: 24 }))
			shape.setAttribute(name, String(value));
		svg.append(shape);
		scroller.append(svg);
		return {
			anchor: shape as unknown as HTMLElement,
			parent: rng.pick([scroller, host])
		};
	}
};

export type Case = {
	scene: string;
	seed: number;
	placement: (typeof PLACEMENTS)[number];
	offset?: number;
	shouldFlip?: boolean;
	collisionPadding?: number;
	withArrow: boolean;
	/** The panel has the size of its content, so the available space can make it smaller. */
	fluid: boolean;
	panel: readonly [number, number];
	legacyFirst: boolean;
};

/**
 * The two actions add the same numbers in a different order, so the last bits of a
 * float can differ. Numbers can differ by this many pixels. All other text is exact.
 */
const TOLERANCE = 1e-9;
const NUMBER = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/g;

function isSame(before: string, after: string): boolean {
	if (before === after) return true;
	if (before.replace(NUMBER, '#') !== after.replace(NUMBER, '#')) return false;
	const expected = before.match(NUMBER) ?? [];
	const received = after.match(NUMBER) ?? [];
	return expected.every((value, i) => Math.abs(Number(value) - Number(received[i])) <= TOLERANCE);
}

/** How many cases the two actions gave a result for. */
export const counter = { cases: 0 };

async function check(testCase: Case): Promise<string | null> {
	const rng = random(testCase.seed);
	const host = el('div', '', document.body);
	const scene = scenes[testCase.scene](host, rng);
	const [width, height] = testCase.panel;
	const box = `position:fixed;box-sizing:border-box;${scene.panelStyle ?? ''}`;
	const panel = el(
		'div',
		testCase.fluid
			? `${box}width:max-content;overflow:auto;border:1px solid;padding:${rng.pick([0, 4.5])}px;`
			: `${box}width:${width}px;height:${height}px;`,
		scene.parent
	);
	if (testCase.fluid) el('div', `width:${width}px;height:${height}px;`, panel);
	const arrow = testCase.withArrow
		? el(
				'div',
				`position:absolute;width:${rng.pick([10, 12.5, 16])}px;height:${rng.pick([6, 10])}px;`,
				panel
			)
		: null;
	scene.ready?.(panel);

	const options: Options = {
		anchor: scene.anchor,
		placement: testCase.placement,
		boundaryElement: scene.boundary,
		arrow
	};
	if (testCase.offset !== undefined) options.offset = testCase.offset;
	if (testCase.shouldFlip !== undefined) options.shouldFlip = testCase.shouldFlip;
	if (testCase.collisionPadding !== undefined) options.collisionPadding = testCase.collisionPadding;

	try {
		const { legacy, current } = await runBoth(panel, options, testCase.legacyFirst);
		counter.cases++;
		const before = JSON.stringify(legacy);
		const after = JSON.stringify(current);
		return isSame(before, after)
			? null
			: `${JSON.stringify(testCase)}\n  legacy  ${before}\n  current ${after}`;
	} finally {
		scene.cleanup?.();
		host.remove();
	}
}

export function sampled(scene: string, rng: Random, placement: Case['placement']): Case {
	return {
		scene,
		seed: Math.floor(rng.next() * 2 ** 31),
		placement,
		offset: rng.pick([undefined, 0, 4, 13.5, -6, 40]),
		shouldFlip: rng.pick([undefined, true, false]),
		collisionPadding: rng.pick([undefined, 0, 8, 24.5]),
		withArrow: rng.chance(0.35),
		fluid: rng.chance(0.4),
		panel: rng.pick(PANEL_SIZES),
		legacyFirst: rng.chance(0.5)
	};
}

export async function expectParity(list: Case[]) {
	const failures: string[] = [];
	for (const testCase of list) {
		const failure = await check(testCase);
		if (failure) failures.push(failure);
	}
	expect(failures.slice(0, 5).join('\n\n'), `${failures.length} of ${list.length} differ`).toBe('');
}
