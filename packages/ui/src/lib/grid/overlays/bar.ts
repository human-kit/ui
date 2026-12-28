/** The bar over rows that load again. The modules of load states and of server rows share it. */
const sheets = new WeakSet<Document | ShadowRoot>();

/** A grid with `data-loading` on its root shows the bar below its header. */
export function adoptBar(root: HTMLElement) {
	const own = root.getRootNode() as Document | ShadowRoot;
	if (sheets.has(own) || !own.adoptedStyleSheets) return;
	sheets.add(own);
	const view = root.ownerDocument.defaultView as unknown as typeof globalThis;
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(
		'.hkg[data-loading] .hkg-head::after{content:"";position:absolute;inset-inline:0;bottom:0;height:2px;z-index:9;' +
			'background:linear-gradient(90deg,transparent,var(--hkg-accent,Highlight),transparent) 0 0/40% 100% no-repeat;animation:hkg-load 1.1s linear infinite}' +
			'@keyframes hkg-load{from{background-position:-70% 0}to{background-position:170% 0}}' +
			'@media (prefers-reduced-motion:reduce){.hkg[data-loading] .hkg-head::after{animation:none;background:var(--hkg-accent,Highlight)}}' +
			'@media (forced-colors:active){.hkg[data-loading] .hkg-head::after{forced-color-adjust:none}}'
	);
	own.adoptedStyleSheets = [...own.adoptedStyleSheets, sheet];
}
