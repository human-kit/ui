import type { Snippet } from 'svelte';
import { headOnce } from '../../primitives/head-once.js';

// The rules that an inline style cannot give: the scrollbar of WebKit before `scrollbar-width`,
// a viewport of another component, which writes its own `style`, and the forced colors, which
// take the background of the thumb away. While the user drags the thumb, the scroll snap of the
// content must not fight the pointer.
const RULES =
	'[data-scroll-area-viewport]{scrollbar-width:none!important}' +
	'[data-scroll-area-viewport]::-webkit-scrollbar{display:none}' +
	'[data-scroll-area-root][data-dragging]>[data-scroll-area-viewport]{scroll-snap-type:none!important}' +
	'@media(forced-colors:active){[data-scroll-area-thumb]{forced-color-adjust:none;background:CanvasText!important}}';

const adopted = new WeakSet<Node>();

/**
 * Adds the rules to the document, or to the shadow root, of `element`, one time. A constructed
 * style sheet needs no permission from a Content Security Policy.
 */
export function adoptScrollAreaStyles(element: Element) {
	const root = element.getRootNode() as Document | ShadowRoot;
	const view = element.ownerDocument.defaultView;
	if (adopted.has(root) || !root.adoptedStyleSheets || !view) return;
	adopted.add(root);
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(RULES);
	root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

// The server hides the native scrollbar with an inline style, thus hydration moves nothing. With
// scripting off, nothing draws the other scrollbar: the native one comes back, thin. `:where`
// gives the rule no weight: a class of the consumer with `!important` wins in any order.
const NO_SCRIPT =
	'<noscript><style>:where([data-scroll-area-viewport]){scrollbar-width:thin!important}' +
	'[data-scroll-area-scrollbar],[data-scroll-area-corner]{display:none!important}</style></noscript>';

/**
 * A variable of the root until its first measure, with the `visibility` as its value. The rules
 * below look for it: they stop when the script knows the edges, in the same change of the style.
 */
export const UNMEASURED = '--scroll-area-unmeasured';

const property = (name: string) =>
	`@property --scroll-area-overflow-${name}{syntax:"<length>";inherits:true;initial-value:0px}`;
const edgeRules = (axis: 'x' | 'y') =>
	property(`${axis}-start`) +
	property(`${axis}-end`) +
	`@keyframes scroll-area-${axis}-start{to{--scroll-area-overflow-${axis}-start:100px}}` +
	`@keyframes scroll-area-${axis}-end{from{--scroll-area-overflow-${axis}-end:100px}}`;
const PENDING = `[data-scroll-area-root][style*='${UNMEASURED}`;

// Only the browser knows how long the content is, and the state of the component waits for the
// hydration. Scroll timelines give the same distances to the first paint, with no script: a fade
// at an edge does not turn on later, and a scrollbar of the `auto` mode is there. The timeline of
// an axis with nothing to scroll is not active, thus the values stay at 0. The length of the
// thumb has no such rule. A browser without scroll timelines waits for the hydration.
const SERVER =
	'<style>' +
	edgeRules('x') +
	edgeRules('y') +
	'@keyframes scroll-area-bar{from,to{opacity:1;visibility:visible}}' +
	'@supports(animation-timeline:scroll()){' +
	`${PENDING}']{timeline-scope:--scroll-area-x,--scroll-area-y;` +
	'animation:scroll-area-x-start linear both,scroll-area-x-end linear both,scroll-area-y-start linear both,scroll-area-y-end linear both;' +
	'animation-timeline:--scroll-area-x,--scroll-area-x,--scroll-area-y,--scroll-area-y;' +
	'animation-range:0px 100px,calc(100% - 100px) 100%}' +
	`${PENDING}'] [data-scroll-area-viewport]{scroll-timeline:--scroll-area-x x,--scroll-area-y y}` +
	`${PENDING}: auto']>[data-scroll-area-scrollbar]{animation:scroll-area-bar both;animation-timeline:--scroll-area-y}` +
	`${PENDING}: auto']>[data-orientation=horizontal]{animation-timeline:--scroll-area-x}` +
	'}</style>';

// What a server snippet gets. It changed two times in the range of Svelte that the package accepts:
// before 5.39, `head` holds the HTML; from 5.39 to 5.42, `child` makes a part of the head; from
// 5.43, `head` is a method.
type ServerRenderer = {
	global?: object;
	head?: { out: string } | ((write: (head: ServerHead) => void) => void);
	child?: (write: (head: ServerHead) => void, type: 'head') => void;
};
type ServerHead = { push: (html: string) => void };

function writeServerStyles(renderer: ServerRenderer) {
	const { global, head } = renderer;
	if (typeof head === 'object') {
		// Svelte can drop a copy of this HTML, thus only the HTML tells whether the rules are there.
		if (!head.out.includes(NO_SCRIPT)) head.out += SERVER + NO_SCRIPT;
	} else if (global && !headOnce.has(global)) {
		headOnce.add(global);
		const write = (to: ServerHead) => to.push(SERVER + NO_SCRIPT);
		if (head) head.call(renderer, write);
		else renderer.child?.(write, 'head');
	}
}

/**
 * The server snippet of the root, which also writes the rules above in the head of the page, one
 * time for each render. It calls the renderer that a server snippet gets: a `<svelte:head>` would
 * also be work for each area in the browser.
 */
export function withServerStyles<Part>(snippet: Snippet<[Part]>): Snippet<[Part]> {
	const render = snippet as unknown as (renderer: ServerRenderer, part: Part) => void;
	return ((renderer: ServerRenderer, part: Part) => {
		writeServerStyles(renderer);
		render(renderer, part);
	}) as unknown as Snippet<[Part]>;
}
