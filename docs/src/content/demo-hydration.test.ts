import { hydrate, unmount, type Component } from 'svelte';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { commands, page } from 'vitest/browser';
// The styles of the site: the layout of the demos is in Tailwind classes.
import '../app.css';
import Page from './demo-hydration-page-test.svelte';

/**
 * The HTML of the server is the page that a person sees first, for a second or more on a slow
 * phone. This test renders each demo on the server, reads the boxes on the screen, hydrates the
 * demo, and reads them again: hydration must not move, add or remove anything.
 *
 * The layout shift score of a browser does not tell this. It counts only what is in the viewport,
 * and it does not see an element that appears over the others.
 */
const demos = import.meta.glob<{ default: Component }>([
	'./*/demos/*.svelte',
	// The provider of the other Toast demos, not a demo.
	'!./toast/demos/toaster.svelte'
]);

/**
 * What can change, and why. An entry is here only when the server cannot know the value, and CSS
 * cannot find it. A new entry needs a reason of that kind.
 */
const ACCEPTED: { demo: RegExp; element: string; reason: string }[] = [
	{
		demo: /^\.\/avatar\//,
		element: 'img',
		reason:
			'Only the browser knows that the image loads. It replaces the fallback, in the same box.'
	},
	{
		demo: /^\.\/carousel\/demos\/(auto-height|fade)/,
		element: '[data-carousel-item]:not([data-current])',
		reason:
			'Out of view: past the edge of the viewport, or behind the current slide, which covers them. The server puts the slides in a row, so that they scroll before the script runs.'
	},
	{
		demo: /^\.\/carousel\/demos\/autoplay/,
		element: '[class*="autoplay-fill"]',
		reason: 'The bar shows the time of the slide. It is empty until the script runs, then it fills.'
	},
	{
		demo: /^\.\/charts?(-[a-z-]+)?\//,
		element: 'svg[role="application"]',
		reason:
			'The server knows neither the width nor the size of the labels: see "Rendering on the server" in the Chart page.'
	},
	{
		demo: /^\.\/color-picker\/demos\/swatches/,
		element: '[data-color-picker-eye-dropper]',
		reason: 'Only the browser knows that it has an eyedropper. The button moves nothing.'
	},
	{
		demo: /^\.\/scroll-area\/demos\/(both|horizontal)/,
		element: '[data-scroll-area-scrollbar], [data-scroll-area-corner]',
		reason:
			'Only the browser knows the length of a thumb. The scrollbars are over the content and move nothing.'
	},
	{
		demo: /^\.\/reasoning\/demos\/hero/,
		element: '.reasoning-hero',
		reason: 'The demo plays a reply that comes in, from the moment it mounts.'
	},
	{
		demo: /^\.\/gantt\/demos\/hero/,
		element: '[data-gantt-link]',
		reason:
			'Only the browser knows the height of a row. The server draws the links for rows of 40px and stretches them: the ends are in place, and the stroke changes by less than a pixel.'
	}
];

// The widths of the content of a page of the docs: on a phone, and on a desktop screen.
const WIDTHS = [
	{ name: 'phone', viewport: 390, content: 300 },
	{ name: 'desktop', viewport: 1280, content: 560 }
];

const frames = async (count: number) => {
	while (count-- > 0) await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** Waits for the transitions and the animations that end, for one second at most. */
async function settle() {
	await frames(6);
	const ends = document
		.getAnimations()
		.filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
		.map((animation) => animation.finished);
	await Promise.race([
		Promise.allSettled(ends),
		new Promise((resolve) => setTimeout(resolve, 1000))
	]);
}

let target: HTMLElement | null = null;
let head: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) void unmount(app);
	target?.remove();
	head?.remove();
	app = target = head = null;
});

const PAGE = 'src/content/demo-hydration-page-test.svelte';

