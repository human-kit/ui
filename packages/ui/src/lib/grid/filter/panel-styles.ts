/** The default look of the panels. It loads with the panels. */
import { gridStyles } from '../style-sheets.js';

const RULES = [
	':where(.hkg-panel){box-sizing:border-box;display:flex;flex-direction:column;gap:8px;width:272px;max-width:calc(100vw - 16px);max-height:min(520px,calc(100vh - 16px),var(--available-height,100vh));overflow:auto;padding:12px;background:Canvas;color:CanvasText;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:var(--hkg-radius,10px);box-shadow:0 10px 30px rgb(0 0 0/.22);font-size:14px;line-height:1.4;text-align:start}',
	':where(.hkg-panel[data-wide]){width:560px}',
	':where(.hkg-panel h2){margin:0;font-size:13px;font-weight:600}',
	':where(.hkg-row){display:flex;gap:6px;align-items:center;flex-wrap:wrap}',
	':where(.hkg-row>.hkg-grow){flex:1 1 90px;min-width:0}',
	// The root of a select or of a date field is a box around the control: it grows with it.
	':where(.hkg-row>:has(>.hkg-grow)){flex:1 1 90px;min-width:0}',
	':where(.hkg-row>*>.hkg-grow){box-sizing:border-box;width:100%}',
	':where(.hkg-end){justify-content:flex-end}',
	// The buttons at the end of a panel stay in sight while its content scrolls.
	':where(.hkg-panel) :where(.hkg-end:last-child){position:sticky;bottom:-12px;margin-block-end:-12px;padding-block:8px 12px;background:Canvas}',
	':where(.hkg-in,.hkg-select,.hkg-btn){box-sizing:border-box;min-height:32px;margin:0;padding:4px 8px;font:inherit;color:inherit;background:Canvas;border:1px solid color-mix(in srgb,CanvasText 28%,transparent);border-radius:var(--hkg-radius,6px)}',
	':where(.hkg-in){width:100%}',
	':where(.hkg-search>input){display:block}',
	// Our own clear button, inside the field: the one of the browser differs in each, and some paint it blue.
	':where(.hkg-search,.hkg-find){position:relative}',
	':where(.hkg-search,.hkg-find)>input::-webkit-search-cancel-button{display:none}',
	':where(.hkg-search,.hkg-find)>input{padding-inline-end:28px}',
	':where(.hkg-search-clear){position:absolute;inset-inline-end:2px;top:50%;translate:0 -50%;display:inline-grid;place-items:center;width:26px;height:26px;margin:0;padding:0;border:0;background:none;color:inherit;cursor:pointer}',
	':where([data-empty])>.hkg-search-clear{display:none}',
	':where(.hkg-btn){cursor:pointer}',
	':where(.hkg-btn:hover,.hkg-btn[aria-pressed=true]){background:color-mix(in srgb,CanvasText 8%,Canvas)}',
	':where(.hkg-btn[aria-pressed=true]){border-color:CanvasText;font-weight:600}',
	':where(.hkg-btn[data-primary]){background:CanvasText;color:Canvas;border-color:CanvasText}',
	':where(.hkg-btn:disabled,.hkg-btn[aria-disabled=true]){opacity:.45;cursor:default}',
	':where(.hkg-icon){min-width:32px;padding:4px}',
	':where(.hkg-select){display:inline-flex;align-items:center;justify-content:space-between;gap:6px;cursor:pointer;text-align:start}',
	':where(.hkg-select)::after{content:"";width:14px;height:14px;flex:none;opacity:.6;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E") center/contain no-repeat}',
	':where(.hkg-options){box-sizing:border-box;min-width:var(--trigger-width,140px);max-height:280px;overflow:auto;padding:4px;background:Canvas;color:CanvasText;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:var(--hkg-radius,8px);box-shadow:0 8px 24px rgb(0 0 0/.22);font-size:14px}',
	':where(.hkg-option){display:flex;align-items:center;min-height:30px;padding:2px 8px;border-radius:var(--hkg-radius,5px);cursor:pointer;outline:none}',
	':where(.hkg-option[data-highlighted],.hkg-option[data-focused]){background:color-mix(in srgb,CanvasText 10%,Canvas)}',
	':where(.hkg-option[aria-selected=true]){font-weight:600}',
	':where(.hkg-in,.hkg-select,.hkg-btn,.hkg-seg):focus-visible{outline:2px solid var(--hkg-accent,Highlight);outline-offset:1px}',
	// The editor of options with search.
	':where(.hkg-choices){min-width:max(var(--trigger-width,0px),180px)}',
	':where(.hkg-choices .hkg-none){padding:6px 8px;opacity:.7}',
	// The forms of names, of calculated columns and of groups.
	':where(.hkg-form){display:flex;flex-direction:column;gap:8px;margin:0}',
	':where(.hkg-form label){font-weight:600;font-size:13px}',
	':where(.hkg-form small){opacity:.75;font-size:12px}',
	':where(.hkg-overlay){position:fixed;inset:0;z-index:50;background:rgb(0 0 0/.45)}',
	':where(.hkg-modal){position:fixed;z-index:50;top:50%;left:50%;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);transform:translate(-50%,-50%)}',
	':where(.hkg-title){margin:0;font-size:15px;font-weight:600}',
	':where(.hkg-error){color:light-dark(#b3261e,#ffb4ab);opacity:1}',
	':where(.hkg-code){font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
	// The date field and its calendar.
	':where(.hkg-date){display:flex;gap:4px;align-items:center}',
	':where(.hkg-date>[role=group]){flex:1;display:flex;align-items:center}',
	':where(.hkg-seg){padding:0 1px;border-radius:var(--hkg-radius,3px);font-variant-numeric:tabular-nums}',
	':where(.hkg-calendar table){border-collapse:collapse}',
	':where(.hkg-calendar [role=gridcell]>*,.hkg-calendar td>*){display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:var(--hkg-radius,6px);cursor:pointer}',
	':where(.hkg-calendar [data-selected]){background:CanvasText;color:Canvas}',
	':where(.hkg-calendar [data-outside-month]){opacity:.4}',
	// The list of values. The box has its height before the values come, so nothing moves.
	':where(.hkg-values){position:relative;box-sizing:border-box;flex:none;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:var(--hkg-radius,6px)}',
	':where(.hkg-values>p){margin:0;padding:6px 8px;opacity:.7}',
	// One below the other: each text stays on one line, also in a narrow panel.
	':where(.hkg-results){display:flex;flex-direction:column;gap:4px}',
	':where(.hkg-values>[role=tree],.hkg-values>.hkg-list-box){box-sizing:border-box;width:100%;overflow:auto;overscroll-behavior:contain;outline:none}',
	':where(.hkg-values>.hkg-list-box){height:100%}',
	':where(.hkg-tree>[role=presentation]>.hkg-value){position:absolute;inset-inline:0}',
	':where(.hkg-value){display:flex;align-items:center;gap:8px;box-sizing:border-box;padding-inline:8px;cursor:pointer;white-space:nowrap;outline:none;-webkit-user-select:none;user-select:none}',
	':where(.hkg-value:hover,.hkg-value[data-hovered]){background:color-mix(in srgb,CanvasText 6%,Canvas)}',
	':where(.hkg-value:focus-visible,.hkg-value[data-focus-visible]){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}',
	':where(.hkg-value>.hkg-label){flex:1;overflow:hidden;text-overflow:ellipsis}',
	':where(.hkg-value>.hkg-count){opacity:.65;font-variant-numeric:tabular-nums}',
	':where(.hkg-box){flex:none;width:16px;height:16px;box-sizing:border-box;border:1.5px solid currentColor;border-radius:var(--hkg-radius,3px);font-size:12px;line-height:12px;text-align:center}',
	':where(.hkg-box[data-state=true],.hkg-value[aria-selected=true]>.hkg-box)::before{content:"✓" / ""}',
	':where(.hkg-box[data-state=mixed])::before{content:"–" / ""}',
	':where(.hkg-toggle){flex:none;width:18px;text-align:center;opacity:.7}',
	':where(.hkg-toggle:dir(rtl)){scale:-1 1}',
	// The builder.
	':where(.hkg-rule){display:flex;gap:6px;align-items:flex-start}',
	':where(.hkg-rule>.hkg-row){flex:1;min-width:0}',
	':where(.hkg-node){display:flex;flex-direction:column;gap:6px;margin:0;padding:8px;border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:var(--hkg-radius,8px);min-width:0}',
	'@media (pointer:coarse){:where(.hkg-in,.hkg-select,.hkg-btn,.hkg-option){min-height:var(--hkg-touch,44px)}}',
	// On a phone, the panels of a column and the builder are a sheet at the bottom, as wide as the screen.
	// Above the position that the popover writes in the element.
	'@media (max-width:600px){.hkg-panel:is([data-grid-filter],[data-sheet]){position:fixed!important;inset:auto 0 0 0!important;transform:none!important;translate:none!important;width:100%!important;max-width:100%!important;max-height:85dvh!important;padding-bottom:max(12px,env(safe-area-inset-bottom));border-width:1px 0 0;border-radius:var(--hkg-radius,14px) var(--hkg-radius,14px) 0 0;box-shadow:0 0 0 100vmax rgb(0 0 0/.4)}}',
	'@media (forced-colors:active){:where(.hkg-btn[data-primary]){background:ButtonFace;color:ButtonText;border-width:2px}}',
	'@media (forced-colors:active){:where(.hkg-btn[aria-pressed=true],.hkg-value:focus-visible,.hkg-value[data-focus-visible]){outline:2px solid Highlight}}'
];

export const adoptPanels = gridStyles(...RULES);
