import type { Snippet } from 'svelte';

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

type ServerRenderer = { global?: object; head?: (write: (head: ServerHead) => void) => void };
type ServerHead = { push: (html: string) => void };

const written = new WeakSet<object>();

/**
 * The server snippet of the root, which also writes the rules in the head of the page, one time
 * for each render. It calls the renderer that a server snippet gets: a `<svelte:head>` would also
 * be work for each area in the browser.
 */
export function withNoScriptStyles<Part>(snippet: Snippet<[Part]>): Snippet<[Part]> {
	const render = snippet as unknown as (renderer: ServerRenderer, part: Part) => void;
	return ((renderer: ServerRenderer, part: Part) => {
		const { global } = renderer;
		if (global && !written.has(global)) {
			written.add(global);
			renderer.head?.((head) => head.push(NO_SCRIPT));
		}
		render(renderer, part);
	}) as unknown as Snippet<[Part]>;
}
