/**
 * The default look of the header parts. Each selector has no weight, or little weight, so one class of the
 * application changes it. The look of the panels is in `panel-styles.ts`, which loads with the panels.
 */
export const FUNNEL =
	'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M2 3h12l-4.5 5.5V13l-3-1.5v-3z" fill="currentColor" fill-opacity="var(--hkg-funnel,0)" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';

const HEAD = [
	':where(.hkg-fb){all:unset;box-sizing:border-box;position:absolute;inset-inline-end:10px;top:4px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:var(--hkg-radius,4px);cursor:pointer;opacity:0;line-height:1;background:var(--hkg-bg,Canvas)}',
	':where(.hkg-c:hover>.hkg-fb,.hkg-c[data-focused]>.hkg-fb,.hkg-c[data-focus-within]>.hkg-fb,.hkg-c[data-filtered]>.hkg-fb,.hkg-fb:focus-visible){opacity:1}',
	// Not by color only: the funnel is full, and it has a border.
	':where(.hkg-c[data-filtered]>.hkg-fb){--hkg-funnel:1;box-shadow:inset 0 0 0 1px currentColor}',
	':where(.hkg-c:not(:has(>.hkg-fr))>.hkg-fb){top:0;bottom:0;margin-block:auto}',
	':where(.hkg-fb:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}',
	'div.hkg-c:has(>.hkg-fb){padding-inline-end:36px}',
	'div.hkg-c[style*=": center"]:has(>.hkg-fb){padding-inline:8px}',
	'@media (pointer:coarse){:where(.hkg-fb){opacity:1;width:32px;height:32px;top:0}div.hkg-c:has(>.hkg-fb){padding-inline-end:44px}div.hkg-c[style*=": center"]:has(>.hkg-fb){padding-inline:44px}}',
	// A title at the end of its column ends where its values end: without a menu, the funnel is at the start.
	'div.hkg-c[style*=": end"]:not(:has(>.hkg-mb))>.hkg-fb{inset-inline:4px auto}',
	'div.hkg-c[style*=": end"]:not(:has(>.hkg-mb)):has(>.hkg-fb){padding-inline:36px var(--hkg-start,8px)}',
	'@media (pointer:coarse){div.hkg-c[style*=": end"]:not(:has(>.hkg-mb)):has(>.hkg-fb){padding-inline-start:44px}}',
	// The filter row: the title stays on the first line of the header cell.
	'div.hkg-c[data-filter-row]{line-height:32px;align-content:start}',
	// A button centers its content, so the sort button is as tall as the line of the title.
	'div.hkg-c[data-filter-row]>.hkg-st{height:32px}',
	':where(.hkg-fr){position:absolute;inset-inline:4px;bottom:4px;width:calc(100% - 8px);height:28px;box-sizing:border-box;margin:0;padding:0 6px;font:inherit;font-weight:normal;line-height:normal;text-align:start;color:inherit;background:var(--hkg-bg,Canvas);border:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:var(--hkg-radius,6px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
	':where(.hkg-fr:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-1px}',
	':where(.hkg-c[data-filtered]>.hkg-fr){border-color:currentColor;border-width:2px}',
	':where(.hkg-clear){font:inherit;line-height:1.2;cursor:pointer;min-height:28px;padding:2px 10px;margin-inline-start:8px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:var(--hkg-radius,6px)}',
	'@media (pointer:coarse){:where(.hkg-fr){height:32px}}'
];

const made = new WeakMap<readonly string[], WeakMap<Document | ShadowRoot, CSSStyleSheet>>();
function add(rules: readonly string[], to: Document | ShadowRoot, view: Window) {
	if (!to.adoptedStyleSheets) return;
	let sheets = made.get(rules);
	if (!sheets) made.set(rules, (sheets = new WeakMap()));
	let sheet = sheets.get(to);
	if (!sheet) {
		sheet = new (view as unknown as typeof globalThis).CSSStyleSheet();
		for (const rule of rules)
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
/** Adds `rules` for the element. The panels go to the body of the document, and the header parts stay with the grid. */
export function adoptRules(rules: readonly string[], root: HTMLElement) {
	const doc = root.ownerDocument,
		view = doc.defaultView!;
	add(rules, doc, view);
	const own = root.getRootNode();
	if (own !== doc && root.isConnected) add(rules, own as ShadowRoot, view);
}
export const adopt = (root: HTMLElement) => adoptRules(HEAD, root);
