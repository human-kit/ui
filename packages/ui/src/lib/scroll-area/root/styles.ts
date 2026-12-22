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
