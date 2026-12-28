/** The default look of the menu button, the menus and the column chooser. Each rule has no weight. */
const RULES = [
	':where(.hkg-mb){all:unset;box-sizing:border-box;position:absolute;inset-inline-end:10px;top:4px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:var(--hkg-radius,4px);cursor:pointer;opacity:0;line-height:1;font-weight:700;background:var(--hkg-bg,Canvas)}',
	':where(.hkg-c:hover>.hkg-mb,.hkg-c[data-focused]>.hkg-mb,.hkg-c[data-focus-within]>.hkg-mb,.hkg-c:focus>.hkg-mb,.hkg-c:focus-within>.hkg-mb,.hkg-mb:focus-visible,.hkg-mb[aria-expanded=true]){opacity:1}',
	':where(.hkg-mb:hover){background:color-mix(in srgb,currentColor 10%,var(--hkg-bg,Canvas))}',
	':where(.hkg-mb:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}',
	// A header that spans more rows has its title in the middle, and the button too.
	':where(.hkg-c:not(:has(>.hkg-fr))>.hkg-mb){top:0;bottom:0;margin-block:auto}',
	'div.hkg-c:has(>.hkg-mb){padding-inline-end:36px}',
	'div.hkg-c:has(>.hkg-mb)>.hkg-fb{inset-inline-end:36px}',
	'div.hkg-c:has(>.hkg-mb):has(>.hkg-fb){padding-inline-end:62px}',
	'div.hkg-c:has(>.hkg-mb)>.hkg-sn{inset-inline-end:36px}',
	// A title in the middle has the center of its cells. The buttons show over it, only while they are in use.
	'div.hkg-c[style*=": center"]:has(>.hkg-mb){padding-inline:8px}',
	'@media (pointer:coarse){:where(.hkg-mb){opacity:1;width:32px;height:32px;top:0}div.hkg-c:has(>.hkg-mb){padding-inline-end:44px}div.hkg-c:has(>.hkg-mb)>.hkg-fb{inset-inline-end:44px}div.hkg-c:has(>.hkg-mb):has(>.hkg-fb){padding-inline-end:78px}div.hkg-c[style*=": center"]:has(>.hkg-mb){padding-inline:44px}}',
	// The buttons of two columns can stand side by side: a short line between the cells tells whose they are.
	// It is level with the button: in the middle of a header of more rows, and at the top above a filter row.
	'@media (pointer:coarse){div.hkg-c[role=columnheader]:not([data-column-index="0"]):has(>.hkg-mb)::before{content:"";position:absolute;inset-inline-start:0;top:0;bottom:0;margin-block:auto;height:24px;max-height:calc(100% - 8px);border-inline-start:1px solid color-mix(in srgb,currentColor 35%,transparent);pointer-events:none}div.hkg-c[role=columnheader]:has(>.hkg-fr):has(>.hkg-mb)::before{top:4px;bottom:auto;margin-block:0}}',
	// A title at the end of its column ends where its values end: its buttons stand at the other side.
	'div.hkg-c[style*=": end"]>.hkg-mb{inset-inline:4px auto}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb){padding-inline:36px var(--hkg-start,8px)}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-fb{inset-inline:32px auto}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb):has(>.hkg-fb){padding-inline:62px var(--hkg-start,8px)}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-sn{inset-inline:32px auto}',
	'@media (pointer:coarse){div.hkg-c[style*=": end"]:has(>.hkg-mb){padding-inline-start:44px}div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-fb{inset-inline-start:40px}div.hkg-c[style*=": end"]:has(>.hkg-mb):has(>.hkg-fb){padding-inline-start:78px}}',

	':where(.hkg-menu){box-sizing:border-box;min-width:200px;max-width:min(320px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;padding:4px;background:Canvas;color:CanvasText;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:var(--hkg-radius,10px);box-shadow:0 10px 30px rgb(0 0 0/.22);font-size:14px;line-height:1.4;text-align:start}',
	// On a phone, a menu is a sheet at the bottom, as wide as the screen: at the point of the finger it
	// covers the page above the grid and loses rows. Above the position that the menu writes in the element.
	'@media (max-width:600px){.hkg-menu{position:fixed!important;inset:auto 0 0 0!important;transform:none!important;translate:none!important;width:100%!important;max-width:100%!important;max-height:85dvh!important;padding-bottom:max(12px,env(safe-area-inset-bottom));border-width:1px 0 0;border-radius:var(--hkg-radius,14px) var(--hkg-radius,14px) 0 0;box-shadow:0 0 0 100vmax rgb(0 0 0/.4)}}',
	':where(.hkg-item){display:flex;align-items:center;gap:8px;min-height:30px;padding:2px 8px;border-radius:var(--hkg-radius,6px);cursor:pointer;outline:none;-webkit-user-select:none;user-select:none}',
	':where(.hkg-item[data-highlighted],.hkg-item:focus-visible){background:color-mix(in srgb,CanvasText 10%,Canvas)}',
	':where(.hkg-item[data-disabled]){opacity:.45;cursor:default}',
	':where(.hkg-item>.hkg-grow){flex:1}',
	':where(.hkg-mark){width:16px;text-align:center;flex:none}',
	':where(.hkg-more:dir(rtl)){scale:-1 1}',
	':where(.hkg-line){height:1px;margin:4px 0;background:color-mix(in srgb,CanvasText 15%,transparent)}',

	':where(.hkg-columns){overflow:auto;min-height:80px;max-height:300px}',
	':where(.hkg-columns h3){margin:6px 2px 2px;font-size:11px;font-weight:600;opacity:.65;text-transform:uppercase}',
	':where(.hkg-list){position:relative;display:flex;flex-direction:column;min-height:6px}',
	':where(.hkg-column){display:flex;align-items:center;gap:6px;min-height:32px;padding-inline:2px;border-radius:var(--hkg-radius,6px);background:Canvas}',
	':where(.hkg-column[data-dragging]){opacity:.6}',
	':where(.hkg-column>label){display:flex;align-self:stretch;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer}',
	':where(.hkg-cbx){all:unset;display:flex;flex:none;cursor:pointer;border-radius:var(--hkg-radius,3px)}',
	':where(.hkg-cbx:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:2px}',
	':where(.hkg-cbx:disabled,.hkg-cbx[data-disabled]){opacity:.45;cursor:default}',
	':where(.hkg-handle){all:unset;box-sizing:border-box;width:24px;height:28px;display:inline-flex;align-items:center;justify-content:center;cursor:grab;opacity:.55;letter-spacing:-2px;border-radius:var(--hkg-radius,4px);touch-action:none}',
	':where(.hkg-handle:focus-visible){outline:2px solid var(--hkg-accent,Highlight);opacity:1}',
	':where(.hkg-drop){height:2px;background:var(--hkg-accent,Highlight)}',
	':where(.hkg-gone){display:none}',
	':where(.hkg-check){display:flex;gap:8px;align-items:center;min-height:32px;padding-inline:8px;cursor:pointer}',
	'@media (pointer:coarse){:where(.hkg-item,.hkg-column){min-height:44px}:where(.hkg-handle){width:44px;height:44px}}'
];

const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();
function add(to: Document | ShadowRoot, view: Window) {
	if (!to.adoptedStyleSheets) return;
	let sheet = sheets.get(to);
	if (!sheet) {
		sheet = new (view as unknown as typeof globalThis).CSSStyleSheet();
		for (const rule of RULES)
			try {
				sheet.insertRule(rule, sheet.cssRules.length);
			} catch {
				/* the browser does not know the rule */
			}
		sheets.set(to, sheet);
	}
	if (!to.adoptedStyleSheets.includes(sheet))
		to.adoptedStyleSheets = [...to.adoptedStyleSheets, sheet];
}
/** The menus go to the body of the document, and the buttons stay with the grid. */
export function adoptMenu(root: HTMLElement) {
	const doc = root.ownerDocument,
		view = doc.defaultView!;
	add(doc, view);
	const own = root.getRootNode();
	if (own !== doc && root.isConnected) add(own as ShadowRoot, view);
}