/** The demo as the server sends it, in a box like the one of the docs. */
async function serverDemo(path: string, width: number) {
	const html = await commands.renderDemoOnServer(PAGE, `src/content/${path.slice(2)}`);
	head = document.createElement('div');
	// The parser of a page skips the content of `<noscript>`, and `innerHTML` does not.
	head.innerHTML = html.head.replace(/<noscript>[^]*?<\/noscript>/g, '');
	target = document.createElement('div');
	target.style.cssText = `width: ${width}px; margin: 0 auto; padding: 32px 0`;
	target.innerHTML = html.body;
	document.body.append(head, target);
	// A script from `innerHTML` does not run: a copy of it does, at the same place.
	for (const script of target.querySelectorAll('script')) {
		const copy = document.createElement('script');
		copy.textContent = script.textContent;
		script.replaceWith(copy);
	}
	await document.fonts.ready;
	await settle();
	return target;
}

/** An element that turns or pulses for ever has another box in each frame. */
function isAnimated(element: Element) {
	return element
		.getAnimations()
		.some((animation) => animation.effect?.getComputedTiming().iterations === Infinity);
}

const transparent = (color: string) => /^(transparent|.*, 0\)|.*\/ 0\))$/.test(color);

/** The element shows something of its own, and not only what is in it. */
function paints(element: Element, style: CSSStyleDeclaration) {
	if (element.matches('img, canvas, video, input, textarea, select')) return true;
	if (element instanceof SVGGraphicsElement) return !element.matches('svg, g');
	if ([...element.childNodes].some((node) => node.nodeType === 3 && node.nodeValue?.trim())) {
		return true;
	}
	return (
		!transparent(style.backgroundColor) ||
		style.backgroundImage !== 'none' ||
		style.boxShadow !== 'none' ||
		(['Top', 'Right', 'Bottom', 'Left'] as const).some(
			(side) =>
				parseFloat(style[`border${side}Width`]) > 0 && !transparent(style[`border${side}Color`])
		)
	);
}

type Box = { left: number; top: number; right: number; bottom: number };
const cut = (a: Box, b: Box): Box => ({
	left: Math.max(a.left, b.left),
	top: Math.max(a.top, b.top),
	right: Math.min(a.right, b.right),
	bottom: Math.min(a.bottom, b.bottom)
});

/** The boxes that a person can see, as text, from the top left corner of the demo. */
function paintedBoxes(root: HTMLElement, accepted: string) {
	const origin = root.getBoundingClientRect();
	const boxes: string[] = [];
	const visit = (element: Element, clip: Box) => {
		if (accepted && element.matches(accepted)) return;
		const style = getComputedStyle(element);
		if (style.display === 'none' || style.opacity === '0' || isAnimated(element)) return;
		const box = cut(element.getBoundingClientRect(), clip);
		const [width, height] = [box.right - box.left, box.bottom - box.top];
		// An element of 1 by 1 is only for a screen reader. An SVG line has no width or no height.
		const seen = width >= 0 && height >= 0 && (width > 1 || height > 1);
		if (seen && style.visibility === 'visible' && paints(element, style)) {
			const numbers = [box.left - origin.left, box.top - origin.top, width, height];
			boxes.push(`${element.localName} ${numbers.map(Math.round).join(' ')}`);
		}
		const inside = style.overflow === 'visible' ? clip : box;
		for (const child of element.children) visit(child, inside);
	};
	visit(root, { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity });
	return boxes.sort();
}

async function hydratesInPlace(path: string, width: (typeof WIDTHS)[number]) {
	await page.viewport(width.viewport, 900);
	const accepted = ACCEPTED.filter(({ demo }) => demo.test(path)).map(({ element }) => element);
	// First: the style block of a demo comes with its module.
	const { default: Demo } = await demos[path]();
	const root = await serverDemo(path, width.content);
	const before = paintedBoxes(root, accepted.join());
	app = hydrate(Page, { target: root, props: { Demo } });
	await settle();
	expect(paintedBoxes(root, accepted.join())).toEqual(before);
}

// The first render waits for Vite to compile the library for the server.
beforeAll(async () => {
	await commands.renderDemoOnServer(PAGE, `src/content/${Object.keys(demos)[0].slice(2)}`);
}, 180_000);

describe.each(WIDTHS)('each demo hydrates in place on a $name', (width) => {
	it.each(Object.keys(demos))('%s', (path) => hydratesInPlace(path, width), 30_000);
});
