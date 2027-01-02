/** The look of expanders, counts, group rows and full rows. Client groups and server groups share it. */
export const HIERARCHY_CSS = [
	':where(.hkg-tg,.hkg-dt){all:unset;position:absolute;top:50%;translate:0 -50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:var(--hkg-radius,4px);cursor:pointer;-webkit-tap-highlight-color:transparent}',
	':where(.hkg-tg,.hkg-dt):hover{background:color-mix(in srgb,currentColor 12%,transparent)}',
	':where(.hkg-tg,.hkg-dt:not([data-icon]))::before{content:"" / "";width:6px;height:6px;box-sizing:border-box;border-block-start:1.5px solid currentColor;border-inline-end:1.5px solid currentColor;rotate:45deg;transition:rotate .12s}',
	':where(.hkg-tg,.hkg-dt:not([data-icon])):dir(rtl)::before{rotate:-45deg}',
	':where(.hkg-tg,.hkg-dt:not([data-icon]))[data-open]::before{rotate:135deg}',
	':where(.hkg-tg,.hkg-dt:not([data-icon]))[data-open]:dir(rtl)::before{rotate:-135deg}',
	// A finger gets 44 px of width. The height is the height of the row.
	'@media (pointer:coarse){:where(.hkg-tg,.hkg-dt)::after{content:"";position:absolute;inset:-10px}}',
	':where(.hkg-gn){opacity:.65;font-weight:normal;margin-inline-start:.4em;unicode-bidi:isolate}',
	':where(.hkg-r[data-group],.hkg-r[data-total]){font-weight:600}',
	// These rules change a rule of the core, and the sheet of another grid can come after this one. `div` gives
	// them more weight than the core, and less than one class of the application.
	'div:where(.hkg-body>.hkg-r[data-group],.hkg-stick>.hkg-r){background:var(--hkg-group-bg,color-mix(in srgb,CanvasText 4%,var(--hkg-bg,Canvas)))}',
	'.hkg-c.hkg-sec.hkg-full{display:flex;align-items:center;gap:8px;text-align:start}',
	':where(.hkg-full>*){flex:none}',
	':where(.hkg-full>.hkg-tg,.hkg-full>.hkg-dt){position:static;translate:none}',
	':where(.hkg-full>.hkg-fl){flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}',
	// In a row, the button of the panels is as tall as the line.
	':where(.hkg-c>.hkg-retry){height:24px;padding:0 8px}',
	'@media (prefers-reduced-motion:reduce){:where(.hkg-tg,.hkg-dt)::before{transition:none}}',
	'@media (forced-colors:active){:where(.hkg-tg,.hkg-dt):hover{outline:1px solid}}'
];
