import { gridStyles } from '../style-sheets.js';

/** The default look of the menu button of a header. The menus have the look of `parts/look.svelte`. */
/** The sign of the menu button. */
export const DOTS =
	'<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="8" cy="3.5" r="1.15"/><circle cx="8" cy="8" r="1.15"/><circle cx="8" cy="12.5" r="1.15"/></svg>';

const RULES = [
	':where(.hkg-mb){all:unset;box-sizing:border-box;position:absolute;inset-inline-end:10px;top:4px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:var(--hkg-radius,4px);cursor:pointer;opacity:0;line-height:1;color:color-mix(in srgb,currentColor 65%,transparent);background:var(--hkg-bg,Canvas)}',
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
	'@media (pointer:coarse){div.hkg-c[role=columnheader]:not([data-column-index="0"]):has(>.hkg-mb)::before{content:"";position:absolute;inset-inline-start:0;top:0;bottom:0;margin-block:auto;height:24px;max-height:calc(100% - 8px);border-inline-start:1px solid color-mix(in srgb,currentColor 18%,transparent);pointer-events:none}div.hkg-c[role=columnheader]:has(>.hkg-fr):has(>.hkg-mb)::before{top:4px;bottom:auto;margin-block:0}}',
	// A title at the end of its column ends where its values end: its buttons stand at the other side.
	'div.hkg-c[style*=": end"]>.hkg-mb{inset-inline:4px auto}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb){padding-inline:36px var(--hkg-start,8px)}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-fb{inset-inline:32px auto}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb):has(>.hkg-fb){padding-inline:62px var(--hkg-start,8px)}',
	'div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-sn{inset-inline:32px auto}',
	'@media (pointer:coarse){div.hkg-c[style*=": end"]:has(>.hkg-mb){padding-inline-start:44px}div.hkg-c[style*=": end"]:has(>.hkg-mb)>.hkg-fb{inset-inline-start:40px}div.hkg-c[style*=": end"]:has(>.hkg-mb):has(>.hkg-fb){padding-inline-start:78px}}'
];

export const adoptMenu = gridStyles(...RULES);
